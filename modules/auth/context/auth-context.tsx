'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

import { type UserWithRoles } from '@/types/auth';
import { clearCSRFTokenCache } from '@/modules/core/hooks/use-csrf-token';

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

export function AuthProvider({ children, initialUser }: AuthProviderProps) {
  const hasInitialUser = initialUser !== undefined;
  const [user, setUser] = useState<UserWithRoles | null>(initialUser ?? null);
  const [loading, setLoading] = useState(!hasInitialUser);
  const router = useRouter();

  useEffect(() => {
    if (hasInitialUser) return;

    const controller = new AbortController();
    let cancelled = false;

    const fetchUser = async () => {
      try {
        setLoading(true);
        const response = await fetch('/api/auth/session', { signal: controller.signal });
        if (cancelled) return;
        if (response.ok) {
          const data = await response.json();
          if (cancelled) return;
          setUser(data.data?.user ?? null);
        } else {
          setUser(null);
        }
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
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (response.ok) {
        const data = await response.json();
        setUser(data.data?.user ?? null);

        // Auth-only operations app: every operational session lands on the dashboard.
        router.push('/dashboard');

        return true;
      } else {
        return false;
      }
    } catch (_error) {
      return false;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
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
