import { describe, expect, it } from 'vitest';

import { lintVerdict } from '@/.opencode/plugins/quality-gate/verdict';

const PASSED = 'Lint/type-check passed ✓';
const FAILED = 'Lint/type-check FAILED — fix the errors above before continuing.';

describe('quality-gate lintVerdict', () => {
  it('passes clean lint output with or without a summary', () => {
    expect(lintVerdict('')).toBe(PASSED);
    expect(lintVerdict('   \n')).toBe(PASSED);
    expect(lintVerdict('ESLint: No issues found')).toBe(PASSED);
    expect(lintVerdict('ESLint: 0 errors, 91 warnings in 14 files')).toBe(PASSED);
    expect(lintVerdict('✖ 10 problems (0 errors, 10 warnings)')).toBe(PASSED);
    expect(lintVerdict('No files found')).toBe(PASSED);
    expect(lintVerdict('TypeScript: No errors found')).toBe(PASSED);
  });

  it('fails ESLint and TypeScript errors across formatter shapes', () => {
    expect(lintVerdict('✖ 2 problems (2 errors, 0 warnings)')).toBe(FAILED);
    expect(lintVerdict('ESLint: 2 errors, 0 warnings in 1 files')).toBe(FAILED);
    expect(lintVerdict('TypeScript: 3 errors in 2 files')).toBe(FAILED);
    expect(lintVerdict('src/file.ts(1,1): error TS2322: bad type')).toBe(FAILED);
  });

  it('fails on runner failures even without a summary line', () => {
    expect(lintVerdict('Oops! Something went wrong')).toBe(FAILED);
    expect(lintVerdict('[ELIFECYCLE] Command failed with exit code 1')).toBe(FAILED);
    expect(lintVerdict('ESLint output (JSON parse failed: EOF while parsing)')).toBe(FAILED);
  });

  it('does not report unknown output as passed', () => {
    expect(lintVerdict('some unrecognized linter warning')).toBe('');
  });

  it('only inspects the tail of long command output', () => {
    expect(lintVerdict(`${'x'.repeat(5000)}\n✖ 1 problem (1 error, 0 warnings)`)).toBe(FAILED);
    expect(lintVerdict(`✖ 1 problem (1 error, 0 warnings)\n${'x'.repeat(5000)}`)).toBe('');
  });
});
