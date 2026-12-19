// Test utilities for common mocking patterns and type-safe test helpers

import type { MockApiResponse } from '@/test/types/test-types';

import { vi } from 'vitest';

/**
 * Type-safe mock function creator for API responses
 */
export const createMockApiFunction = <TArgs extends unknown[], TReturn>(
  implementation?: (...args: TArgs) => TReturn
) => {
  const mockFn = vi.fn(implementation);
  return mockFn as typeof mockFn & {
    mockResolvedValue: (value: TReturn) => typeof mockFn;
    mockRejectedValue: (value: unknown) => typeof mockFn;
    mockReturnValue: (value: TReturn) => typeof mockFn;
  };
};

/**
 * Helper to create a properly typed mock response for API functions
 */
export const mockApiResponse = <T>(
  success: boolean,
  data?: T,
  errorMessage?: string
): MockApiResponse<T> => ({
  success,
  ...(data && { data }),
  ...(errorMessage && { error: { message: errorMessage } }),
});

/**
 * Type-safe mock for database operations
 */
export const createMockDbOperation = <TResult>(result: TResult) => {
  return vi.fn().mockResolvedValue(result);
};

/**
 * Helper for creating mock error responses
 */
export const mockApiError = (message: string, code?: string) => ({
  success: false,
  error: { message, ...(code && { code }) },
});

/**
 * Utility for type-safe mocking of complex objects with partial overrides
 */
export const createMockWithOverrides = <T extends Record<string, unknown>>(
  base: T,
  overrides: Partial<T> = {}
): T => ({
  ...base,
  ...overrides,
});

/**
 * Helper for mocking date-dependent operations
 */
export const mockCurrentDate = (date: Date = new Date()) => {
  const mockDate = new Date(date);
  vi.useFakeTimers();
  vi.setSystemTime(mockDate);
  return mockDate;
};

/**
 * Reset all mocks helper
 */
export const resetAllMocks = () => {
  vi.clearAllMocks();
  vi.resetAllMocks();
};

/**
 * Helper for testing async operations with proper error handling
 * Returns the error if thrown, or throws if no error
 */
export const expectAsyncToThrow = async (asyncFn: () => Promise<unknown>): Promise<Error> => {
  try {
    await asyncFn();
    throw new Error('Expected function to throw');
  } catch (error) {
    if (error instanceof Error) {
      return error;
    }
    throw error;
  }
};

/**
 * Type-safe test data validator
 */
export const validateTestData = <T>(data: unknown, validator: (item: unknown) => item is T): T => {
  if (!validator(data)) {
    throw new Error('Test data validation failed');
  }
  return data;
};

/** Collects SQL text fragments and bound parameter values from a Drizzle SQL chunk. */
export function sqlWalk(query: unknown): { text: string; values: unknown[] } {
  const parts: string[] = [];
  const values: unknown[] = [];
  const walk = (node: unknown) => {
    if (node === undefined || node === null) return;
    if (typeof node === 'string' || typeof node === 'number' || typeof node === 'boolean') {
      values.push(node);
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node === 'object') {
      const record = node as Record<string, unknown>;
      if ('queryChunks' in record) {
        walk(record.queryChunks);
        return;
      }
      const nameSymbol = Symbol.for('drizzle:Name');
      if (nameSymbol in record && typeof record[nameSymbol] === 'string') {
        parts.push(record[nameSymbol]);
      }
      if (typeof record.name === 'string') parts.push(record.name);
      if ('encoder' in record && 'value' in record) {
        values.push(record.value);
        return;
      }
      if (Array.isArray(record.value)) {
        record.value.forEach((entry) => {
          if (typeof entry === 'string') parts.push(entry);
        });
      } else if ('value' in record) {
        values.push(record.value);
      }
    }
  };
  walk(query);
  return { text: parts.join(' '), values };
}
