import type { UserWithRoles } from '@/types/auth';

import { z } from 'zod';

import { apiError, ERROR_CODES } from '@/lib/api-response';
import {
  requireAdmin,
  requireDeliveryRole,
  requireOperationalRole,
  type RoleGuardResult,
} from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { errorMeta, logError, type LogMeta } from '@/lib/log-error';
import { tryParseJsonBody } from '@/lib/validation';

export type RouteRole = 'admin' | 'operational' | 'delivery';

export type RouteAuthResult =
  { ok: true; user: UserWithRoles } | { ok: false; response: ReturnType<typeof apiError> };

export type RoutePayloadResult<T> =
  { ok: true; data: T } | { ok: false; response: ReturnType<typeof apiError> };

export type RouteJsonResult =
  { ok: true; body: unknown } | { ok: false; response: ReturnType<typeof apiError> };

function runRoleGuard(role: RouteRole): Promise<RoleGuardResult> {
  switch (role) {
    case 'admin':
      return requireAdmin();
    case 'operational':
      return requireOperationalRole();
    case 'delivery':
      return requireDeliveryRole();
  }
}

function guardFailure(reason: 'unauthorized' | 'forbidden'): ReturnType<typeof apiError> {
  if (reason === 'forbidden') {
    return apiError(ERROR_CODES.FORBIDDEN, 'Forbidden', { status: 403 });
  }
  return apiError(ERROR_CODES.UNAUTHORIZED, 'Authentication required', { status: 401 });
}

function validationResponse(
  message: string | undefined,
  issues: { message?: string }[]
): ReturnType<typeof apiError> {
  return apiError(ERROR_CODES.VALIDATION_ERROR, message ?? issues[0]?.message ?? 'Invalid input', {
    status: 400,
  });
}

/** Role guard for reads and POST-as-read endpoints (no CSRF/demo policy). */
export async function authorizeRole(role: RouteRole): Promise<RouteAuthResult> {
  const guard = await runRoleGuard(role);
  if (!guard.ok) return { ok: false, response: guardFailure(guard.reason) };
  return { ok: true, user: guard.user };
}

/**
 * Shared authenticated mutation policy. Fixed order: demo limit -> role guard
 * -> CSRF. CSRF is verified against the user id resolved by the guard so the
 * policy never re-reads the session.
 */
export async function authorizeMutation(
  request: Request,
  options: { role: RouteRole }
): Promise<RouteAuthResult> {
  const demoLimited = await checkDemoMutationLimit(request);
  if (demoLimited) return { ok: false, response: demoLimited };

  const guard = await runRoleGuard(options.role);
  if (!guard.ok) return { ok: false, response: guardFailure(guard.reason) };

  const token = await getCSRFTokenFromRequest(request);
  if (!token || !(await verifyCSRFToken(token, guard.user.id))) {
    return {
      ok: false,
      response: apiError(ERROR_CODES.CSRF_INVALID, 'Invalid CSRF token', { status: 403 }),
    };
  }

  return { ok: true, user: guard.user };
}

/** Validates a UUID path parameter (ZodError is mapped to 400 by `routeError`). */
export function parseUuidParam(value: string, message: string): string {
  return z.uuid(message).parse(value);
}

/** Narrows a JSON value to a plain object (not null/array/primitive). */
export function isPlainJsonObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function malformedJsonResponse(): ReturnType<typeof apiError> {
  return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
}

/**
 * Reads a JSON body. By default a bare JSON `null` is treated like malformed
 * JSON, matching the shared `parseJsonBody` contract; callers with custom
 * non-object validation messages can pass `allowNull` to keep handing `null`
 * to their own checks.
 */
export async function readJsonBody(
  request: Request,
  options: { allowNull?: boolean } = {}
): Promise<RouteJsonResult> {
  const result = await tryParseJsonBody(request);
  if (!result.ok) return { ok: false, response: malformedJsonResponse() };
  if (result.body === null && !options.allowNull) {
    return { ok: false, response: malformedJsonResponse() };
  }
  return { ok: true, body: result.body };
}

/** Validates a parsed payload against a Zod schema, mapping failures to 400. */
export function parseSchema<T>(
  schema: z.ZodType<T>,
  input: unknown,
  options: { validationMessage?: string } = {}
): RoutePayloadResult<T> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      response: validationResponse(options.validationMessage, parsed.error.issues),
    };
  }
  return { ok: true, data: parsed.data };
}

/**
 * Parses and validates a JSON request body. Malformed JSON (including a bare
 * `null` payload) answers 400 `Malformed JSON body`; schema failures answer
 * 400 with the first issue message (or `validationMessage`).
 */
export async function parseJsonRequest<T>(
  request: Request,
  schema: z.ZodType<T>,
  options: { validationMessage?: string } = {}
): Promise<RoutePayloadResult<T>> {
  const parsedBody = await readJsonBody(request);
  if (!parsedBody.ok) return parsedBody;
  return parseSchema(schema, parsedBody.body, options);
}

/**
 * Maps route errors to the shared envelope: Zod validation issues -> 400
 * (unless `mapZod` is false for catch-all reads), route-specific domain errors
 * via `map`, everything else logged through `logError` and answered with a
 * generic 500 (or custom status).
 */
export function routeError(
  error: unknown,
  options: {
    scope: string;
    logMessage: string;
    fallbackMessage: string;
    status?: number;
    meta?: LogMeta;
    zodMessage?: string;
    mapZod?: boolean;
    map?: (error: unknown) => ReturnType<typeof apiError> | null;
  }
): ReturnType<typeof apiError> {
  if (options.mapZod !== false && error instanceof z.ZodError) {
    return validationResponse(options.zodMessage, error.issues);
  }
  const mapped = options.map?.(error);
  if (mapped) return mapped;
  logError(options.scope, options.logMessage, errorMeta(error, options.meta));
  return apiError(ERROR_CODES.INTERNAL_ERROR, options.fallbackMessage, {
    status: options.status ?? 500,
  });
}
