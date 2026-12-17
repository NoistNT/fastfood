import { and, asc, count, eq, isNull, sql } from 'drizzle-orm';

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

/** Counts live admins so the last admin cannot be demoted or deactivated. */
export async function countActiveAdmins(): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(users)
    .innerJoin(userRoles, eq(users.id, userRoles.userId))
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(and(eq(roles.name, 'admin'), isNull(users.deletedAt)));

  return Number(row?.value ?? 0);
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

export async function replaceStaffRole(userId: string, roleName: string): Promise<void> {
  const roleId = await getRoleId(roleName);
  await db.batch([
    db.delete(userRoles).where(eq(userRoles.userId, userId)),
    db.insert(userRoles).values({ userId, roleId }),
  ]);
}

export async function setStaffActive(userId: string, active: boolean): Promise<void> {
  await db
    .update(users)
    .set({ deletedAt: active ? null : new Date(), updatedAt: new Date() })
    .where(eq(users.id, userId));
}
