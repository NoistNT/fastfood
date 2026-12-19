import type { UserWithRoles } from '@/types/auth';

/** Whitelist the session-safe user projection (never credential material). */
export function toSafeUser(user: UserWithRoles): UserWithRoles {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    lastLoginAt: user.lastLoginAt,
    deletedAt: user.deletedAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    roles: user.roles,
  };
}
