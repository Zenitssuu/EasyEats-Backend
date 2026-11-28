import { and, eq } from 'drizzle-orm';
import type { DeliveriesRepositoryPort } from '../../../core/ports/outbound/deliveries.repository.port';
import type { Db } from './client';
import { mapPgError } from './errors';
import { notificationDeliveries } from './schema';
import { querier } from './transaction';

export const deliveriesRepository = ({ db }: { db: Db }): DeliveriesRepositoryPort => ({
  hasSent: async (sourceEventId, templateKey, recipientEmail) => {
    try {
      const rows = await querier(db)
        .select({ id: notificationDeliveries.id })
        .from(notificationDeliveries)
        .where(
          and(
            eq(notificationDeliveries.sourceEventId, sourceEventId),
            eq(notificationDeliveries.templateKey, templateKey),
            eq(notificationDeliveries.recipientEmail, recipientEmail),
            eq(notificationDeliveries.status, 'SENT')
          )
        )
        .limit(1);
      return rows.length > 0;
    } catch (err) {
      throw mapPgError('postgres.deliveries.hasSent', err);
    }
  },

  recordSent: async (input) => {
    try {
      await querier(db)
        .insert(notificationDeliveries)
        .values({
          id: input.id,
          sourceEventId: input.sourceEventId,
          templateKey: input.templateKey,
          recipientEmail: input.recipientEmail,
          status: 'SENT',
          sentAt: input.sentAt,
        })
        .onConflictDoNothing({
          target: [
            notificationDeliveries.sourceEventId,
            notificationDeliveries.templateKey,
            notificationDeliveries.recipientEmail,
          ],
        });
    } catch (err) {
      throw mapPgError('postgres.deliveries.recordSent', err);
    }
  },
});
