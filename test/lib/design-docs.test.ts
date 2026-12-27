import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function read(path: string): string {
  return readFileSync(path, 'utf8');
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx|css)$/.test(entry.name) ? [path] : [];
  });
}

const codeReview = read('docs/CODE-REVIEW.md');
const uiReview = read('docs/UI-REVIEW.md');
const design = read('DESIGN.md');
const designFull = read('.impeccable/design-full.md');
const designJson = read('.impeccable/design.json');
const agents = read('AGENTS.md');

describe('design contract docs', () => {
  it('keeps ticket-stub order cards intentional and order details ticket-free', () => {
    for (const doc of [codeReview, uiReview, design, designFull, designJson]) {
      expect(doc).not.toMatch(/LEGACY pending migration|open-ticket direction/);
    }
    expect(codeReview).toContain('Order cards keep their ticket-stub anatomy by design');
    expect(codeReview).toMatch(
      /order\s+details is the\s+reference for surfaces that dropped ticket styling/
    );
    expect(uiReview).toMatch(
      /order details is the reference for surfaces that dropped ticket styling/
    );
    expect(designFull).toContain('Order card — ticket stub');
  });

  it('keeps DESIGN.md as the compact map that points at the full design doc', () => {
    expect(design).toContain('<!-- impeccable:design-map -->');
    expect(design).toContain('Full: .impeccable/design-full.md');
    expect(design.length).toBeLessThan(designFull.length);
  });

  it('treats conflicting visual checklist rules as stale docs and updates all docs together', () => {
    expect(codeReview).toMatch(/CODE-REVIEW`\s+visual prose is a docs-update item/);
    expect(codeReview).toMatch(/Visual-change PRs audit and update `DESIGN\.md`/);
    expect(codeReview).toMatch(/docs\/UI-REVIEW\.md/);
    expect(agents).toMatch(/`CODE-REVIEW\.md` visual rules/);
    expect(agents).toMatch(/Visual changes update/);
    expect(agents).toMatch(/UI-REVIEW.*CODE-REVIEW/);
  });

  it('keeps generated design docs aligned with the approved order-details motion rule', () => {
    expect(design).not.toContain('ticket-style dialogs');
    expect(designFull).not.toContain('ticket-style dialogs');
    expect(designJson).not.toContain('ticket-style dialogs');
    expect(designFull).toContain('the order-details dialog opts out of entrance motion');
    expect(designJson).toContain('the order-details dialog opts out of entrance motion');
  });

  it('names the order-details progress-track stepper consistently', () => {
    expect(designFull).toContain('**Progress-track stepper**');
    expect(designFull).not.toContain('Kitchen status stepper');
  });

  it('points design-doc regeneration at the full doc and map command', () => {
    expect(designFull).not.toContain('regenerate this document and `.impeccable/design.json`');
    expect(designFull).toContain('.impeccable/design-full.md');
    expect(designFull).toContain('design-compact --write');
    expect(designJson).toContain('design-compact --write');
  });

  it('does not reintroduce retired text-2xs typography', () => {
    expect(read('app/globals.css')).not.toContain('--text-2xs');
    for (const file of [...sourceFiles('app'), ...sourceFiles('modules')]) {
      expect(read(file)).not.toMatch(/\btext-2xs\b/);
    }
  });
});
