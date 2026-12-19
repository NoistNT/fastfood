import type enMessages from '@/messages/en.json';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type MessageCatalog = typeof enMessages;

type NestedMessageKey<T> =
  T extends Record<string, unknown>
    ? {
        [K in keyof T & string]: T[K] extends string ? K : `${K}.${NestedMessageKey<T[K]>}`;
      }[keyof T & string]
    : never;

export type MessageKey = NestedMessageKey<MessageCatalog>;
export type MessageLocale = 'en' | 'es';

// Playwright's ESM loader requires import attributes for static JSON imports,
// so read the shipped catalogs from disk instead (tests run from the repo root).
function loadCatalog(locale: MessageLocale): unknown {
  const file = join(process.cwd(), 'messages', `${locale}.json`);
  return JSON.parse(readFileSync(file, 'utf8')) as unknown;
}

const catalogs: Record<MessageLocale, unknown> = {
  en: loadCatalog('en'),
  es: loadCatalog('es'),
};

function lookupMessage(locale: MessageLocale, key: MessageKey): string {
  let current: unknown = catalogs[locale];
  for (const segment of key.split('.')) {
    if (
      current &&
      typeof current === 'object' &&
      Object.prototype.hasOwnProperty.call(current, segment)
    ) {
      current = (current as Record<string, unknown>)[segment];
    } else {
      throw new Error(`Unknown i18n message key (${locale}): ${key}`);
    }
  }
  if (typeof current !== 'string') {
    throw new Error(`i18n message key is not a string (${locale}): ${key}`);
  }
  if (/\{[^}]*,\s*(?:plural|select|selectordinal)\b/i.test(current)) {
    throw new Error(`Complex ICU message not supported by e2e helper (${locale}): ${key}`);
  }
  return current;
}

const PLACEHOLDER_PATTERN = /\{([^}]+)\}/g;

function interpolate(template: string, values?: Record<string, string | number>): string {
  if (!values) return template;
  return template.replace(PLACEHOLDER_PATTERN, (placeholder, name: string) =>
    Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : placeholder
  );
}

/**
 * Resolve a user-facing UI string from the shipped locale catalog. E2E specs
 * should derive translated labels/accessible names from messages JSON via this
 * helper instead of hard-coding English (or Spanish) copy.
 */
export function msg(
  key: MessageKey,
  values?: Record<string, string | number>,
  locale: MessageLocale = 'en'
): string {
  return interpolate(lookupMessage(locale, key), values);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Build a start-anchored RegExp for accessible names that interpolate data or
 * include extra text (e.g. "Order actions for Jane Smith", "Filters (1)",
 * "Choose day: Jan 15"). Simple `{placeholder}` segments become `.+`; literal
 * copy comes from messages.
 */
export function msgRegex(key: MessageKey, locale: MessageLocale = 'en'): RegExp {
  const template = lookupMessage(locale, key);
  const pattern = template
    .replace(PLACEHOLDER_PATTERN, '\u0000')
    .split('\u0000')
    .map(escapeRegExp)
    .join('.+');
  return new RegExp(`^${pattern}`);
}
