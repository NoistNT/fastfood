import type { InferSelectModel } from 'drizzle-orm';
import type { users, roles } from '@/db/schema';

export enum USER_ROLES {
  ADMIN = 'admin',
  STAFF = 'staff',
  DELIVERY = 'delivery',
}

export type User = InferSelectModel<typeof users>;
export type Role = InferSelectModel<typeof roles>;

// Client/session projection: credential material never leaves the server.
export type SafeUser = Omit<User, 'passwordHash'>;
export type UserWithRoles = SafeUser & { roles: Role[] };
