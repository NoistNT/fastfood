/** POST JSON customer lookup so free-text search terms never enter URLs/logs. */
export function requestCustomerSearch(query: string, signal?: AbortSignal): Promise<Response> {
  return fetch('/api/customers/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
    ...(signal ? { signal } : {}),
  });
}
