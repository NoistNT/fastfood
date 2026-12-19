import type { UserWithRoles } from '@/types/auth';

import { NextRequest } from 'next/server';
import { describe, beforeEach, it, expect, vi } from 'vitest';

vi.mock('@/lib/auth/session', () => ({
  getSession: vi.fn(),
}));

vi.mock('@/db/drizzle', () => ({
  db: {
    select: vi.fn(),
  },
}));

import { getSession } from '@/lib/auth/session';
import { db } from '@/db/drizzle';
import { POST } from '@/app/api/customers/search/route';

const getSessionMock = vi.mocked(getSession);
const dbMock = vi.mocked(db);

function sessionWith(...roleNames: string[]): UserWithRoles {
  return {
    id: 'u1',
    name: 'Sam',
    email: null,
    lastLoginAt: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    roles: roleNames.map((name) => ({ id: 1, name, description: null })),
  };
}

function mockSearchResult(rows: Record<string, unknown>[]) {
  const limit = vi.fn().mockResolvedValue(rows);
  dbMock.select.mockImplementation(
    () =>
      ({
        from: () => ({ where: () => ({ orderBy: () => ({ limit }) }) }),
      }) as never
  );
}

function requestFor(query: string) {
  return new NextRequest('http://localhost:3000/api/customers/search', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query }),
  });
}

const customer = {
  id: 'c1',
  name: 'Ana',
  phoneNumber: '5491123456789',
  address: 'Calle 1',
  notes: 'Portón verde',
};

describe('POST /api/customers/search', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires authentication', async () => {
    getSessionMock.mockResolvedValue(null);

    const response = await POST(requestFor('ana'));

    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe('UNAUTHORIZED');
  });

  it('rejects civilians without operational roles', async () => {
    getSessionMock.mockResolvedValue(sessionWith('customer'));

    const response = await POST(requestFor('ana'));

    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe('FORBIDDEN');
  });

  it('returns 400 for malformed JSON bodies', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));

    const response = await POST(
      new NextRequest('http://localhost:3000/api/customers/search', {
        method: 'POST',
        body: 'not-json',
      })
    );

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
    expect(dbMock.select).not.toHaveBeenCalled();
  });

  it('validates the query field and minimum length', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));

    for (const body of [{}, { query: 'a' }, [], null]) {
      const response = await POST(
        new NextRequest('http://localhost:3000/api/customers/search', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        })
      );
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
    }
    expect(dbMock.select).not.toHaveBeenCalled();
  });

  it('returns customer contact details for operational roles', async () => {
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    mockSearchResult([customer]);

    const response = await POST(requestFor('ana'));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.customers).toEqual([customer]);
  });

  it('returns a generic 500 and logs without the raw error when the query fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    getSessionMock.mockResolvedValue(sessionWith('staff'));
    dbMock.select.mockImplementation(() => {
      throw new Error('db down for ana@example.com');
    });

    const response = await POST(requestFor('ana'));
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(body.error.message).toBe('Failed to search customers');
    expect(errorSpy).toHaveBeenCalledWith(
      '[customers] Customer search failed',
      expect.objectContaining({ errorName: 'Error' })
    );
    expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('ana@example.com');
    errorSpy.mockRestore();
  });
});
