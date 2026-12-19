import type { ReactNode } from 'react';

import { renderHook, act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import { hasAdminRole } from '@/lib/auth/roles';
import { useAuth, AuthProvider } from '@/modules/auth/context/auth-context';
import { clearCSRFTokenCache, getCSRFToken } from '@/modules/core/lib/api-client';
import { type UserWithRoles } from '@/types/auth';

// Mock Next.js router
const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('useAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearCSRFTokenCache();
    mockPush.mockClear();
    mockFetch.mockReset();
    // Default mock for session check - returns not authenticated
    mockFetch.mockResolvedValue({
      ok: false,
    });
  });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthProvider>{children}</AuthProvider>
  );

  it('throws error when used outside AuthProvider', () => {
    expect(() => renderHook(() => useAuth())).toThrow(
      'useAuth must be used within an AuthProvider'
    );
  });

  it('initializes with loading state and no user', async () => {
    // Ensure fetch is mocked before rendering to prevent act() warnings
    mockFetch.mockResolvedValueOnce({
      ok: false,
    });

    const { result } = renderHook(() => useAuth(), { wrapper });

    // Wait for the initial async session check to complete
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.user).toBe(null);
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('fetches user session on mount', async () => {
    const mockUser: UserWithRoles = {
      id: '1',
      email: 'test@example.com',
      name: 'Test User',
      lastLoginAt: null,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      roles: [{ id: 1, name: 'user', description: 'User role' }],
    };

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ data: { user: mockUser } }),
    });

    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.loading).toBe(true);

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.user).toEqual(mockUser);
    expect(result.current.isAuthenticated).toBe(true);
    expect(mockFetch).toHaveBeenCalledWith('/api/auth/session', {
      signal: expect.any(AbortSignal),
    });
  });

  it('uses a server-seeded user immediately without fetching the session', async () => {
    const seededUser: UserWithRoles = {
      id: 'seeded-1',
      email: 'admin@example.com',
      name: 'Seeded Admin',
      lastLoginAt: null,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      roles: [{ id: 1, name: 'admin', description: 'Administrator' }],
    };
    const seededWrapper = ({ children }: { children: ReactNode }) => (
      <AuthProvider initialUser={seededUser}>{children}</AuthProvider>
    );

    const { result } = renderHook(() => useAuth(), { wrapper: seededWrapper });

    expect(result.current.user).toEqual(seededUser);
    expect(result.current.loading).toBe(false);
    expect(result.current.isAuthenticated).toBe(true);
    expect(hasAdminRole(result.current.user?.roles)).toBe(true);

    await act(async () => {
      await Promise.resolve();
    });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('treats a seeded null session as signed out without fetching', async () => {
    const seededWrapper = ({ children }: { children: ReactNode }) => (
      <AuthProvider initialUser={null}>{children}</AuthProvider>
    );

    const { result } = renderHook(() => useAuth(), { wrapper: seededWrapper });

    expect(result.current.user).toBe(null);
    expect(result.current.loading).toBe(false);
    expect(result.current.isAuthenticated).toBe(false);

    await act(async () => {
      await Promise.resolve();
    });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('aborts the fallback session fetch on unmount', async () => {
    let signal: AbortSignal | undefined;
    mockFetch.mockImplementationOnce((_url: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise(() => {});
    });

    const { result, unmount } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(1));

    unmount();
    expect(signal?.aborted).toBe(true);
  });

  it('handles session fetch failure', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
    });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.user).toBe(null);
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('handles login success', async () => {
    const mockUser: UserWithRoles = {
      id: '1',
      email: 'test@example.com',
      name: 'Test User',
      lastLoginAt: null,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      roles: [{ id: 1, name: 'user', description: 'User role' }],
    };

    mockFetch.mockResolvedValueOnce({
      ok: false, // Initial session check fails
    });

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ data: { user: mockUser } }),
    });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    let loginResult = false;
    await act(async () => {
      loginResult = await result.current.login('test@example.com', 'password');
    });

    expect(loginResult).toBe(true);
    expect(result.current.user).toEqual(mockUser);
    expect(result.current.isAuthenticated).toBe(true);
    expect(mockPush).toHaveBeenCalledWith('/dashboard');
    expect(mockFetch).toHaveBeenLastCalledWith('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@example.com', password: 'password' }),
    });
  });

  it('handles login failure', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false, // Initial session check fails
    });

    mockFetch.mockResolvedValueOnce({
      ok: false, // Login fails
    });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    let loginResult = true;
    await act(async () => {
      loginResult = await result.current.login('test@example.com', 'wrongpassword');
    });

    expect(loginResult).toBe(false);
    expect(result.current.user).toBe(null);
    expect(result.current.isAuthenticated).toBe(false);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('handles login network error', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false, // Initial session check fails
    });

    mockFetch.mockRejectedValueOnce(new Error('Network error'));

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    let loginResult = true;
    await act(async () => {
      loginResult = await result.current.login('test@example.com', 'password');
    });

    expect(loginResult).toBe(false);
    expect(result.current.user).toBe(null);
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('handles logout success', async () => {
    const mockUser: UserWithRoles = {
      id: '1',
      email: 'test@example.com',
      name: 'Test User',
      lastLoginAt: null,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      roles: [{ id: 1, name: 'user', description: 'User role' }],
    };

    // Setup initial authenticated state
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ data: { user: mockUser } }),
    });

    mockFetch.mockResolvedValueOnce({
      ok: true, // Logout succeeds
      json: () => Promise.resolve({ success: true, data: {} }),
    });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.user).toEqual(mockUser);
    });

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.user).toBe(null);
    expect(result.current.isAuthenticated).toBe(false);
    expect(mockPush).toHaveBeenCalledWith('/login');
    expect(mockFetch).toHaveBeenLastCalledWith('/api/auth/logout', {
      method: 'POST',
    });
  });

  it('handles logout failure gracefully', async () => {
    const mockUser: UserWithRoles = {
      id: '1',
      email: 'test@example.com',
      name: 'Test User',
      lastLoginAt: null,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      roles: [{ id: 1, name: 'user', description: 'User role' }],
    };

    // Setup initial authenticated state
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ data: { user: mockUser } }),
    });

    mockFetch.mockRejectedValueOnce(new Error('Logout failed'));

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.user).toEqual(mockUser);
    });

    await act(async () => {
      await result.current.logout();
    });

    // Should still clear user even if logout request fails
    expect(result.current.user).toBe(null);
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('clears the cached CSRF token on login and logout', async () => {
    const mockUser: UserWithRoles = {
      id: '1',
      email: 'test@example.com',
      name: 'Test User',
      lastLoginAt: null,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      roles: [{ id: 1, name: 'admin', description: 'Administrator' }],
    };
    let csrfCount = 0;
    mockFetch.mockImplementation((url: string) => {
      if (url === '/api/csrf') {
        csrfCount += 1;
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({ success: true, data: { csrf_token: `token-${csrfCount}` } }),
        });
      }
      if (url === '/api/auth/session') return Promise.resolve({ ok: false });
      if (url === '/api/auth/login') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true, data: { user: mockUser } }),
        });
      }
      if (url === '/api/auth/logout') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true, data: {} }),
        });
      }
      return Promise.resolve({ ok: false });
    });

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(await getCSRFToken()).toBe('token-1');
    expect(await getCSRFToken()).toBe('token-1');

    await act(async () => {
      expect(await result.current.login('test@example.com', 'password')).toBe(true);
    });
    expect(await getCSRFToken()).toBe('token-2');

    await act(async () => {
      await result.current.logout();
    });
    expect(await getCSRFToken()).toBe('token-3');
  });

  it('clears the cached CSRF token when the fallback session resolves a user', async () => {
    const mockUser: UserWithRoles = {
      id: '1',
      email: 'test@example.com',
      name: 'Test User',
      lastLoginAt: null,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      roles: [{ id: 1, name: 'admin', description: 'Administrator' }],
    };
    let csrfCount = 0;
    mockFetch.mockImplementation((url: string) => {
      if (url === '/api/csrf') {
        csrfCount += 1;
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({ success: true, data: { csrf_token: `token-${csrfCount}` } }),
        });
      }
      if (url === '/api/auth/session') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true, data: { user: mockUser } }),
        });
      }
      return Promise.resolve({ ok: false });
    });

    expect(await getCSRFToken()).toBe('token-1');
    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.user).toEqual(mockUser));
    expect(await getCSRFToken()).toBe('token-2');
  });

  it('sets loading state during operations', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false, // Initial session check fails
    });

    mockFetch.mockImplementationOnce(
      () =>
        new Promise((resolve) =>
          setTimeout(
            () =>
              resolve({
                ok: true,
                json: () =>
                  Promise.resolve({
                    data: {
                      user: {
                        id: '1',
                        email: 'test@example.com',
                        name: 'Test',
                        lastLoginAt: null,
                        deletedAt: null,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                        roles: [{ id: 1, name: 'user', description: 'User role' }],
                      },
                    },
                  }),
              }),
            100
          )
        )
    );

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    let loadingStates: boolean[] = [];
    const recordLoading = () => loadingStates.push(result.current.loading);

    act(() => {
      recordLoading();
      result.current.login('test@example.com', 'password').then(() => recordLoading());
    });

    recordLoading();

    // Should have captured loading states: false (initial), true (during login), false (after login)
    expect(loadingStates.some((state) => state === true)).toBe(true);
  });
});
