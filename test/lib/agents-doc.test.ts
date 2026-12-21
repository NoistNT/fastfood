import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const agents = readFileSync('AGENTS.md', 'utf8');
// Always-loaded budget with headroom under the ~10k char cap; raise deliberately.
const MAX_AGENTS_BYTES = 9000;

describe('AGENTS.md steering doc', () => {
  it('stays within the always-loaded byte budget', () => {
    expect(Buffer.byteLength(agents, 'utf8')).toBeLessThanOrEqual(MAX_AGENTS_BYTES);
  });

  it('preserves the generated Next.js blocks', () => {
    expect(agents).toContain('<!-- BEGIN:nextjs-agent-rules -->');
    expect(agents).toContain('<!-- END:nextjs-agent-rules -->');
    expect(agents).toContain('<!-- BEGIN:nextjs-agent-upgrade -->');
    expect(agents).toContain('<!-- END:nextjs-agent-upgrade -->');
  });
});
