import type { Role, User } from '@/types/auth';

export type IdentityFixtureRow = User & {
  roleId: number | null;
  roleName: string | null;
  roleDescription: string | null;
};

export const baseIdentityRow: IdentityFixtureRow = {
  id: 'user-1',
  name: 'Sam',
  email: 'sam@example.com',
  passwordHash: 'stored-hash',
  lastLoginAt: null,
  deletedAt: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  roleId: null,
  roleName: null,
  roleDescription: null,
};

export function identityRow(
  overrides: Partial<IdentityFixtureRow> = {},
  role: Partial<Role> | null = null
): IdentityFixtureRow {
  return {
    ...baseIdentityRow,
    ...overrides,
    roleId: role?.id ?? overrides.roleId ?? null,
    roleName: role?.name ?? overrides.roleName ?? null,
    roleDescription: role?.description ?? overrides.roleDescription ?? null,
  };
}
