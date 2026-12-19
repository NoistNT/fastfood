import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { applySqlFiles, splitSqlStatements } from '@/scripts/sql-apply';

const tempDirs: string[] = [];

function writeTempSql(content: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'fastfood-sql-apply-'));
  tempDirs.push(dir);
  const file = path.join(dir, 'test.sql');
  writeFileSync(file, content);
  return file;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
  vi.restoreAllMocks();
});

describe('splitSqlStatements', () => {
  it('splits on top-level semicolons and strips comments', () => {
    const statements = splitSqlStatements(`
      -- leading comment; with a semicolon
      SELECT 1;
      /* block comment; */
      SELECT 'a;b';
    `);

    expect(statements).toEqual(['SELECT 1', "SELECT 'a;b'"]);
  });

  it('keeps semicolons inside strings, identifiers, and dollar quotes', () => {
    const statements = splitSqlStatements(`
      INSERT INTO t VALUES ('it''s;fine');
      SELECT "semi;colon" FROM t;
      DO $$
      BEGIN
        PERFORM 1;
      END
      $$;
      SELECT $tag$inner;still string$tag$;
    `);

    expect(statements).toHaveLength(4);
    expect(statements[0]).toBe("INSERT INTO t VALUES ('it''s;fine')");
    expect(statements[1]).toBe('SELECT "semi;colon" FROM t');
    expect(statements[2]).toContain('PERFORM 1;');
    expect(statements[2].endsWith('$$')).toBe(true);
    expect(statements[3]).toBe('SELECT $tag$inner;still string$tag$');
  });

  it('handles CRLF line endings and trailing statements without a semicolon', () => {
    expect(splitSqlStatements('SELECT 1;\r\nSELECT 2;\r\nSELECT 3')).toEqual([
      'SELECT 1',
      'SELECT 2',
      'SELECT 3',
    ]);
  });
});

function createCapturingSql() {
  const queries: string[] = [];
  const transaction = vi.fn(
    async (callback: (txn: { query: (code: string) => string }) => unknown) => {
      const txn = {
        query: (code: string) => {
          queries.push(code);
          return code;
        },
      };
      await callback(txn);
    }
  );
  return {
    fakeSql: { transaction } as unknown as Parameters<typeof applySqlFiles>[0],
    queries,
    transaction,
  };
}

describe('applySqlFiles', () => {
  it('applies file statements and final guards in one transaction', async () => {
    const file = writeTempSql(`
      -- leading comment; ignore
      BEGIN;
      CREATE TABLE t (id int);
      DO $$
      BEGIN
        PERFORM 1;
      END
      $$;
      INSERT INTO t VALUES ('a;b');
      COMMIT;
    `);
    const { fakeSql, queries, transaction } = createCapturingSql();
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});

    await applySqlFiles(fakeSql, [file], ["DO $$ BEGIN RAISE NOTICE 'guard'; END $$;"]);

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(queries).toEqual([
      'CREATE TABLE t (id int);',
      'DO $$\n      BEGIN\n        PERFORM 1;\n      END\n      $$;',
      "INSERT INTO t VALUES ('a;b');",
      "DO $$ BEGIN RAISE NOTICE 'guard'; END $$;",
    ]);
    expect(queries.some((code) => /^(BEGIN|COMMIT);?$/i.test(code))).toBe(false);
    expect(queries.some((code) => code.includes('leading comment'))).toBe(false);
    expect(log).toHaveBeenCalledWith(`applied ${file}`);
  });

  it('parses the canonical SQL files without splitting DO blocks or wrappers', async () => {
    const { fakeSql, queries, transaction } = createCapturingSql();
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await applySqlFiles(
      fakeSql,
      [
        'scripts/sql/dev-reset.sql',
        'scripts/sql/dev-seed-minimal.sql',
        'scripts/sql/showcase-seed.sql',
      ],
      ['SELECT 1;']
    );

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(queries.length).toBeGreaterThan(50);
    expect(queries.every((code) => code.endsWith(';'))).toBe(true);
    expect(queries.some((code) => /^(BEGIN|COMMIT);?$/i.test(code))).toBe(false);
    expect(queries.at(-1)).toBe('SELECT 1;');
  });

  it('propagates a transaction/guard failure before logging applied files', async () => {
    const file = writeTempSql('SELECT 1;');
    const transaction = vi.fn().mockRejectedValue(new Error('Seed invariant check failed'));
    const fakeSql = { transaction } as unknown as Parameters<typeof applySqlFiles>[0];
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});

    await expect(applySqlFiles(fakeSql, [file], ['SELECT 1;'])).rejects.toThrow(
      'Seed invariant check failed'
    );
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(log).not.toHaveBeenCalled();
  });
});
