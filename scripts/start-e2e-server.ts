/**
 * Starts the production Next server with the shared test-only E2E environment
 * (blank Upstash + auth rate-limit overrides, optional fixed visual clock).
 * CI workflows run this in the background instead of duplicating env blocks.
 */
import { spawn } from 'node:child_process';

import { createE2EServerEnv } from '@/e2e/environment';

const args = process.argv.slice(2);
const unknownArgs = args.filter((arg) => arg !== '--visual');
if (unknownArgs.length > 0) {
  console.error(`Unknown argument(s): ${unknownArgs.join(' ')}`);
  process.exit(1);
}

const visual = args.includes('--visual');
const env = {
  ...process.env,
  ...createE2EServerEnv({ env: process.env, visual }),
};

const child = spawn('pnpm', ['start'], { env, stdio: 'inherit' });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    child.kill(signal);
  });
}

child.on('error', (error) => {
  console.error(`Failed to start E2E server: ${error.message}`);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  process.exitCode = signal ? 1 : (code ?? 1);
});
