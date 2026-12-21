const PASSED = 'Lint/type-check passed ✓';
const FAILED = 'Lint/type-check FAILED — fix the errors above before continuing.';

/**
 * Classifies the tail of a `pnpm lint` shell result. Clean output can omit a
 * summary entirely, so pass only recognized clean shapes; failures keep their
 * explicit verdict, and unrecognized output gets no verdict (never a false
 * green).
 */
export function lintVerdict(output: string): string {
  const tail = output.slice(-4000).trim();
  const eslint = tail.match(/(\d+) problems? \((\d+) errors?, (\d+) warnings?\)/);
  const rtkEslint = tail.match(/\bESLint: (\d+) errors?\b/);
  const rtkTypeScript = tail.match(/\bTypeScript: (\d+) errors?\b/);
  const tscErrors = (tail.match(/\berror TS\d+/g) ?? []).length;
  const failed =
    (eslint ? Number(eslint[2]) : 0) > 0 ||
    (rtkEslint ? Number(rtkEslint[1]) : 0) > 0 ||
    (rtkTypeScript ? Number(rtkTypeScript[1]) : 0) > 0 ||
    tscErrors > 0 ||
    /ESLint output \(JSON parse failed|\[ELIFECYCLE\]|ERR_PNPM|Oops! Something went wrong|Command failed/.test(
      tail
    );
  if (failed) return FAILED;
  const clean =
    tail === '' ||
    /ESLint: No issues found/.test(tail) ||
    /(^|\D)0 errors\b/.test(tail) ||
    /No files? (found|fixed)/i.test(tail) ||
    /TypeScript: No errors found/.test(tail);
  return clean ? PASSED : '';
}
