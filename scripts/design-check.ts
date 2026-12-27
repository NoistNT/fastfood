import { readFileSync } from 'node:fs';

const design = readFileSync(new URL('../DESIGN.md', import.meta.url), 'utf8');
const designFullPath = '.impeccable/design-full.md';
const designFull = readFileSync(new URL(`../${designFullPath}`, import.meta.url), 'utf8');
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
    overview: string;
    keyCharacteristics: string[];
    rules: { name: string; body: string }[];
    dos: string[];
    donts: string[];
  };
};

const frontmatter = design.split('---')[1] ?? '';
const fullFrontmatter = designFull.split('---')[1] ?? '';
const colorsBlock = frontmatter.split('colors:')[1]?.split('typography:')[0] ?? '';
const frontColors = [...colorsBlock.matchAll(/^ {2}([a-z0-9-]+):/gm)].map((match) => match[1]);
const normalizedDesignFull = designFull.replace(/\*\*/g, '');
const frontTypographyBlock = frontmatter.split('typography:')[1]?.split('rounded:')[0] ?? '';
const frontTypography = [...frontTypographyBlock.matchAll(/^ {2}([a-z0-9-]+):/gm)].map(
  (match) => match[1]
);
const frontComponentsBlock = frontmatter.split('components:')[1] ?? '';
const frontComponents = [...frontComponentsBlock.matchAll(/^ {2}([a-z0-9-]+):/gm)].map(
  (match) => match[1]
);

const errors: string[] = [];
if (!design.includes(designFullPath)) {
  errors.push(`map: DESIGN.md does not point to ${designFullPath}`);
}
if (frontmatter !== fullFrontmatter) {
  errors.push(`map: DESIGN.md frontmatter drifted from ${designFullPath}`);
}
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

const allowedGroups = new Set([
  'name',
  'description',
  'colors',
  'typography',
  'rounded',
  'spacing',
  'components',
  'world',
]);
for (const line of frontmatter.split('\n')) {
  const match = line.match(/^([a-zA-Z-]+):/);
  if (match && !allowedGroups.has(match[1])) {
    errors.push(`frontmatter: disallowed top-level group "${match[1]}"`);
  }
}

const frontColorValues = new Map(
  [...colorsBlock.matchAll(/^ {2}([a-z0-9-]+):\s*'([^']+)'/gm)].map((m) => [m[1], m[2]])
);
for (const [key, value] of frontColorValues) {
  const canonical = (sidecar.extensions.colorMeta[key] as { canonical?: string } | undefined)
    ?.canonical;
  if (canonical !== value) {
    errors.push(`colors: "${key}" canonical "${canonical}" != frontmatter "${value}"`);
  }
}

const frontTypeSizes = new Map<string, string>();
for (const roleMatch of frontTypographyBlock.matchAll(/^ {2}([a-z0-9-]+):\n((?: {4}.*\n?)+)/gm)) {
  const size = roleMatch[2].match(/fontSize: '([^']+)'/)?.[1];
  if (size) frontTypeSizes.set(roleMatch[1], size);
}
for (const [role, size] of frontTypeSizes) {
  const metaSize = (sidecar.extensions.typographyMeta[role] as { fontSize?: string } | undefined)
    ?.fontSize;
  if (metaSize !== size) {
    errors.push(`typography: "${role}" fontSize "${metaSize}" != frontmatter "${size}"`);
  }
}

const coveredComponents = new Set<string>();
for (const component of sidecar.components) {
  if (component.refersTo) {
    coveredComponents.add(component.refersTo);
    if (!frontComponents.includes(component.refersTo)) {
      errors.push(
        `components: "${component.name}" refersTo unknown frontmatter component "${component.refersTo}"`
      );
    }
  }
}
for (const key of frontComponents) {
  if (!coveredComponents.has(key)) {
    errors.push(`components: frontmatter "${key}" has no sidecar exemplar`);
  }
}

for (const paragraph of sidecar.narrative.overview.replace(/\*\*/g, '').split('\n\n')) {
  const trimmed = paragraph.trim();
  if (trimmed && !normalizedDesignFull.includes(trimmed)) {
    errors.push(
      `narrative: overview paragraph "${trimmed.slice(0, 48)}…" not in ${designFullPath}`
    );
  }
}
for (const item of sidecar.narrative.keyCharacteristics) {
  if (!normalizedDesignFull.includes(item)) {
    errors.push(`narrative: keyCharacteristic "${item.slice(0, 40)}…" not in ${designFullPath}`);
  }
}

if (!normalizedDesignFull.includes(`"${sidecar.narrative.northStar}"`)) {
  errors.push(`narrative: northStar not found in ${designFullPath}`);
}
for (const rule of sidecar.narrative.rules) {
  if (!normalizedDesignFull.includes(rule.body))
    errors.push(`narrative: rule "${rule.name}" body not verbatim in ${designFullPath}`);
}
for (const item of [...sidecar.narrative.dos, ...sidecar.narrative.donts]) {
  if (!normalizedDesignFull.includes(item))
    errors.push(`narrative: "${item.slice(0, 48)}…" not verbatim in ${designFullPath}`);
}

if (errors.length > 0) {
  console.error(`design:check FAILED (${errors.length} issues)`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
process.stdout.write(
  `design:check OK (${frontColors.length} colors, ${frontTypography.length} typography roles, ${sidecar.components.length} components, ${sidecar.narrative.rules.length} rules)\n`
);
