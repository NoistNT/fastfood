import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const agents = readFileSync('AGENTS.md', 'utf8');

describe('AGENTS.md steering doc', () => {
  it('stays within the always-loaded byte budget', () => {
    expect(Buffer.byteLength(agents, 'utf8')).toBeLessThanOrEqual(9000);
  });

  it('preserves the generated Next.js blocks', () => {
    expect(agents).toContain('<!-- BEGIN:nextjs-agent-rules -->');
    expect(agents).toContain('<!-- END:nextjs-agent-rules -->');
    expect(agents).toContain('<!-- BEGIN:nextjs-agent-upgrade -->');
    expect(agents).toContain('<!-- END:nextjs-agent-upgrade -->');
  });
});
