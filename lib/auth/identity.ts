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

const safeUserSelection = {
  id: users.id,
  name: users.name,
  email: users.email,
  lastLoginAt: users.lastLoginAt,
  deletedAt: users.deletedAt,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
};

const roleSelection = {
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

function projectRoles(
  rows: { roleId: number | null; roleName: string | null; roleDescription: string | null }[]
): Role[] {
  const rolesById = new Map<number, Role>();
  for (const row of rows) {
    if (row.roleId !== null && row.roleName !== null) {
      rolesById.set(row.roleId, {
        id: row.roleId,
        name: row.roleName,
        description: row.roleDescription,
      });
    }
  }
  return Array.from(rolesById.values());
}

async function loadRoles(userId: string): Promise<Role[]> {
  const rows = await db
    .select(roleSelection)
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, userId));
  return projectRoles(rows);
}

export interface LoginAccount {
  /** Session-safe account projection (without roles); never credential material. */
  readonly user: SafeUser;
  /** Verifies a candidate password against the stored credential. */
  verifyPassword(password: string): Promise<boolean>;
  /** Loads fresh roles after credentials pass and returns the session-safe projection. */
  loadUserWithRoles(): Promise<UserWithRoles>;
}

/** Active account matched case-insensitively by email for credential verification. */
export async function findActiveLoginAccountByEmail(email: string): Promise<LoginAccount | null> {
  const [account] = await db
    .select({ ...safeUserSelection, passwordHash: users.passwordHash })
    .from(users)
    .where(and(emailPredicate(email), isNull(users.deletedAt)))
    .limit(1);
  if (!account) return null;

  const safeUser = projectSafeUser(account);
  const passwordHash = account.passwordHash;
  return {
    user: safeUser,
    verifyPassword: async (password) =>
      passwordHash ? await verifyPassword(password, passwordHash) : false,
    loadUserWithRoles: async () => ({ ...safeUser, roles: await loadRoles(safeUser.id) }),
  };
}

/**
 * Active account by id with fresh roles and a session-safe projection. Never
 * selects credential material; deactivated accounts do not resolve.
 */
export async function findActiveUserWithRoles(userId: string): Promise<UserWithRoles | null> {
  const rows = await db
    .select({ ...safeUserSelection, ...roleSelection })
    .from(users)
    .leftJoin(userRoles, eq(users.id, userRoles.userId))
    .leftJoin(roles, eq(userRoles.roleId, roles.id))
    .where(and(eq(users.id, userId), isNull(users.deletedAt)));
  const first = rows[0];
  if (!first) return null;
  return { ...projectSafeUser(first), roles: projectRoles(rows) };
}

/** Active account id matched case-insensitively by email (token flows). */
export async function findActiveAccountIdByEmail(email: string): Promise<string | null> {
  const [account] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(emailPredicate(email), isNull(users.deletedAt)))
    .limit(1);
  return account?.id ?? null;
}

export interface AccountStatus {
  readonly id: string;
  readonly email: string | null;
  readonly active: boolean;
}

/**
 * Account status by id, including deactivated accounts, so callers such as
 * staff setup links can distinguish inactive from missing. Never selects
 * credential material or roles.
 */
export async function findAccountStatusById(userId: string): Promise<AccountStatus | null> {
  const [account] = await db
    .select({ id: users.id, email: users.email, deletedAt: users.deletedAt })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!account) return null;
  return { id: account.id, email: account.email, active: account.deletedAt === null };
}

/** Case-insensitive email uniqueness across active and deactivated accounts. */
export async function isEmailTaken(email: string): Promise<boolean> {
  const rows = await db.select({ id: users.id }).from(users).where(emailPredicate(email)).limit(1);
  return rows.length > 0;
}
