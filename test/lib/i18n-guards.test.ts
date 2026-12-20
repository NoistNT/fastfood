import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const ROOTS = ['app', 'modules', 'lib'];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

const files = ROOTS.flatMap(sourceFiles);

function codeWithoutCommentLines(file: string): string {
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => {
      const trimmed = line.trim();
      return !(trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*'));
    })
    .join('\n');
}

function filesMatching(pattern: RegExp): string[] {
  return files.filter((file) => pattern.test(codeWithoutCommentLines(file)));
}

describe('source i18n/currency guardrails', () => {
  it('does not reintroduce the hardcoded English toast helper', () => {
    expect(existsSync('lib/toast-notifications.ts')).toBe(false);
    expect(filesMatching(/toastNotifications|toast-notifications/)).toEqual([]);
  });

  it('does not hardcode dollar-prefixed currency strings in UI code', () => {
    expect(filesMatching(/\$\$\{|['"]\$['"]|>\s*\$\s*</)).toEqual([]);
  });

  it('passes the viewer locale to every formatMoney UI call', () => {
    const violations: string[] = [];
    for (const file of files) {
      if (file === 'lib/money.ts') continue;
      const source = codeWithoutCommentLines(file);
      for (const match of source.matchAll(/\bformatMoney\s*\(/g)) {
        const start = (match.index ?? 0) + match[0].length;
        let depth = 1;
        let index = start;
        while (index < source.length && depth > 0) {
          if (source[index] === '(') depth += 1;
          else if (source[index] === ')') depth -= 1;
          index += 1;
        }
        const args = source.slice(start, index - 1);
        if (!/\blocale\b/.test(args)) {
          const line = source.slice(0, match.index).split('\n').length;
          violations.push(`${file}:${line}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});
