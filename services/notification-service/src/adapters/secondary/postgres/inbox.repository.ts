import { and, eq } from 'drizzle-orm';
import type { InboxRepositoryPort } from '../../../core/ports/outbound/inbox.repository.port';
import type { Db } from './client';
import { mapPgError } from './errors';
import { inboxMessages } from './schema';
import { querier } from './transaction';

export const inboxRepository = ({ db }: { db: Db }): InboxRepositoryPort => ({
  isProcessed: async (consumer, messageId) => {
    try {
      const rows = await querier(db)
        .select({ consumer: inboxMessages.consumer })
        .from(inboxMessages)
        .where(and(eq(inboxMessages.consumer, consumer), eq(inboxMessages.messageId, messageId)))
        .limit(1);
      return rows.length > 0;
    } catch (err) {
      throw mapPgError('postgres.inbox.isProcessed', err);
    }
  },

  markProcessed: async (consumer, messageId, at) => {
    try {
      await querier(db).insert(inboxMessages).values({
        consumer,
        messageId,
        processedAt: at,
      });
    } catch (err) {
      throw mapPgError('postgres.inbox.markProcessed', err);
    }
  },
});
