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
import { parseJsonBody } from '@/lib/validation';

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

/** Role guard for reads and POST-as-read endpoints (no CSRF/demo policy). */
export async function authorizeRole(role: RouteRole): Promise<RouteAuthResult> {
  const guard = await runRoleGuard(role);
  if (!guard.ok) return { ok: false, response: guardFailure(guard.reason) };
  return { ok: true, user: guard.user };
}

/**
 * Shared authenticated mutation policy. Fixed order: demo limit -> role guard
 * -> CSRF. CSRF is verified against the user id resolved by the guard so the
 * policy never re-reads the session. Demo and CSRF checks default on.
 */
export async function authorizeMutation(
  request: Request,
  options: { role: RouteRole; csrf?: boolean; demo?: boolean }
): Promise<RouteAuthResult> {
  const { role, csrf = true, demo = true } = options;

  if (demo) {
    const demoLimited = await checkDemoMutationLimit(request);
    if (demoLimited) return { ok: false, response: demoLimited };
  }

  const guard = await runRoleGuard(role);
  if (!guard.ok) return { ok: false, response: guardFailure(guard.reason) };

  if (csrf) {
    const token = await getCSRFTokenFromRequest(request);
    if (!token || !(await verifyCSRFToken(token, guard.user.id))) {
      return {
        ok: false,
        response: apiError(ERROR_CODES.CSRF_INVALID, 'Invalid CSRF token', { status: 403 }),
      };
    }
  }

  return { ok: true, user: guard.user };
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
  if (!options.allowNull) {
    const body = await parseJsonBody(request);
    if (body === null) return { ok: false, response: malformedJsonResponse() };
    return { ok: true, body };
  }

  try {
    return { ok: true, body: await request.json() };
  } catch {
    return { ok: false, response: malformedJsonResponse() };
  }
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
      response: apiError(
        ERROR_CODES.VALIDATION_ERROR,
        options.validationMessage ?? parsed.error.issues[0]?.message ?? 'Invalid input',
        { status: 400 }
      ),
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
 * Maps route errors to the shared envelope: Zod validation issues -> 400,
 * route-specific domain errors via `map`, everything else logged through
 * `logError` and answered with a generic 500 (or custom status).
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
    map?: (error: unknown) => ReturnType<typeof apiError> | null;
  }
): ReturnType<typeof apiError> {
  if (error instanceof z.ZodError) {
    return apiError(
      ERROR_CODES.VALIDATION_ERROR,
      options.zodMessage ?? error.issues[0]?.message ?? 'Invalid input',
      { status: 400 }
    );
  }
  const mapped = options.map?.(error);
  if (mapped) return mapped;
  logError(options.scope, options.logMessage, errorMeta(error, options.meta));
  return apiError(ERROR_CODES.INTERNAL_ERROR, options.fallbackMessage, {
    status: options.status ?? 500,
  });
}
