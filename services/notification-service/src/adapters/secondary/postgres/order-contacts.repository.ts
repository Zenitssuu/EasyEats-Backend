import { eq } from 'drizzle-orm';
import type { OrderContactsRepositoryPort } from '../../../core/ports/outbound/order-contacts.repository.port';
import type { Db } from './client';
import { mapPgError } from './errors';
import { orderContacts } from './schema';
import { querier } from './transaction';

export const orderContactsRepository = ({ db }: { db: Db }): OrderContactsRepositoryPort => ({
  upsert: async (contact) => {
    try {
      const updatedAt = new Date();
      await querier(db)
        .insert(orderContacts)
        .values({
          orderId: contact.orderId,
          customerId: contact.customerId,
          customerEmail: contact.customerEmail,
          customerName: contact.customerName,
          updatedAt,
        })
        .onConflictDoUpdate({
          target: orderContacts.orderId,
          set: {
            customerId: contact.customerId,
            customerEmail: contact.customerEmail,
            customerName: contact.customerName,
            updatedAt,
          },
        });
    } catch (err) {
      throw mapPgError('postgres.orderContacts.upsert', err);
    }
  },

  findByOrderId: async (orderId) => {
    try {
      const rows = await querier(db)
        .select({
          orderId: orderContacts.orderId,
          customerId: orderContacts.customerId,
          customerEmail: orderContacts.customerEmail,
          customerName: orderContacts.customerName,
        })
        .from(orderContacts)
        .where(eq(orderContacts.orderId, orderId))
        .limit(1);
      return rows[0] ?? null;
    } catch (err) {
      throw mapPgError('postgres.orderContacts.findByOrderId', err);
    }
  },
});
