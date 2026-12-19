import type { CustomerRecord } from '@/modules/customers/customers';

import { requestJson } from '@/modules/core/lib/api-client';
import { parseCustomerSearchResult } from '@/modules/dashboard/client-contracts';

/** POST JSON customer lookup so free-text search terms never enter URLs/logs. */
export function requestCustomerSearch(
  query: string,
  signal?: AbortSignal
): Promise<CustomerRecord[]> {
  return requestJson<CustomerRecord[]>('/api/customers/search', {
    method: 'POST',
    json: { query },
    ...(signal ? { signal } : {}),
    parse: parseCustomerSearchResult,
    fallbackErrorMessage: 'Customer search failed',
  });
}
