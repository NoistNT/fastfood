import { isRecord } from '@/lib/type-guards';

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

interface RequestJsonBaseOptions {
  method?: string;
  credentials?: RequestCredentials;
  signal?: AbortSignal;
  /** JSON request body; sets `Content-Type: application/json` when present. */
  json?: unknown;
  /** Localized fallback for errors surfaced to users without a server message. */
  fallbackErrorMessage?: string;
}

export interface RequestJsonOptions<T> extends RequestJsonBaseOptions {
  /** Runtime contract parser for the envelope's `data` value. */
  parse: (data: unknown) => T;
}

type UnparsedRequestJsonOptions = RequestJsonBaseOptions & { parse?: undefined };

interface FetchInitOptions {
  method?: string;
  headers?: Record<string, string>;
  credentials?: RequestCredentials;
  signal?: AbortSignal;
  json?: unknown;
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

type CsrfWindow = Window & { __fastfoodCsrfStorageListener?: boolean };

function attachCsrfStorageListener() {
  if (typeof window === 'undefined') return;
  const csrfWindow = window as CsrfWindow;
  if (csrfWindow.__fastfoodCsrfStorageListener) return;
  csrfWindow.__fastfoodCsrfStorageListener = true;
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

function buildHeaders(json: unknown, csrfToken?: string): Record<string, string> | undefined {
  const next: Record<string, string> = {};
  if (json !== undefined) {
    next['Content-Type'] = 'application/json';
  }
  if (csrfToken) {
    next['x-csrf-token'] = csrfToken;
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

function buildInit(options: FetchInitOptions): RequestInit | null {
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
  fallbackErrorMessage: string | undefined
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
        : (fallbackErrorMessage ?? code);
    return new ApiError(code, message, { details: errorPayload.details, status });
  }
  const code = `HTTP_${status}`;
  return new ApiError(code, fallbackErrorMessage ?? code, { status });
}

async function readApiError(
  response: Response,
  fallbackErrorMessage: string | undefined
): Promise<ApiError> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    if (isAbortError(error)) throw error;
    const code = `HTTP_${response.status}`;
    return new ApiError(code, fallbackErrorMessage ?? code, {
      status: response.status,
    });
  }
  return errorFromPayload(payload, response.status, fallbackErrorMessage);
}

async function executeJson(
  url: string,
  init: RequestInit | null,
  parse: ((data: unknown) => unknown) | undefined,
  fallbackErrorMessage: string | undefined
): Promise<unknown> {
  let response: Response;
  try {
    response = init ? await fetch(url, init) : await fetch(url);
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError('NETWORK_ERROR', fallbackErrorMessage ?? 'NETWORK_ERROR');
  }

  if (!response.ok) {
    throw await readApiError(response, fallbackErrorMessage);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError('INVALID_RESPONSE', fallbackErrorMessage ?? 'INVALID_RESPONSE', {
      status: response.status,
    });
  }

  if (!isRecord(payload) || !('data' in payload)) {
    if (isRecord(payload) && payload.error !== undefined) {
      throw errorFromPayload(payload, response.status, fallbackErrorMessage);
    }
    throw new ApiError('INVALID_RESPONSE', fallbackErrorMessage ?? 'INVALID_RESPONSE', {
      status: response.status,
    });
  }

  const data = payload.data;
  if (!parse) return data;

  try {
    return parse(data);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('INVALID_RESPONSE', fallbackErrorMessage ?? 'INVALID_RESPONSE', {
      status: response.status,
    });
  }
}

/** Safe read request: no CSRF token, preserves fetch init shape. */
export function requestJson(url: string, options?: UnparsedRequestJsonOptions): Promise<unknown>;
// TypeScript overloads require a parser before a typed result can be returned.
// eslint-disable-next-line no-redeclare
export function requestJson<T>(url: string, options: RequestJsonOptions<T>): Promise<T>;
// eslint-disable-next-line no-redeclare
export async function requestJson(
  url: string,
  options: UnparsedRequestJsonOptions | RequestJsonOptions<unknown> = {}
): Promise<unknown> {
  const { method, credentials, signal, json, parse, fallbackErrorMessage } = options;
  if (signal?.aborted) throw createAbortError();
  const init = buildInit({
    method,
    headers: buildHeaders(json),
    credentials,
    signal,
    json,
  });
  return executeJson(url, init, parse, fallbackErrorMessage);
}

/** Mutation request: attaches the session CSRF token and JSON body headers. */
export function mutateJson(url: string, options?: UnparsedRequestJsonOptions): Promise<unknown>;
// eslint-disable-next-line no-redeclare
export function mutateJson<T>(url: string, options: RequestJsonOptions<T>): Promise<T>;
// eslint-disable-next-line no-redeclare
export async function mutateJson(
  url: string,
  options: UnparsedRequestJsonOptions | RequestJsonOptions<unknown> = {}
): Promise<unknown> {
  const { method = 'POST', credentials, signal, json, parse, fallbackErrorMessage } = options;
  if (signal?.aborted) throw createAbortError();

  const csrfToken = await raceWithSignal(getCSRFToken(), signal);
  if (signal?.aborted) throw createAbortError();

  const init = buildInit({
    method,
    headers: buildHeaders(json, csrfToken),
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
