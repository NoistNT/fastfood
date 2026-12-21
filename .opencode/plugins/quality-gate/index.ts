import { Plugin } from '@opencode/plugin';

import { lintVerdict } from './verdict';

const SHELL_TOOLS = new Set(['shell', 'bash']);
const LINT_PATTERN = /pnpm\s+lint/;

interface ResultLike {
  content?: string | ReadonlyArray<{ type: string; text?: string }>;
}

function resultText(result: ResultLike): string {
  if (typeof result.content === 'string') return result.content;
  if (!result.content) return '';
  return result.content.map((part) => (part.type === 'text' ? (part.text ?? '') : '')).join('\n');
}

function appendText(result: ResultLike, text: string): void {
  const { content } = result;
  if (content === undefined) {
    result.content = text;
    return;
  }
  if (typeof content === 'string') {
    result.content = content + text;
    return;
  }
  const last = content[content.length - 1];
  result.content =
    last && last.type === 'text'
      ? [...content.slice(0, -1), { type: 'text', text: `${last.text ?? ''}${text}` }]
      : [...content, { type: 'text', text }];
}

export default Plugin.define({
  id: 'fastfood.quality-gate',
  async setup(ctx) {
    await ctx.tool.hook('execute.after', (event) => {
      try {
        if (event.status !== 'completed') return;
        const command = String((event.input as { command?: string } | undefined)?.command ?? '');
        if (SHELL_TOOLS.has(event.tool) && LINT_PATTERN.test(command)) {
          const verdict = lintVerdict(resultText(event.result));
          if (verdict) appendText(event.result, `\n\n> ${verdict}`);
        }
      } catch {
        // never break a tool result because of the plugin
      }
    });
  },
});
