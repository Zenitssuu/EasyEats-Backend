import { eq } from 'drizzle-orm';
import type { Role, User, UserStatus } from '../../../core/domains/user.domain';
import type { UsersRepositoryPort } from '../../../core/ports/outbound/users.repository.port';
import type { Db } from './client';
import { mapPgError } from './errors';
import { users } from './schema';
import { querier } from './transaction';

type UserRow = typeof users.$inferSelect;

const toDomain = (row: UserRow): User => ({
  id: row.id,
  externalSubject: row.externalSubject,
  email: row.email,
  fullName: row.fullName,
  phone: row.phone,
  roles: row.roles as Role[],
  status: row.status as UserStatus,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export const usersRepository = ({ db }: { db: Db }): UsersRepositoryPort => ({
  findBySubject: async (subject) => {
    try {
      const rows = await querier(db).select().from(users).where(eq(users.externalSubject, subject)).limit(1);
      const row = rows[0];
      return row ? toDomain(row) : null;
    } catch (err) {
      throw mapPgError('postgres.users.findBySubject', err);
    }
  },

  findById: async (id) => {
    try {
      const rows = await querier(db).select().from(users).where(eq(users.id, id)).limit(1);
      const row = rows[0];
      return row ? toDomain(row) : null;
    } catch (err) {
      throw mapPgError('postgres.users.findById', err);
    }
  },

  insert: async (user) => {
    try {
      const rows = await querier(db)
        .insert(users)
        .values({
          id: user.id,
          externalSubject: user.externalSubject,
          email: user.email,
          fullName: user.fullName,
          phone: user.phone,
          roles: user.roles,
          status: user.status,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        })
        .returning();
      const row = rows[0];
      if (!row) throw new Error('insert returned no row');
      return toDomain(row);
    } catch (err) {
      throw mapPgError('postgres.users.insert', err);
    }
  },

  update: async (user) => {
    try {
      const rows = await querier(db)
        .update(users)
        .set({
          email: user.email,
          fullName: user.fullName,
          phone: user.phone,
          roles: user.roles,
          status: user.status,
          updatedAt: user.updatedAt,
        })
        .where(eq(users.id, user.id))
        .returning();
      const row = rows[0];
      if (!row) throw new Error('update returned no row');
      return toDomain(row);
    } catch (err) {
      throw mapPgError('postgres.users.update', err);
    }
  },
});
