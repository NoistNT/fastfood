import type { Role, SafeUser, UserWithRoles } from '@/types/auth';

import { and, eq, isNull, sql, type SQL } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { roles, userRoles, users } from '@/db/schema';
import { verifyPassword } from '@/lib/auth/password';

/** Normalize an account email for case-insensitive matching and storage. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function emailPredicate(email: string): SQL {
  return sql`lower(${users.email}) = ${normalizeEmail(email)}`;
}

const identitySelection = {
  id: users.id,
  name: users.name,
  email: users.email,
  passwordHash: users.passwordHash,
  lastLoginAt: users.lastLoginAt,
  deletedAt: users.deletedAt,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
  roleId: roles.id,
  roleName: roles.name,
  roleDescription: roles.description,
};

function projectSafeUser(user: {
  id: string;
  name: string;
  email: string | null;
  lastLoginAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): SafeUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    lastLoginAt: user.lastLoginAt,
    deletedAt: user.deletedAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/** Whitelist the session-safe user projection (never credential material). */
export function toSafeUser(user: UserWithRoles): UserWithRoles {
  return { ...projectSafeUser(user), roles: user.roles };
}

export interface AccountIdentity {
  readonly user: UserWithRoles;
  readonly active: boolean;
  verifyPassword(password: string): Promise<boolean>;
}

async function loadIdentityRows(where: SQL | undefined) {
  return db
    .select(identitySelection)
    .from(users)
    .leftJoin(userRoles, eq(users.id, userRoles.userId))
    .leftJoin(roles, eq(userRoles.roleId, roles.id))
    .where(where);
}

function mapIdentityRows(
  rows: Awaited<ReturnType<typeof loadIdentityRows>>
): AccountIdentity | null {
  const first = rows[0];
  if (!first) return null;

  const rolesById = new Map<number, Role>();
  for (const row of rows) {
    if (row.id !== first.id) continue;
    if (row.roleId !== null && row.roleName !== null) {
      rolesById.set(row.roleId, {
        id: row.roleId,
        name: row.roleName,
        description: row.roleDescription,
      });
    }
  }

  const user: UserWithRoles = {
    ...projectSafeUser(first),
    roles: Array.from(rolesById.values()),
  };
  const passwordHash = first.passwordHash;

  return {
    user,
    active: user.deletedAt === null,
    verifyPassword: async (password) =>
      passwordHash ? await verifyPassword(password, passwordHash) : false,
  };
}

/** Active account by id with fresh roles and a session-safe projection. */
export async function findActiveIdentityById(userId: string): Promise<AccountIdentity | null> {
  const rows = await loadIdentityRows(and(eq(users.id, userId), isNull(users.deletedAt)));
  return mapIdentityRows(rows);
}

/** Active account matched case-insensitively by email with fresh roles. */
export async function findActiveIdentityByEmail(email: string): Promise<AccountIdentity | null> {
  const rows = await loadIdentityRows(and(emailPredicate(email), isNull(users.deletedAt)));
  return mapIdentityRows(rows);
}

/**
 * Any account (active or deactivated) by id. Use `active` to distinguish a
 * deactivated account from a missing one; prefer `findActiveIdentityById`
 * whenever deactivated accounts must not resolve.
 */
export async function findIdentityById(userId: string): Promise<AccountIdentity | null> {
  const rows = await loadIdentityRows(eq(users.id, userId));
  return mapIdentityRows(rows);
}

/** Case-insensitive email uniqueness across active and deactivated accounts. */
export async function isEmailTaken(email: string): Promise<boolean> {
  const rows = await db.select({ id: users.id }).from(users).where(emailPredicate(email)).limit(1);
  return rows.length > 0;
}
