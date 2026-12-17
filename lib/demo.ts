/**
 * Public showcase demo mode. Server-side helpers use the same build-time env
 * flag as the login quick-fill/demo banner; absent or non-'true' keeps
 * production forks in normal mode.
 */
export function isDemoMode(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
}
