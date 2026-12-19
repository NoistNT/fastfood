import type { NextRequest } from 'next/server';

import { z } from 'zod';
import { and, count, eq, isNull, sql, type SQL } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { customers, orders } from '@/db/schema';
import { apiError, apiSuccess, ERROR_CODES } from '@/lib/api-response';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { errorMessage, logError } from '@/lib/log-error';
import { parseJsonBody } from '@/lib/validation';
import { checkDemoMutationLimit } from '@/lib/demo-guard';

const mergeIdsSchema = z.object({
  winnerId: z.uuid('Invalid winner ID'),
  loserId: z.uuid('Invalid loser ID'),
});

const mergeBodySchema = mergeIdsSchema.refine((value) => value.winnerId !== value.loserId, {
  message: 'Cannot merge a customer into themselves',
});

interface MergeCustomer {
  id: string;
  name: string;
  phoneNumber: string | null;
  address: string | null;
  notes: string | null;
}

async function loadLiveCustomer(id: string): Promise<MergeCustomer | null> {
  const [row] = await db
    .select({
      id: customers.id,
      name: customers.name,
      phoneNumber: customers.phoneNumber,
      address: customers.address,
      notes: customers.notes,
    })
    .from(customers)
    .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
    .limit(1);
  return row ?? null;
}

function checkAdminGuard(guard: { ok: boolean; reason?: string }) {
  if (guard.ok) return null;
  return {
    reason: guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
    message: guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
    status: guard.reason === 'forbidden' ? 403 : 401,
  } as const;
}

async function checkCsrf(request: Request) {
  const csrfToken = await getCSRFTokenFromRequest(request);
  if (!csrfToken || !(await verifyCSRFToken(csrfToken))) {
    return apiError(ERROR_CODES.CSRF_INVALID, 'Invalid CSRF token', { status: 403 });
  }
  return null;
}

function fillableFields(winner: MergeCustomer, loser: MergeCustomer) {
  return [
    ...(!winner.phoneNumber && loser.phoneNumber ? (['phoneNumber'] as const) : []),
    ...(!winner.address && loser.address ? (['address'] as const) : []),
    ...(!winner.notes && loser.notes ? (['notes'] as const) : []),
  ];
}

/**
 * GET /api/customers/merge?winnerId=&loserId= — previews a duplicate merge:
 * orders moving and empty contact fields that get filled from the loser.
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireAdmin();
    const denied = checkAdminGuard(guard);
    if (denied) {
      return apiError(denied.reason, denied.message, { status: denied.status });
    }

    const { winnerId, loserId } = mergeIdsSchema.parse(
      Object.fromEntries(request.nextUrl.searchParams)
    );
    if (winnerId === loserId) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Cannot merge a customer into themselves', {
        status: 400,
      });
    }

    const [winner, loser] = await Promise.all([
      loadLiveCustomer(winnerId),
      loadLiveCustomer(loserId),
    ]);
    if (!winner || !loser) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Customer not found', { status: 404 });
    }

    const orderRows = await db
      .select({ value: count() })
      .from(orders)
      .where(eq(orders.customerId, loserId));

    return apiSuccess({
      winner: { id: winner.id, name: winner.name },
      loser: { id: loser.id, name: loser.name },
      ordersMoving: Number(orderRows[0]?.value ?? 0),
      fieldsFilling: fillableFields(winner, loser),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.issues[0].message, { status: 400 });
    }
    logError('customers', 'Merge preview failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to preview merge', { status: 500 });
  }
}

/**
 * POST /api/customers/merge — merges a duplicate customer (loser) into the
 * surviving contact (winner): orders repointed, empty contact fields filled,
 * loser soft-deleted. ADMIN only.
 */
export async function POST(request: NextRequest) {
  try {
    const demoLimited = await checkDemoMutationLimit(request);
    if (demoLimited) return demoLimited;
    const guard = await requireAdmin();
    const denied = checkAdminGuard(guard);
    if (denied) {
      return apiError(denied.reason, denied.message, { status: denied.status });
    }

    const csrfFailed = await checkCsrf(request);
    if (csrfFailed) return csrfFailed;

    const body = await parseJsonBody(request);
    if (body === null) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }
    const { winnerId, loserId } = mergeBodySchema.parse(body);

    const [winner, loser] = await Promise.all([
      loadLiveCustomer(winnerId),
      loadLiveCustomer(loserId),
    ]);
    if (!winner || !loser) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Customer not found', { status: 404 });
    }

    const fieldsFilling = fillableFields(winner, loser);
    const fillSet: {
      phoneNumber?: SQL;
      address?: SQL;
      notes?: SQL;
    } = {};
    if (fieldsFilling.includes('phoneNumber')) {
      fillSet.phoneNumber = sql`COALESCE(NULLIF(phone_number, ''), (SELECT loser.phone_number FROM ${customers} AS loser WHERE loser.id = ${loserId}))`;
    }
    if (fieldsFilling.includes('address')) {
      fillSet.address = sql`COALESCE(NULLIF(address, ''), (SELECT loser.address FROM ${customers} AS loser WHERE loser.id = ${loserId}))`;
    }
    if (fieldsFilling.includes('notes')) {
      fillSet.notes = sql`COALESCE(NULLIF(notes, ''), (SELECT loser.notes FROM ${customers} AS loser WHERE loser.id = ${loserId}))`;
    }

    // Serialize the whole merge against concurrent edits/merges touching
    // either contact (row locks held to transaction end), check liveness at
    // write time, retire the loser before filling the winner (so its partial
    // unique phone index entry is freed), and COALESCE winner fields so a
    // concurrent edit is never overwritten. All statements run in one
    // neon-http batch transaction. `deleted_at = now()` marks the retirement
    // performed by this same transaction (now() is constant within it).
    const winnerLive = sql`EXISTS (
      SELECT 1 FROM ${customers} AS winner
      WHERE winner.id = ${winnerId} AND winner.deleted_at IS NULL
    )`;
    const loserLive = sql`EXISTS (
      SELECT 1 FROM ${customers} AS loser
      WHERE loser.id = ${loserId} AND loser.deleted_at IS NULL
    )`;
    const lockStatement = db.execute(sql`
      SELECT ${customers.id} FROM ${customers}
      WHERE ${customers.id} IN (${winnerId}, ${loserId})
      ORDER BY ${customers.id}
      FOR UPDATE
    `);
    const moveOrders = db
      .update(orders)
      .set({ customerId: winnerId })
      .where(and(eq(orders.customerId, loserId), winnerLive, loserLive))
      .returning({ id: orders.id });
    const retireLoser = db
      .update(customers)
      .set({ deletedAt: sql`now()`, updatedAt: sql`now()` })
      .where(and(eq(customers.id, loserId), isNull(customers.deletedAt), winnerLive))
      .returning({ id: customers.id });
    const fillWinner =
      fieldsFilling.length > 0
        ? db
            .update(customers)
            .set({ ...fillSet, updatedAt: sql`now()` })
            .where(
              and(
                eq(customers.id, winnerId),
                isNull(customers.deletedAt),
                sql`EXISTS (
                  SELECT 1 FROM ${customers} AS loser
                  WHERE loser.id = ${loserId} AND loser.deleted_at = now()
                )`
              )
            )
        : null;
    const batchResults = fillWinner
      ? await db.batch([lockStatement, moveOrders, retireLoser, fillWinner])
      : await db.batch([lockStatement, moveOrders, retireLoser]);
    const movedOrders = batchResults[1] as { id: string }[];
    const retiredLoser = batchResults[2] as { id: string }[];
    if (!retiredLoser || retiredLoser.length === 0) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Customer not found', { status: 404 });
    }

    return apiSuccess({
      merged: {
        winnerId,
        loserId,
        ordersMoved: movedOrders?.length ?? 0,
        fieldsFilled: fieldsFilling,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.issues[0].message, { status: 400 });
    }
    logError('customers', 'Customer merge failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to merge customers', { status: 500 });
  }
}
