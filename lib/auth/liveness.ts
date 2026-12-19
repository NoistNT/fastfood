import type { Role, SafeUser, UserWithRoles } from '@/types/auth';

import { and, eq, isNull } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { roles, userRoles, users } from '@/db/schema';

/**
 * Resolves the current active identity for a session user id: the account
 * must not be deactivated (`deleted_at IS NULL`) and roles are read fresh from
 * the database, never trusted from a potentially stale JWT. Returns only the
 * `SafeUser` projection (never `passwordHash`), or `null` when the account is
 * missing/deactivated.
 */
export async function findActiveUserWithRoles(userId: string): Promise<UserWithRoles | null> {
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      lastLoginAt: users.lastLoginAt,
      deletedAt: users.deletedAt,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
      roleId: roles.id,
      roleName: roles.name,
      roleDescription: roles.description,
    })
    .from(users)
    .leftJoin(userRoles, eq(users.id, userRoles.userId))
    .leftJoin(roles, eq(userRoles.roleId, roles.id))
    .where(and(eq(users.id, userId), isNull(users.deletedAt)));

  const first = rows[0];
  if (!first) return null;

  const safeUser: SafeUser = {
    id: first.id,
    name: first.name,
    email: first.email,
    lastLoginAt: first.lastLoginAt,
    deletedAt: first.deletedAt,
    createdAt: first.createdAt,
    updatedAt: first.updatedAt,
  };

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

  return { ...safeUser, roles: Array.from(rolesById.values()) };
}
