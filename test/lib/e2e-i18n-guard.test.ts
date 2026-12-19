import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import en from '@/messages/en.json';
import es from '@/messages/es.json';
import { msg, msgRegex } from '@/e2e/helpers/i18n';

function collectMessageValues(value: unknown, out: string[]): void {
  if (typeof value === 'string') {
    out.push(value);
    return;
  }
  if (value && typeof value === 'object') {
    for (const nested of Object.values(value)) collectMessageValues(nested, out);
  }
}

function e2eSpecFiles(dir = 'e2e'): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return e2eSpecFiles(path);
    if (entry.name === 'i18n.ts') return [];
    return /\.ts$/.test(entry.name) ? [path] : [];
  });
}

function extractStringLiterals(source: string): string[] {
  const literals: string[] = [];
  const pattern = /(['"`])((?:\\.|(?!\1)[^\\])*)\1/gs;
  for (const match of source.matchAll(pattern)) {
    literals.push(match[2].replace(/\\(['"`\\])/g, '$1'));
  }
  return literals;
}

describe('e2e i18n helper', () => {
  it('resolves English and Spanish messages by key with interpolation', () => {
    expect(msg('Features.auth.login.submit')).toBe(en.Features.auth.login.submit);
    expect(msg('Features.dashboard.customers.actionsMenu', { name: 'Jane Smith' })).toBe(
      en.Features.dashboard.customers.actionsMenu.replace('{name}', 'Jane Smith')
    );
    expect(msg('Features.dashboard.reports.forecast.title', undefined, 'es')).toBe(
      es.Features.dashboard.reports.forecast.title
    );
    expect(es.Features.dashboard.reports.forecast.title).not.toBe(
      en.Features.dashboard.reports.forecast.title
    );
  });

  it('builds regexes from message fragments with interpolation', () => {
    const actionsSample = en.Features.dashboard.orders.orderActionsFor.replace(
      '{name}',
      'Jane Smith'
    );
    const filtersSample = `${en.Features.dashboard.orders.filters} (2)`;
    expect(msgRegex('Features.dashboard.orders.orderActionsFor').test(actionsSample)).toBe(true);
    expect(msgRegex('Features.dashboard.orders.filters').test(filtersSample)).toBe(true);
    expect(
      msgRegex('Features.dashboard.orders.filters').test(en.Features.dashboard.orders.clearFilters)
    ).toBe(false);
  });

  it('throws for unknown keys and complex ICU templates', () => {
    expect(() => msg('Features.does.notExist' as never)).toThrow(/Unknown i18n message key/);
    expect(() => msg('Features.dashboard.orders.subtitle')).toThrow(/Complex ICU message/);
  });

  it('keeps translated UI strings out of hard-coded e2e literals', () => {
    const messageValues = new Set<string>();
    const values: string[] = [];
    collectMessageValues(en, values);
    collectMessageValues(es, values);
    for (const value of values) messageValues.add(value);

    const violations: string[] = [];
    for (const file of e2eSpecFiles()) {
      const source = readFileSync(file, 'utf8');
      for (const literal of extractStringLiterals(source)) {
        if (messageValues.has(literal)) {
          violations.push(`${file}: ${JSON.stringify(literal)}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
