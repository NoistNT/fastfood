import { describe, expect, it } from 'vitest';

import { canTransition, isValidStatus, validateData } from '@/modules/orders/helpers';
import { ORDER_STATUS } from '@/modules/orders/types';

describe('canTransition', () => {
  it('allows the kitchen progression', () => {
    expect(canTransition(ORDER_STATUS.PENDING, ORDER_STATUS.PREPARING)).toBe(true);
    expect(canTransition(ORDER_STATUS.PREPARING, ORDER_STATUS.READY)).toBe(true);
    expect(canTransition(ORDER_STATUS.READY, ORDER_STATUS.COMPLETED)).toBe(true);
  });

  it('allows cancelling before completion', () => {
    expect(canTransition(ORDER_STATUS.PENDING, ORDER_STATUS.CANCELLED)).toBe(true);
    expect(canTransition(ORDER_STATUS.PREPARING, ORDER_STATUS.CANCELLED)).toBe(true);
    expect(canTransition(ORDER_STATUS.READY, ORDER_STATUS.CANCELLED)).toBe(true);
  });

  it('prevents skipping steps and leaving terminal states', () => {
    expect(canTransition(ORDER_STATUS.PENDING, ORDER_STATUS.READY)).toBe(false);
    expect(canTransition(ORDER_STATUS.PREPARING, ORDER_STATUS.COMPLETED)).toBe(false);
    expect(canTransition(ORDER_STATUS.COMPLETED, ORDER_STATUS.PENDING)).toBe(false);
    expect(canTransition(ORDER_STATUS.CANCELLED, ORDER_STATUS.PREPARING)).toBe(false);
    expect(canTransition(ORDER_STATUS.COMPLETED, ORDER_STATUS.CANCELLED)).toBe(false);
  });

  it('handles same status transition', () => {
    expect(canTransition(ORDER_STATUS.PENDING, ORDER_STATUS.PENDING)).toBe(false);
    expect(canTransition(ORDER_STATUS.PREPARING, ORDER_STATUS.PREPARING)).toBe(false);
  });
});

describe('isValidStatus', () => {
  it('returns true for valid order statuses', () => {
    expect(isValidStatus(ORDER_STATUS.PENDING)).toBe(true);
    expect(isValidStatus(ORDER_STATUS.PREPARING)).toBe(true);
    expect(isValidStatus(ORDER_STATUS.READY)).toBe(true);
    expect(isValidStatus(ORDER_STATUS.COMPLETED)).toBe(true);
    expect(isValidStatus(ORDER_STATUS.CANCELLED)).toBe(true);
  });

  it('returns false for legacy and unknown statuses', () => {
    expect(isValidStatus('PROCESSING')).toBe(false);
    expect(isValidStatus('shipped')).toBe(false);
    expect(isValidStatus('delivered')).toBe(false);
    expect(isValidStatus('invalid')).toBe(false);
    expect(isValidStatus('')).toBe(false);
  });

  it('returns false for partial matches', () => {
    expect(isValidStatus('pend')).toBe(false);
    expect(isValidStatus('preparing_')).toBe(false);
  });

  it('is case sensitive', () => {
    expect(isValidStatus('PENDING')).toBe(false);
    expect(isValidStatus('pending')).toBe(true);
  });
});

describe('validateData', () => {
  it('validates and returns data for valid input', () => {
    const schema = { safeParse: () => ({ data: 'valid', error: null, success: true }) };
    const result = validateData(schema as any, 'input');
    expect(result).toBe('valid');
  });

  it('throws error for invalid input', () => {
    const mockError = {
      issues: [{ message: 'Invalid input' }],
    };
    const schema = {
      safeParse: () => ({
        data: null,
        error: mockError,
        success: false,
      }),
    };

    expect(() => validateData(schema as any, 'invalid')).toThrow('Invalid input');
  });

  it('throws error with cause containing validation error', () => {
    const mockError = {
      issues: [{ message: 'Required field missing' }],
    };
    const schema = {
      safeParse: () => ({
        data: null,
        error: mockError,
        success: false,
      }),
    };

    expect(() => validateData(schema as any, {})).toThrow('Required field missing');
  });

  it('handles complex validation schemas', () => {
    const schema = {
      safeParse: () => ({
        data: { name: 'John', age: 30 },
        error: null,
        success: true,
      }),
    };

    const input = { name: 'John', age: 30 };
    const result = validateData(schema as any, input);

    expect(result).toEqual({ name: 'John', age: 30 });
  });
});
