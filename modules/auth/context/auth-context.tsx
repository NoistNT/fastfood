'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

import { type UserWithRoles } from '@/types/auth';
import { parseJsonObject, parseSessionPayload } from '@/modules/dashboard/client-contracts';
import { clearIntakeDrafts } from '@/modules/dashboard/intake-draft';
import { clearCSRFTokenCache, requestJson } from '@/modules/core/lib/api-client';
import { type AuthErrorKind, classifyAuthError } from '@/modules/core/lib/auth-errors';

interface AuthContextType {
  user: UserWithRoles | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  loginError: AuthErrorKind | null;
  logout: () => Promise<void>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
  /** Server-seeded session user; omit to fall back to a client session fetch. */
  initialUser?: UserWithRoles | null;
}

export function AuthProvider({ children, initialUser }: AuthProviderProps) {
  const hasInitialUser = initialUser !== undefined;
  const [user, setUser] = useState<UserWithRoles | null>(initialUser ?? null);
  const [loading, setLoading] = useState(!hasInitialUser);
  const [loginError, setLoginError] = useState<AuthErrorKind | null>(null);
  const mountedRef = useRef(true);
  const router = useRouter();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (hasInitialUser) return;

    const controller = new AbortController();
    let cancelled = false;

    const fetchUser = async () => {
      try {
        setLoading(true);
        const payload = await requestJson('/api/auth/session', {
          signal: controller.signal,
          parse: parseSessionPayload,
        });
        if (cancelled) return;
        clearCSRFTokenCache();
        setUser(payload.user ?? null);
      } catch {
        if (!cancelled) {
          clearCSRFTokenCache();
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
    if (mountedRef.current) {
      setLoading(true);
      setLoginError(null);
    }
    try {
      const payload = await requestJson('/api/auth/login', {
        method: 'POST',
        json: { email, password },
        parse: parseSessionPayload,
      });
      clearCSRFTokenCache();
      if (typeof window !== 'undefined') clearIntakeDrafts(window.sessionStorage);
      if (mountedRef.current) {
        setUser(payload.user ?? null);
        setLoginError(null);
        // Auth-only operations app: every operational session lands on the dashboard.
        router.push('/dashboard');
      }

      return true;
    } catch (error) {
      if (mountedRef.current) setLoginError(classifyAuthError(error));
      return false;
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const logout = async () => {
    if (mountedRef.current) {
      setLoading(true);
      setLoginError(null);
    }
    try {
      await requestJson('/api/auth/logout', {
        method: 'POST',
        parse: parseJsonObject,
      });
    } catch (_error) {
      // Still clear the session locally even if the request fails.
    } finally {
      clearCSRFTokenCache();
      if (typeof window !== 'undefined') clearIntakeDrafts(window.sessionStorage);
      if (mountedRef.current) {
        setUser(null);
        router.push('/login');
        setLoading(false);
      }
    }
  };

  const isAuthenticated = !!user;

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, login, loginError, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
