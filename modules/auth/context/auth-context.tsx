'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

import { type UserWithRoles } from '@/types/auth';
import { clearCSRFTokenCache, requestJson } from '@/modules/core/lib/api-client';

interface AuthContextType {
  user: UserWithRoles | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
  /** Server-seeded session user; omit to fall back to a client session fetch. */
  initialUser?: UserWithRoles | null;
}

interface SessionPayload {
  user: UserWithRoles | null;
}

export function AuthProvider({ children, initialUser }: AuthProviderProps) {
  const hasInitialUser = initialUser !== undefined;
  const [user, setUser] = useState<UserWithRoles | null>(initialUser ?? null);
  const [loading, setLoading] = useState(!hasInitialUser);
  const router = useRouter();
  const previousUserIdRef = useRef<string | null>(initialUser?.id ?? null);

  useEffect(() => {
    const currentUserId = user?.id ?? null;
    if (currentUserId !== previousUserIdRef.current) {
      clearCSRFTokenCache();
      previousUserIdRef.current = currentUserId;
    }
  }, [user]);

  useEffect(() => {
    if (hasInitialUser) return;

    const controller = new AbortController();
    let cancelled = false;

    const fetchUser = async () => {
      try {
        setLoading(true);
        const payload = await requestJson<SessionPayload>('/api/auth/session', {
          signal: controller.signal,
          fallbackErrorMessage: 'Failed to retrieve session',
        });
        if (cancelled) return;
        setUser(payload.user ?? null);
      } catch {
        if (!cancelled) {
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void fetchUser();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [hasInitialUser]);

  const login = async (email: string, password: string) => {
    setLoading(true);
    try {
      const payload = await requestJson<SessionPayload>('/api/auth/login', {
        method: 'POST',
        json: { email, password },
        fallbackErrorMessage: 'Login failed',
      });
      clearCSRFTokenCache();
      setUser(payload.user ?? null);

      // Auth-only operations app: every operational session lands on the dashboard.
      router.push('/dashboard');

      return true;
    } catch (_error) {
      return false;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      await requestJson('/api/auth/logout', {
        method: 'POST',
        fallbackErrorMessage: 'Logout failed',
      });

      // Always clear user on logout attempt, regardless of response
      setUser(null);
      clearCSRFTokenCache();
      router.push('/login');
    } catch (_error) {
      // Still clear user even if request fails
      setUser(null);
      clearCSRFTokenCache();
      router.push('/login');
    } finally {
      setLoading(false);
    }
  };

  const isAuthenticated = !!user;

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
