'use client';

import { useCallback } from 'react';

import { getCSRFToken } from '@/modules/core/lib/api-client';

/**
 * Compatibility adapter for the shared client transport. Prefer `mutateJson`
 * in components; this hook only exposes the single-flight token getter.
 */
export function useCSRFToken() {
  const getToken = useCallback((): Promise<string> => getCSRFToken(), []);

  return { getToken };
}
