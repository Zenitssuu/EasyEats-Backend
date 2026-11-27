import { and, count, desc, eq, ne, sql } from 'drizzle-orm';
import type { Address, AddressLabel } from '../../../core/domains/address.domain';
import type { AddressesRepositoryPort } from '../../../core/ports/outbound/addresses.repository.port';
import type { Db } from './client';
import { mapPgError } from './errors';
import { userAddresses } from './schema';
import { querier } from './transaction';

type AddressRow = typeof userAddresses.$inferSelect;

const toDomain = (row: AddressRow): Address => ({
  id: row.id,
  userId: row.userId,
  label: row.label as AddressLabel,
  line1: row.line1,
  line2: row.line2,
  city: row.city,
  state: row.state,
  postalCode: row.postalCode,
  country: row.country,
  latitude: row.latitude,
  longitude: row.longitude,
  isDefault: row.isDefault,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export const addressesRepository = ({ db }: { db: Db }): AddressesRepositoryPort => ({
  listByUser: async (userId) => {
    try {
      const rows = await querier(db)
        .select()
        .from(userAddresses)
        .where(eq(userAddresses.userId, userId))
        .orderBy(desc(userAddresses.createdAt));
      return rows.map(toDomain);
    } catch (err) {
      throw mapPgError('postgres.addresses.listByUser', err);
    }
  },

  findById: async (userId, id) => {
    try {
      const rows = await querier(db)
        .select()
        .from(userAddresses)
        .where(and(eq(userAddresses.userId, userId), eq(userAddresses.id, id)))
        .limit(1);
      const row = rows[0];
      return row ? toDomain(row) : null;
    } catch (err) {
      throw mapPgError('postgres.addresses.findById', err);
    }
  },

  countByUser: async (userId) => {
    try {
      const rows = await querier(db)
        .select({ value: count() })
        .from(userAddresses)
        .where(eq(userAddresses.userId, userId));
      return Number(rows[0]?.value ?? 0);
    } catch (err) {
      throw mapPgError('postgres.addresses.countByUser', err);
    }
  },

  insert: async (address) => {
    try {
      const rows = await querier(db)
        .insert(userAddresses)
        .values({
          id: address.id,
          userId: address.userId,
          label: address.label,
          line1: address.line1,
          line2: address.line2,
          city: address.city,
          state: address.state,
          postalCode: address.postalCode,
          country: address.country,
          latitude: address.latitude,
          longitude: address.longitude,
          isDefault: address.isDefault,
          createdAt: address.createdAt,
          updatedAt: address.updatedAt,
        })
        .returning();
      const row = rows[0];
      if (!row) throw new Error('insert returned no row');
      return toDomain(row);
    } catch (err) {
      throw mapPgError('postgres.addresses.insert', err);
    }
  },

  update: async (address) => {
    try {
      const rows = await querier(db)
        .update(userAddresses)
        .set({
          label: address.label,
          line1: address.line1,
          line2: address.line2,
          city: address.city,
          state: address.state,
          postalCode: address.postalCode,
          country: address.country,
          latitude: address.latitude,
          longitude: address.longitude,
          isDefault: address.isDefault,
          updatedAt: address.updatedAt,
        })
        .where(and(eq(userAddresses.userId, address.userId), eq(userAddresses.id, address.id)))
        .returning();
      const row = rows[0];
      if (!row) throw new Error('update returned no row');
      return toDomain(row);
    } catch (err) {
      throw mapPgError('postgres.addresses.update', err);
    }
  },

  delete: async (userId, id) => {
    try {
      await querier(db)
        .delete(userAddresses)
        .where(and(eq(userAddresses.userId, userId), eq(userAddresses.id, id)));
    } catch (err) {
      throw mapPgError('postgres.addresses.delete', err);
    }
  },

  clearDefault: async (userId, exceptId?) => {
    try {
      const where =
        exceptId === undefined
          ? and(eq(userAddresses.userId, userId), eq(userAddresses.isDefault, true))
          : and(eq(userAddresses.userId, userId), eq(userAddresses.isDefault, true), ne(userAddresses.id, exceptId));
      await querier(db)
        .update(userAddresses)
        .set({ isDefault: false, updatedAt: sql`now()` })
        .where(where);
    } catch (err) {
      throw mapPgError('postgres.addresses.clearDefault', err);
    }
  },
});
