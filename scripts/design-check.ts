import { readFileSync } from 'node:fs';

const design = readFileSync(new URL('../DESIGN.md', import.meta.url), 'utf8');
const sidecar = JSON.parse(
  readFileSync(new URL('../.impeccable/design.json', import.meta.url), 'utf8')
) as {
  extensions: {
    colorMeta: Record<string, unknown>;
    typographyMeta: Record<string, unknown>;
  };
  components: { name: string; refersTo?: string }[];
  narrative: {
    northStar: string;
    rules: { name: string; body: string }[];
    dos: string[];
    donts: string[];
  };
};

const frontmatter = design.split('---')[1] ?? '';
const colorsBlock = frontmatter.split('colors:')[1]?.split('typography:')[0] ?? '';
const frontColors = [...colorsBlock.matchAll(/^ {2}([a-z0-9-]+):/gm)].map((match) => match[1]);
const normalizedDesign = design.replace(/\*\*/g, '');
const frontTypographyBlock = frontmatter.split('typography:')[1]?.split('rounded:')[0] ?? '';
const frontTypography = [...frontTypographyBlock.matchAll(/^ {2}([a-z0-9-]+):/gm)].map(
  (match) => match[1]
);
const frontComponentsBlock = frontmatter.split('components:')[1] ?? '';
const frontComponents = [...frontComponentsBlock.matchAll(/^ {2}([a-z0-9-]+):/gm)].map(
  (match) => match[1]
);

const errors: string[] = [];
const checkKeys = (label: string, front: string[], side: Record<string, unknown>) => {
  for (const key of front) {
    if (!(key in side)) errors.push(`${label}: "${key}" missing from design.json metadata`);
  }
  for (const key of Object.keys(side)) {
    if (!front.includes(key)) errors.push(`${label}: design.json has unknown key "${key}"`);
  }
};
checkKeys('colors', frontColors, sidecar.extensions.colorMeta);
checkKeys('typography', frontTypography, sidecar.extensions.typographyMeta);

for (const component of sidecar.components) {
  if (component.refersTo && !frontComponents.includes(component.refersTo)) {
    errors.push(
      `components: "${component.name}" refersTo unknown frontmatter component "${component.refersTo}"`
    );
  }
}

if (!normalizedDesign.includes(`"${sidecar.narrative.northStar}"`)) {
  errors.push('narrative: northStar not found in DESIGN.md');
}
for (const rule of sidecar.narrative.rules) {
  if (!normalizedDesign.includes(rule.body))
    errors.push(`narrative: rule "${rule.name}" body not verbatim in DESIGN.md`);
}
for (const item of [...sidecar.narrative.dos, ...sidecar.narrative.donts]) {
  if (!normalizedDesign.includes(item))
    errors.push(`narrative: "${item.slice(0, 48)}…" not verbatim in DESIGN.md`);
}

if (errors.length > 0) {
  console.error(`design:check FAILED (${errors.length} issues)`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
process.stdout.write(
  `design:check OK (${frontColors.length} colors, ${frontTypography.length} typography roles, ${sidecar.components.length} components, ${sidecar.narrative.rules.length} rules)\n`
);
