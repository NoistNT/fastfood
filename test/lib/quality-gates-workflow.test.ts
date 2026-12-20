import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

function actionSteps(source: string): Array<{ name: string; body: string }> {
  return source
    .split(/^ {4}- name: /m)
    .slice(1)
    .map((block) => {
      const [nameLine, ...rest] = block.split('\n');
      return { name: nameLine.trim(), body: rest.join('\n') };
    });
}

function workflowJob(source: string, jobId: string, nextJobId?: string): string {
  const start = source.indexOf(`\n  ${jobId}:\n`);
  if (start === -1) throw new Error(`Missing job ${jobId}`);
  const bodyStart = start + `\n  ${jobId}:\n`.length;
  const end = nextJobId ? source.indexOf(`\n  ${nextJobId}:\n`, bodyStart) : -1;
  return source.slice(bodyStart, end === -1 ? undefined : end);
}

const action = readFileSync('.github/actions/quality-gates/action.yml', 'utf8');
const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
const production = readFileSync('.github/workflows/vercel-production.yml', 'utf8');

describe('shared quality-gates action', () => {
  it('is a composite action with shell-declared run steps and an opt-in performance gate', () => {
    const steps = actionSteps(action);
    const runSteps = steps.filter((step) => /^\s+run:/m.test(step.body));
    const performance = steps.find((step) => /pnpm test:performance/.test(step.body));

    expect(action).toMatch(/using:\s*['"]composite['"]/);
    expect(runSteps.length).toBeGreaterThan(0);
    expect(runSteps.every((step) => /^\s+shell:\s*bash$/m.test(step.body))).toBe(true);
    expect(action).not.toMatch(/continue-on-error/);

    const setup = steps.find((step) => /\.github\/actions\/setup/.test(step.body));
    const playwright = steps.find((step) => /\.github\/actions\/playwright/.test(step.body));
    expect(setup?.body).toMatch(/frozen-lockfile:\s*['"]true['"]/);
    expect(playwright?.body).toMatch(/browsers:\s*chromium/);
    expect(action.indexOf('pnpm lint')).toBeLessThan(action.indexOf('pnpm test:performance'));

    expect(action).toMatch(/^ {2}performance:[\s\S]*?^ {4}default: 'false'$/m);
    expect(performance?.body).toMatch(/if:\s*inputs\.performance == 'true'/);
    expect(performance?.body).toMatch(/UPSTASH_REDIS_REST_URL:\s*''/);
    expect(performance?.body).toMatch(/UPSTASH_REDIS_REST_TOKEN:\s*''/);
  });

  it('runs the shared gates from CI without the release performance audit', () => {
    const job = workflowJob(ci, 'quality-check', 'e2e-journey-gate');

    expect(job).toContain('timeout-minutes: 15');
    expect(job).toContain('uses: actions/checkout@v7');
    expect(job.indexOf('uses: actions/checkout@v7')).toBeLessThan(
      job.indexOf('uses: ./.github/actions/quality-gates')
    );
    expect(job).toMatch(/uses:\s*\.\/\.github\/actions\/quality-gates(?:\s|$)/);
    expect(job).not.toMatch(/performance:\s*['"]?true/);
    expect(job).not.toContain('pnpm lint');
    expect(job).not.toContain('pnpm test:performance');
  });

  it('runs the shared gates plus Lighthouse from production deployment', () => {
    const job = workflowJob(production, 'quality-gates', 'deploy-production');

    expect(job).toContain('timeout-minutes: 20');
    expect(job).toContain('contents: read');
    expect(job).toContain('uses: actions/checkout@v7');
    expect(job.indexOf('uses: actions/checkout@v7')).toBeLessThan(
      job.indexOf('uses: ./.github/actions/quality-gates')
    );
    expect(job).toMatch(
      /uses:\s*\.\/\.github\/actions\/quality-gates\s*\n\s+with:\s*\n\s+performance:\s*['"]true['"]/
    );
    expect(job).not.toContain('pnpm lint');
    expect(job).not.toContain('pnpm test:performance');
  });
});
