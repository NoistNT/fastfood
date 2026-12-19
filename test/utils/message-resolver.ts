import en from '@/messages/en.json';
import es from '@/messages/es.json';

const catalogs = { en, es } as const;

export type TestLocale = keyof typeof catalogs;

function readPath(root: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((node, segment) => {
    if (node && typeof node === 'object' && segment in node) {
      return (node as Record<string, unknown>)[segment];
    }
    return undefined;
  }, root);
}

/** Resolves a dotted namespace/key against a shipped catalog for component tests. */
export function resolveTestMessage(
  namespace: string,
  key: string,
  values?: Record<string, string | number>,
  locale: TestLocale = 'en'
): string {
  const full = `${namespace}.${key}`;
  const value = readPath(catalogs[locale], full);
  if (typeof value !== 'string') return full;
  return Object.entries(values ?? {}).reduce(
    (text, [name, replacement]) => text.replace(`{${name}}`, String(replacement)),
    value
  );
}

export function createTestTranslatorForLocale(locale: TestLocale) {
  return (namespace: string) => (key: string, values?: Record<string, string | number>) =>
    resolveTestMessage(namespace, key, values, locale);
}

export function createTestTranslator(namespace: string) {
  return createTestTranslatorForLocale('en')(namespace);
}
