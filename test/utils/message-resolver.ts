import en from '@/messages/en.json';

function readPath(root: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((node, segment) => {
    if (node && typeof node === 'object' && segment in node) {
      return (node as Record<string, unknown>)[segment];
    }
    return undefined;
  }, root);
}

/** Resolves a dotted namespace/key against the canonical English catalog for component tests. */
export function resolveTestMessage(
  namespace: string,
  key: string,
  values?: Record<string, string | number>
): string {
  const full = `${namespace}.${key}`;
  const value = readPath(en, full);
  if (typeof value !== 'string') return full;
  return Object.entries(values ?? {}).reduce(
    (text, [name, replacement]) => text.replace(`{${name}}`, String(replacement)),
    value
  );
}

export function createTestTranslator(namespace: string) {
  return (key: string, values?: Record<string, string | number>) =>
    resolveTestMessage(namespace, key, values);
}
