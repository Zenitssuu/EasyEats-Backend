import { z } from 'zod';
import { ForbiddenError, ValidationError } from './errors';

export type Role = 'CUSTOMER' | 'RESTAURANT_OWNER' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'SUSPENDED';

export type User = {
  id: string;
  externalSubject: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  roles: Role[];
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
};

export const UserEvents = { registered: 'user.registered.v1' } as const;

const phoneSchema = z
  .string()
  .regex(/^(?:\+91[6-9]\d{9}|[6-9]\d{9})$/, 'phone must be a 10-digit Indian mobile or E.164 (+91...)');

const fullNameSchema = z.string().trim().min(1).max(100).nullable();

export const newUser = ({
  id,
  subject,
  email,
  fullName,
  now,
}: {
  id: string;
  subject: string;
  email: string;
  fullName: string | null;
  now: Date;
}): User => ({
  id,
  externalSubject: subject,
  email,
  fullName,
  phone: null,
  roles: ['CUSTOMER'],
  status: 'ACTIVE',
  createdAt: now,
  updatedAt: now,
});

export const refreshFromToken = (user: User, claims: { email?: string; fullName?: string }, now: Date): User => {
  const nextEmail = claims.email ?? user.email;
  const nextFullName = claims.fullName !== undefined ? claims.fullName : user.fullName;
  if (nextEmail === user.email && nextFullName === user.fullName) return user;
  return { ...user, email: nextEmail, fullName: nextFullName, updatedAt: now };
};

export const applyProfilePatch = (
  user: User,
  patch: { fullName?: string | null; phone?: string | null },
  now: Date
): User => {
  let fullName = user.fullName;
  let phone = user.phone;

  if (patch.fullName !== undefined) {
    const parsed = fullNameSchema.safeParse(patch.fullName);
    if (!parsed.success) throw new ValidationError(parsed.error.issues[0]?.message ?? 'invalid fullName');
    fullName = parsed.data;
  }

  if (patch.phone !== undefined) {
    if (patch.phone === null) {
      phone = null;
    } else {
      const parsed = phoneSchema.safeParse(patch.phone);
      if (!parsed.success) throw new ValidationError(parsed.error.issues[0]?.message ?? 'invalid phone');
      phone = parsed.data;
    }
  }

  if (fullName === user.fullName && phone === user.phone) return user;
  return { ...user, fullName, phone, updatedAt: now };
};

export const grantRole = (user: User, role: Role, now: Date): User => {
  if (user.roles.includes(role)) return user;
  return { ...user, roles: [...user.roles, role], updatedAt: now };
};

export const hasRole = (user: User, role: Role): boolean => user.roles.includes(role);

export const assertActive = (user: User): void => {
  if (user.status === 'SUSPENDED') throw new ForbiddenError('user is suspended');
};
