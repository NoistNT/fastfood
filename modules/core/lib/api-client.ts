export interface ApiErrorOptions {
  details?: unknown;
  status?: number;
}

export class ApiError extends Error {
  readonly code: string;
  readonly details?: unknown;
  readonly status: number;

  constructor(code: string, message: string, options: ApiErrorOptions = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.details = options.details;
    this.status = options.status ?? 0;
  }
}

export interface RequestJsonOptions<T = unknown> {
  method?: string;
  headers?: Record<string, string>;
  credentials?: RequestCredentials;
  signal?: AbortSignal;
  /** JSON request body; sets `Content-Type: application/json` when present. */
  json?: unknown;
  /** Runtime contract parser for the envelope's `data` value. */
  parse?: (data: unknown) => T;
  /** Localized fallback for errors without a server message. */
  fallbackErrorMessage?: string;
}

export interface MutateJsonOptions<T = unknown> extends RequestJsonOptions<T> {
  method?: string;
}

export const CSRF_INVALIDATION_STORAGE_KEY = 'fastfood.csrf.invalidated';

let cachedCsrfToken: string | null = null;
let csrfTokenRequest: Promise<string> | null = null;
let csrfGeneration = 0;

function resetCsrfTokenState() {
  csrfGeneration += 1;
  cachedCsrfToken = null;
  csrfTokenRequest = null;
}

function notifyOtherTabsOfCsrfClear() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      CSRF_INVALIDATION_STORAGE_KEY,
      `${Date.now()}:${Math.random().toString(36).slice(2)}`
    );
  } catch {
    // Storage can be unavailable (private mode); same-tab cache still clears.
  }
}

let csrfStorageListenerAttached = false;
function attachCsrfStorageListener() {
  if (csrfStorageListenerAttached || typeof window === 'undefined') return;
  csrfStorageListenerAttached = true;
  window.addEventListener('storage', (event) => {
    if (event.key === CSRF_INVALIDATION_STORAGE_KEY) {
      resetCsrfTokenState();
    }
  });
}
attachCsrfStorageListener();

/**
 * Clears the cached CSRF token and invalidates any token request still in
 * flight. Broadcasts the invalidation to other tabs so a token minted for a
 * previous session is never reused after login/logout/session changes.
 */
export function clearCSRFTokenCache() {
  resetCsrfTokenState();
  notifyOtherTabsOfCsrfClear();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

function createAbortError(): DOMException {
  return new DOMException('The operation was aborted.', 'AbortError');
}

function raceWithSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(createAbortError());
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(createAbortError());
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      }
    );
  });
}

async function fetchCsrfToken(generation: number): Promise<string> {
  try {
    const response = await fetch('/api/csrf', { method: 'GET' });
    if (!response.ok) return '';
    const payload: unknown = await response.json();
    if (!isRecord(payload) || !isRecord(payload.data)) return '';
    if (generation !== csrfGeneration) return '';
    const token = payload.data.csrf_token;
    if (typeof token !== 'string' || token.length === 0) return '';
    cachedCsrfToken = token;
    return token;
  } catch {
    return '';
  }
}

/** Single-flight CSRF token fetch shared by concurrent mutations. */
export function getCSRFToken(): Promise<string> {
  if (cachedCsrfToken) return Promise.resolve(cachedCsrfToken);
  if (csrfTokenRequest) return csrfTokenRequest;

  const generation = csrfGeneration;
  const request = fetchCsrfToken(generation).finally(() => {
    if (csrfTokenRequest === request) {
      csrfTokenRequest = null;
    }
  });
  csrfTokenRequest = request;
  return request;
}

function buildHeaders(
  headers: Record<string, string> | undefined,
  json: unknown,
  csrfToken?: string
): Record<string, string> | undefined {
  const next: Record<string, string> = { ...headers };
  if (
    json !== undefined &&
    !Object.keys(next).some((key) => key.toLowerCase() === 'content-type')
  ) {
    next['Content-Type'] = 'application/json';
  }
  if (csrfToken) {
    next['x-csrf-token'] = csrfToken;
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

function buildInit(options: {
  method?: string;
  headers?: Record<string, string>;
  credentials?: RequestCredentials;
  signal?: AbortSignal;
  json?: unknown;
}): RequestInit | null {
  const init: RequestInit = {};
  if (options.method) init.method = options.method;
  if (options.headers) init.headers = options.headers;
  if (options.json !== undefined) init.body = JSON.stringify(options.json);
  if (options.credentials) init.credentials = options.credentials;
  if (options.signal) init.signal = options.signal;
  return Object.keys(init).length > 0 ? init : null;
}

function errorFromPayload(
  payload: unknown,
  status: number,
  fallbackErrorMessage: string
): ApiError {
  if (isRecord(payload)) {
    const errorPayload = isRecord(payload.error) ? payload.error : payload;
    const code =
      typeof errorPayload.code === 'string' && errorPayload.code.length > 0
        ? errorPayload.code
        : `HTTP_${status}`;
    const message =
      typeof errorPayload.message === 'string' && errorPayload.message.length > 0
        ? errorPayload.message
        : fallbackErrorMessage;
    return new ApiError(code, message, { details: errorPayload.details, status });
  }
  return new ApiError(`HTTP_${status}`, fallbackErrorMessage, { status });
}

async function readApiError(response: Response, fallbackErrorMessage: string): Promise<ApiError> {
  try {
    const payload: unknown = await response.json();
    return errorFromPayload(payload, response.status, fallbackErrorMessage);
  } catch {
    return new ApiError(`HTTP_${response.status}`, fallbackErrorMessage, {
      status: response.status,
    });
  }
}

async function executeJson<T>(
  url: string,
  init: RequestInit | null,
  parse: ((data: unknown) => T) | undefined,
  fallbackErrorMessage: string | undefined
): Promise<T> {
  const fallback = fallbackErrorMessage ?? 'Request failed';
  let response: Response;
  try {
    response = init ? await fetch(url, init) : await fetch(url);
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError('NETWORK_ERROR', fallback);
  }

  if (!response.ok) {
    throw await readApiError(response, fallback);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError('INVALID_RESPONSE', fallback, { status: response.status });
  }

  if (!isRecord(payload) || !('data' in payload)) {
    if (isRecord(payload) && payload.error !== undefined) {
      throw errorFromPayload(payload, response.status, fallback);
    }
    throw new ApiError('INVALID_RESPONSE', fallback, { status: response.status });
  }

  const data = payload.data;
  if (!parse) return data as T;

  try {
    return parse(data);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('INVALID_RESPONSE', fallback, { status: response.status });
  }
}

/** Safe read request: no CSRF token, preserves fetch init shape. */
export async function requestJson<T = unknown>(
  url: string,
  options: RequestJsonOptions<T> = {}
): Promise<T> {
  const { method, headers, credentials, signal, json, parse, fallbackErrorMessage } = options;
  if (signal?.aborted) throw createAbortError();
  const init = buildInit({
    method,
    headers: buildHeaders(headers, json),
    credentials,
    signal,
    json,
  });
  return executeJson(url, init, parse, fallbackErrorMessage);
}

/** Mutation request: attaches the session CSRF token and JSON body headers. */
export async function mutateJson<T = unknown>(
  url: string,
  options: MutateJsonOptions<T> = {}
): Promise<T> {
  const {
    method = 'POST',
    headers,
    credentials,
    signal,
    json,
    parse,
    fallbackErrorMessage,
  } = options;
  if (signal?.aborted) throw createAbortError();

  const csrfToken = await raceWithSignal(getCSRFToken(), signal);
  if (signal?.aborted) throw createAbortError();

  const init = buildInit({
    method,
    headers: buildHeaders(headers, json, csrfToken),
    credentials,
    signal,
    json,
  });
  try {
    return await executeJson(url, init, parse, fallbackErrorMessage);
  } catch (error) {
    if (error instanceof ApiError && error.code === 'CSRF_INVALID') {
      clearCSRFTokenCache();
    }
    throw error;
  }
}
