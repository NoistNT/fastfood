// Mock dependencies before imports
const identityMocks = vi.hoisted(() => ({
  findActiveIdentityByEmail: vi.fn(),
  normalizeEmail: (email: string) => email.trim().toLowerCase(),
}));
vi.mock('@/lib/auth/identity', () => identityMocks);
vi.mock('@/lib/auth/session');
vi.mock('@/lib/rate-limit', () => ({
  authRateLimit: {
    limit: vi.fn(),
  },
  authIpRateLimit: {
    limit: vi.fn(),
  },
  createUserRateLimiter: vi.fn(),
  loginUserRateLimitMax: 5,
}));
vi.mock('@/lib/sanitize');
vi.mock('@/lib/api-response');
vi.mock('@/db/drizzle');

import type { AccountIdentity } from '@/lib/auth/identity';
import type { UserWithRoles } from '@/types/auth';

import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

import { POST as login } from '@/app/api/auth/login/route';
import { login as loginFn } from '@/lib/auth/session';
import { findActiveIdentityByEmail } from '@/lib/auth/identity';
import { authRateLimit, authIpRateLimit, createUserRateLimiter } from '@/lib/rate-limit';
import { sanitizeInput } from '@/lib/sanitize';
import { apiSuccess, apiError } from '@/lib/api-response';
import { db } from '@/db/drizzle';

const mockLogin = vi.mocked(loginFn);
const mockFindActiveIdentityByEmail = vi.mocked(findActiveIdentityByEmail);
const mockAuthRateLimit = vi.mocked(authRateLimit);
const mockAuthIpRateLimit = vi.mocked(authIpRateLimit);
const mockCreateUserRateLimiter = vi.mocked(createUserRateLimiter);
const mockSanitizeInput = vi.mocked(sanitizeInput);
const mockApiSuccess = vi.mocked(apiSuccess);
const mockApiError = vi.mocked(apiError);
const mockDb = vi.mocked(db);

const roles = [{ id: 1, name: 'admin', description: 'Administrator' }];

const mockUser: UserWithRoles = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  email: 'admin@example.com',
  name: 'Admin User',
  lastLoginAt: null,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  roles,
};

function makeIdentity(
  user: UserWithRoles = mockUser
): AccountIdentity & { verifyPassword: ReturnType<typeof vi.fn> } {
  return {
    user,
    active: true,
    verifyPassword: vi.fn().mockResolvedValue(true),
  };
}

describe('/api/auth/login', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Set up default mock responses
    mockApiSuccess.mockImplementation(
      (data) =>
        ({
          json: () =>
            Promise.resolve({
              success: true,
              data,
              meta: { timestamp: new Date().toISOString() },
            }),
          status: 200,
        }) as any
    );

    mockApiError.mockImplementation(
      (code, message, options) =>
        ({
          json: () =>
            Promise.resolve({
              success: false,
              error: { code, message },
              meta: { timestamp: new Date().toISOString() },
            }),
          status: options?.status ?? 500,
        }) as any
    );

    // Mock sanitizeInput to return input as is
    mockSanitizeInput.mockImplementation((input) => input);

    // Mock rate limiters
    mockAuthIpRateLimit.limit.mockResolvedValue({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Date.now() + 600000,
      pending: Promise.resolve(),
    });
    mockAuthRateLimit.limit.mockResolvedValue({
      success: true,
      limit: 5,
      remaining: 4,
      reset: Date.now() + 600000,
      pending: Promise.resolve(),
    });
    mockCreateUserRateLimiter.mockReturnValue({
      limit: vi.fn().mockResolvedValue({
        success: true,
        limit: 5,
        remaining: 4,
        reset: Date.now() + 600000,
        pending: Promise.resolve(),
      }),
    } as any);

    mockFindActiveIdentityByEmail.mockResolvedValue(makeIdentity());

    // Mock database operations
    mockDb.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(undefined),
      }),
    } as any);
  });

  describe('POST /api/auth/login', () => {
    it('should return 401 for invalid email', async () => {
      mockFindActiveIdentityByEmail.mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: 'invalid@example.com',
          password: 'password123',
        }),
      });

      const response = await login(request);
      const result = await response.json();

      expect(response.status).toBe(401);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('UNAUTHORIZED');
      expect(mockFindActiveIdentityByEmail).toHaveBeenCalledWith('invalid@example.com');
    });

    it('should return 401 for invalid password', async () => {
      const identity = makeIdentity();
      identity.verifyPassword.mockResolvedValue(false);
      mockFindActiveIdentityByEmail.mockResolvedValue(identity);

      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: 'admin@example.com',
          password: 'wrongpassword',
        }),
      });

      const response = await login(request);
      const result = await response.json();

      expect(response.status).toBe(401);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('UNAUTHORIZED');
      expect(identity.verifyPassword).toHaveBeenCalledWith('wrongpassword');
    });

    it('should login successfully', async () => {
      mockLogin.mockResolvedValue(undefined);

      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: 'admin@example.com',
          password: 'password123',
        }),
      });

      const response = await login(request);
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data.user).toEqual(mockUser);
      expect(result.data.user).not.toHaveProperty('passwordHash');
      expect(mockLogin).toHaveBeenCalledWith(mockUser);
    });

    it('should validate required fields', async () => {
      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          // Missing password
          email: 'admin@example.com',
        }),
      });

      const response = await login(request);
      const result = await response.json();

      expect(response.status).toBe(400);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('VALIDATION_ERROR');
    });

    it('rate limits by trusted caller IP before trying the email limiter', async () => {
      mockAuthIpRateLimit.limit.mockResolvedValue({
        success: false,
        limit: 10,
        remaining: 0,
        reset: Date.now() + 600000,
        pending: Promise.resolve(),
      });

      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.5, 10.0.0.1' },
        body: JSON.stringify({
          email: 'admin@example.com',
          password: 'password123',
        }),
      });

      const response = await login(request);

      expect(response.status).toBe(429);
      expect(mockAuthIpRateLimit.limit).toHaveBeenCalledWith('203.0.113.5');
      expect(mockAuthRateLimit.limit).not.toHaveBeenCalled();
    });

    it('rate limits by normalized email and rejects over the limit', async () => {
      mockAuthRateLimit.limit.mockResolvedValue({
        success: false,
        limit: 5,
        remaining: 0,
        reset: Date.now() + 600000,
        pending: Promise.resolve(),
      });

      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: 'Admin@Example.com',
          password: 'password123',
        }),
      });

      const response = await login(request);

      expect(response.status).toBe(429);
      expect(mockAuthRateLimit.limit).toHaveBeenCalledWith('admin@example.com');
    });

    it('keeps passwords opaque and only sanitizes the email', async () => {
      const identity = makeIdentity();
      mockFindActiveIdentityByEmail.mockResolvedValue(identity);
      mockLogin.mockResolvedValue(undefined);
      mockSanitizeInput.mockImplementation((input, type) =>
        type === 'email' ? input.toLowerCase().trim() : input
      );

      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: ' Admin@Example.com ',
          password: ' Pass  word1 ',
        }),
      });

      const response = await login(request);

      expect(response.status).toBe(200);
      expect(mockSanitizeInput).toHaveBeenCalledWith(' Admin@Example.com ', 'email');
      expect(mockSanitizeInput).not.toHaveBeenCalledWith(expect.anything(), 'text');
      expect(mockFindActiveIdentityByEmail).toHaveBeenCalledWith('admin@example.com');
      expect(identity.verifyPassword).toHaveBeenCalledWith(' Pass  word1 ');
    });

    it('returns 400 for malformed JSON bodies', async () => {
      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        body: '{invalid',
      });

      const response = await login(request);
      const result = await response.json();

      expect(response.status).toBe(400);
      expect(result.error.code).toBe('VALIDATION_ERROR');
      expect(mockFindActiveIdentityByEmail).not.toHaveBeenCalled();
    });

    it('returns 400 for non-object JSON bodies', async () => {
      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(['admin@example.com', 'password123']),
      });

      const response = await login(request);

      expect(response.status).toBe(400);
    });
  });
});
