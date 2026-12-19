import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return entry.isFile() && /\.(ts|tsx)$/.test(full) ? [full] : [];
  });
}

describe('server logging policy', () => {
  it('keeps direct console calls out of app/api and lib outside lib/log-error.ts', () => {
    const files = [
      ...walk(path.join(process.cwd(), 'app/api')),
      ...walk(path.join(process.cwd(), 'lib')),
    ].filter((file) => !file.endsWith(path.join('lib', 'log-error.ts')));
    const offenders = files.filter((file) =>
      /\bconsole\.(?:log|warn|error|info|debug)\b/.test(readFileSync(file, 'utf8'))
    );
    expect(offenders).toEqual([]);
  });
});
