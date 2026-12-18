'use client';

import { useCallback, useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();

/**
 * Reads a validated localStorage string preference with SSR-safe fallback and
 * notifies all subscribers when the value changes in the current tab.
 */
export function usePersistedValue<T extends string>(
  key: string,
  fallback: T,
  isValid: (value: string) => value is T
): [T, (value: T) => void] {
  const subscribe = useCallback(
    (callback: () => void) => {
      listeners.add(callback);
      const onStorage = (event: StorageEvent) => {
        if (event.key === key) callback();
      };
      window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(callback);
        window.removeEventListener('storage', onStorage);
      };
    },
    [key]
  );

  const getSnapshot = useCallback(() => {
    try {
      const stored = window.localStorage.getItem(key);
      return stored !== null && isValid(stored) ? stored : fallback;
    } catch {
      return fallback;
    }
  }, [key, fallback, isValid]);

  const getServerSnapshot = useCallback(() => fallback, [fallback]);

  const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setValue = useCallback(
    (next: T) => {
      try {
        window.localStorage.setItem(key, next);
      } catch {
        // Keep the preference working for this tab even when storage is blocked.
      }
      listeners.forEach((listener) => listener());
    },
    [key]
  );

  return [value, setValue];
}
