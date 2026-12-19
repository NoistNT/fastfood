import type { NeonQueryFunction } from '@neondatabase/serverless';

import { readFileSync } from 'node:fs';

type SqlClient = NeonQueryFunction<false, false>;

function dollarDelimiterAt(text: string, index: number): string | null {
  if (text[index] !== '$') return null;
  let end = index + 1;
  if (end < text.length && /[A-Za-z_]/.test(text[end])) {
    end += 1;
    while (end < text.length && /[A-Za-z0-9_]/.test(text[end])) end += 1;
  }
  return text[end] === '$' ? text.slice(index, end + 1) : null;
}

/**
 * Splits SQL text on top-level semicolons. Semicolons inside line/block
 * comments, standard quoted strings/identifiers (`''` / `""` escapes), and
 * dollar-quoted bodies (DO blocks, functions) stay part of their statement;
 * comments are stripped. PostgreSQL E'' backslash escapes are not parsed.
 */
export function splitSqlStatements(source: string): string[] {
  const statements: string[] = [];
  let current = '';
  let index = 0;

  while (index < source.length) {
    const char = source[index];

    if (char === '-' && source[index + 1] === '-') {
      index += 2;
      while (index < source.length && source[index] !== '\n' && source[index] !== '\r') {
        index += 1;
      }
      current += ' ';
      continue;
    }

    if (char === '/' && source[index + 1] === '*') {
      index += 2;
      let depth = 1;
      while (index < source.length && depth > 0) {
        if (source[index] === '/' && source[index + 1] === '*') {
          depth += 1;
          index += 2;
        } else if (source[index] === '*' && source[index + 1] === '/') {
          depth -= 1;
          index += 2;
        } else {
          index += 1;
        }
      }
      current += ' ';
      continue;
    }

    if (char === "'" || char === '"') {
      const quote = char;
      current += char;
      index += 1;
      while (index < source.length) {
        const quotedChar = source[index];
        current += quotedChar;
        index += 1;
        if (quotedChar === quote) {
          if (source[index] === quote) {
            current += source[index];
            index += 1;
          } else {
            break;
          }
        }
      }
      continue;
    }

    if (char === '$') {
      const delimiter = dollarDelimiterAt(source, index);
      if (delimiter) {
        const closeIndex = source.indexOf(delimiter, index + delimiter.length);
        if (closeIndex === -1) {
          current += source.slice(index);
          index = source.length;
        } else {
          current += source.slice(index, closeIndex + delimiter.length);
          index = closeIndex + delimiter.length;
        }
        continue;
      }
    }

    if (char === ';') {
      const statement = current.trim();
      if (statement) statements.push(statement);
      current = '';
      index += 1;
      continue;
    }

    current += char;
    index += 1;
  }

  const trailing = current.trim();
  if (trailing) statements.push(trailing);
  return statements;
}

export function logTargetHost(label: string, dbUrl: string) {
  // Forensics, not credentials: log which host is about to be reset.
  console.log(`${label} target host: ${new URL(dbUrl).hostname}`);
}

function sqlCodes(file: string): string[] {
  return splitSqlStatements(readFileSync(file, 'utf8'))
    .filter((code) => !/^BEGIN$/i.test(code) && !/^COMMIT$/i.test(code))
    .map((code) => `${code};`);
}

export async function applySqlFiles(
  sql: SqlClient,
  files: string[],
  finalStatements: string[] = []
) {
  const codes = [...files.flatMap(sqlCodes), ...finalStatements];

  // One non-interactive transaction across every file and the final guard:
  // a mid-sequence failure or invariant violation rolls everything back
  // instead of leaving a half-reset/broken database behind.
  await sql.transaction((txn) => codes.map((code) => txn.query(code)));
  for (const file of files) console.log(`applied ${file}`);
}
