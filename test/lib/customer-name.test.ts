import { describe, expect, it } from 'vitest';

import { formatCustomerName, normalizeCustomerName } from '@/modules/customers/name';

describe('normalizeCustomerName', () => {
  it('stores names lowercase with whitespace trimmed and collapsed', () => {
    expect(normalizeCustomerName('  Mark   Ruddigger  ')).toBe('mark ruddigger');
    expect(normalizeCustomerName("  Ana O'Connor ")).toBe("ana o'connor");
    expect(normalizeCustomerName('Jean-Luc Picard')).toBe('jean-luc picard');
    expect(normalizeCustomerName('María Fernández')).toBe('maría fernández');
    expect(normalizeCustomerName('   ')).toBe('');
  });
});

describe('formatCustomerName', () => {
  it('displays stored names in Title Case per word', () => {
    expect(formatCustomerName('mark ruddigger')).toBe('Mark Ruddigger');
    expect(formatCustomerName('  MARK   ruddigger  ')).toBe('Mark Ruddigger');
    expect(formatCustomerName('mARK')).toBe('Mark');
    expect(formatCustomerName('carla 12')).toBe('Carla 12');
  });

  it('treats hyphens, apostrophes, and accents as word characters/boundaries', () => {
    expect(formatCustomerName("o'connor")).toBe("O'Connor");
    expect(formatCustomerName('jean-luc picard')).toBe('Jean-Luc Picard');
    expect(formatCustomerName('maría fernández')).toBe('María Fernández');
    expect(formatCustomerName('josé maría de la cruz')).toBe('José María De La Cruz');
  });

  it('keeps blank input blank', () => {
    expect(formatCustomerName('')).toBe('');
    expect(formatCustomerName('   ')).toBe('');
  });
});
