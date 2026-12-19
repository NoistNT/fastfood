import { asc, eq, sql } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { roles, userRoles, users } from '@/db/schema';
import { isUniqueViolation } from '@/lib/db-errors';

export interface StaffRow {
  id: string;
  name: string;
  email: string | null;
  role: string | null;
  active: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export class DuplicateStaffEmailError extends Error {
  constructor() {
    super('Email already belongs to a staff account');
    this.name = 'DuplicateStaffEmailError';
  }
}

export class StaffRoleNotFoundError extends Error {
  constructor() {
    super('Role not found');
    this.name = 'StaffRoleNotFoundError';
  }
}

export type StaffRoleChangeFailure = 'not_found' | 'self_demotion' | 'last_admin';
export type StaffStatusChangeFailure = 'not_found' | 'self_deactivation' | 'last_admin';
export type StaffWriteResult<Failure extends string> =
  { ok: true } | { ok: false; reason: Failure };

// Serializes admin-guard mutations inside the same `db.batch` transaction so
// two concurrent demotions/deactivations cannot both see two active admins.
const STAFF_GUARD_LOCK_NAMESPACE = 4271;
const STAFF_GUARD_LOCK_KEY = 20261219;

function groupStaffRows(
  rows: {
    id: string;
    name: string;
    email: string | null;
    role: string | null;
    deletedAt: Date | null;
    lastLoginAt: Date | null;
    createdAt: Date;
  }[]
): StaffRow[] {
  const grouped = new Map<string, StaffRow>();
  for (const row of rows) {
    const existing = grouped.get(row.id);
    if (!existing) {
      grouped.set(row.id, {
        id: row.id,
        name: row.name,
        email: row.email,
        role: row.role,
        active: row.deletedAt === null,
        lastLoginAt: row.lastLoginAt,
        createdAt: row.createdAt,
      });
      continue;
    }
    if (!existing.role || row.role === 'admin') {
      existing.role = row.role ?? existing.role;
    }
  }
  return Array.from(grouped.values());
}

/** Staff roster for the admin-only Staff page, including deactivated accounts. */
export async function listStaff(): Promise<StaffRow[]> {
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: roles.name,
      deletedAt: users.deletedAt,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .leftJoin(userRoles, eq(users.id, userRoles.userId))
    .leftJoin(roles, eq(userRoles.roleId, roles.id))
    .orderBy(asc(users.name));

  return groupStaffRows(rows);
}

export async function findStaffAccount(id: string): Promise<StaffRow | null> {
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: roles.name,
      deletedAt: users.deletedAt,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .leftJoin(userRoles, eq(users.id, userRoles.userId))
    .leftJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(users.id, id))
    .limit(10);

  return groupStaffRows(rows)[0] ?? null;
}

export async function getRoleId(roleName: string): Promise<number> {
  const [role] = await db
    .select({ id: roles.id })
    .from(roles)
    .where(eq(roles.name, roleName))
    .limit(1);
  if (!role) throw new StaffRoleNotFoundError();
  return role.id;
}

/**
 * Adds a staff account without a password (it receives a setup link) and
 * assigns one operational role. Email uniqueness is case-insensitive.
 */
export async function createStaff(input: {
  name: string;
  email: string;
  roleName: string;
}): Promise<StaffRow> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const roleId = await getRoleId(input.roleName);

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .limit(1);
  if (existing) throw new DuplicateStaffEmailError();

  const id = crypto.randomUUID();
  const now = new Date();

  try {
    await db.batch([
      db.insert(users).values({
        id,
        name,
        email,
        passwordHash: null,
        createdAt: now,
        updatedAt: now,
      }),
      db.insert(userRoles).values({ userId: id, roleId }),
    ]);
  } catch (error) {
    if (isUniqueViolation(error)) throw new DuplicateStaffEmailError();
    throw error;
  }

  return {
    id,
    name,
    email,
    role: input.roleName,
    active: true,
    lastLoginAt: null,
    createdAt: now,
  };
}

interface StaffGuardResultRow {
  status: string;
}

interface BatchExecuteResult {
  rows: StaffGuardResultRow[];
}

function guardStatus(result: unknown): string {
  const rows = (result as BatchExecuteResult | undefined)?.rows;
  return rows?.[0]?.status ?? 'not_found';
}

/**
 * Replaces a staff account's role with the self-demotion and last-active-admin
 * invariants evaluated inside the same transaction as the write (advisory lock
 * + guarded statement, since neon-http has no interactive transactions).
 */
export async function replaceStaffRole(input: {
  staffId: string;
  roleName: string;
  actorId: string;
}): Promise<StaffWriteResult<StaffRoleChangeFailure>> {
  const roleId = await getRoleId(input.roleName);
  const results = await db.batch([
    db.execute(
      sql`SELECT pg_advisory_xact_lock(${STAFF_GUARD_LOCK_NAMESPACE}, ${STAFF_GUARD_LOCK_KEY})`
    ),
    db.execute(sql`
      WITH target AS (
        SELECT ${users.id} AS id,
               (${users.deletedAt} IS NULL) AS active,
               EXISTS (
                 SELECT 1
                 FROM ${userRoles}
                 INNER JOIN ${roles} ON ${roles.id} = ${userRoles.roleId}
                 WHERE ${userRoles.userId} = ${users.id}
                   AND ${roles.name} = 'admin'
               ) AS is_admin
        FROM ${users}
        WHERE ${users.id} = ${input.staffId}
      ),
      guard AS (
        SELECT t.id,
          CASE
            WHEN t.is_admin AND ${input.roleName} <> 'admin' AND t.id = ${input.actorId}
              THEN 'self_demotion'
            WHEN t.is_admin AND ${input.roleName} <> 'admin' AND t.active
              AND (
                SELECT count(*)
                FROM ${users} u2
                INNER JOIN ${userRoles} ur2 ON ur2.user_id = u2.id
                INNER JOIN ${roles} r2 ON r2.id = ur2.role_id
                WHERE r2.name = 'admin' AND u2.deleted_at IS NULL
              ) <= 1
              THEN 'last_admin'
            ELSE 'ok'
          END AS status
        FROM target t
      ),
      removed AS (
        DELETE FROM ${userRoles}
        WHERE ${userRoles.userId} IN (SELECT id FROM guard WHERE status = 'ok')
          AND ${userRoles.roleId} <> ${roleId}
        RETURNING ${userRoles.userId}
      ),
      inserted AS (
        INSERT INTO ${userRoles} (user_id, role_id)
        SELECT id, ${roleId} FROM guard WHERE status = 'ok'
        ON CONFLICT (user_id, role_id) DO NOTHING
        RETURNING user_id
      )
      SELECT COALESCE((SELECT status FROM guard LIMIT 1), 'not_found') AS status
    `),
  ]);

  const status = guardStatus(results[1]);
  if (status !== 'ok') {
    return { ok: false, reason: status as StaffRoleChangeFailure };
  }
  return { ok: true };
}

/**
 * Activates or deactivates staff with the self-deactivation and
 * last-active-admin invariants evaluated atomically with the update.
 */
export async function setStaffActive(input: {
  staffId: string;
  active: boolean;
  actorId: string;
}): Promise<StaffWriteResult<StaffStatusChangeFailure>> {
  const results = await db.batch([
    db.execute(
      sql`SELECT pg_advisory_xact_lock(${STAFF_GUARD_LOCK_NAMESPACE}, ${STAFF_GUARD_LOCK_KEY})`
    ),
    db.execute(sql`
      WITH target AS (
        SELECT ${users.id} AS id,
               (${users.deletedAt} IS NULL) AS active,
               EXISTS (
                 SELECT 1
                 FROM ${userRoles}
                 INNER JOIN ${roles} ON ${roles.id} = ${userRoles.roleId}
                 WHERE ${userRoles.userId} = ${users.id}
                   AND ${roles.name} = 'admin'
               ) AS is_admin
        FROM ${users}
        WHERE ${users.id} = ${input.staffId}
      ),
      guard AS (
        SELECT t.id,
          CASE
            WHEN NOT ${input.active} AND t.id = ${input.actorId}
              THEN 'self_deactivation'
            WHEN NOT ${input.active} AND t.is_admin AND t.active
              AND (
                SELECT count(*)
                FROM ${users} u2
                INNER JOIN ${userRoles} ur2 ON ur2.user_id = u2.id
                INNER JOIN ${roles} r2 ON r2.id = ur2.role_id
                WHERE r2.name = 'admin' AND u2.deleted_at IS NULL
              ) <= 1
              THEN 'last_admin'
            ELSE 'ok'
          END AS status
        FROM target t
      ),
      updated AS (
        UPDATE ${users}
        SET deleted_at = CASE WHEN ${input.active} THEN NULL ELSE now() END,
            updated_at = now()
        WHERE ${users.id} IN (SELECT id FROM guard WHERE status = 'ok')
        RETURNING ${users.id}
      )
      SELECT COALESCE((SELECT status FROM guard LIMIT 1), 'not_found') AS status
    `),
  ]);

  const status = guardStatus(results[1]);
  if (status !== 'ok') {
    return { ok: false, reason: status as StaffStatusChangeFailure };
  }
  return { ok: true };
}
