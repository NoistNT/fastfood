'use client';

import { useCallback, useSyncExternalStore } from 'react';

const listenersByKey = new Map<string, Set<() => void>>();
const memoryValues = new Map<string, string>();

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
      let keyListeners = listenersByKey.get(key);
      if (!keyListeners) {
        keyListeners = new Set();
        listenersByKey.set(key, keyListeners);
      }
      keyListeners.add(callback);
      const onStorage = (event: StorageEvent) => {
        if (event.key === key) {
          memoryValues.delete(key);
          callback();
        }
      };
      window.addEventListener('storage', onStorage);
      return () => {
        keyListeners?.delete(callback);
        if (keyListeners?.size === 0) listenersByKey.delete(key);
        window.removeEventListener('storage', onStorage);
      };
    },
    [key]
  );

  const getSnapshot = useCallback(() => {
    // A value held in memory wins after a failed write or blocked storage read.
    const memory = memoryValues.get(key);
    if (memory !== undefined && isValid(memory)) return memory;
    try {
      const stored = window.localStorage.getItem(key);
      if (stored !== null && isValid(stored)) return stored;
    } catch {
      // Storage is unavailable; use the fallback below.
    }
    return fallback;
  }, [key, fallback, isValid]);

  const getServerSnapshot = useCallback(() => fallback, [fallback]);

  const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setValue = useCallback(
    (next: T) => {
      try {
        window.localStorage.setItem(key, next);
        memoryValues.delete(key);
      } catch {
        memoryValues.set(key, next);
      }
      listenersByKey.get(key)?.forEach((listener) => listener());
    },
    [key]
  );

  return [value, setValue];
}
