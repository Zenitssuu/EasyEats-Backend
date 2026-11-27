import { ConflictError } from '../../../core/domains/errors';
import type { InboxRepositoryPort } from '../../../core/ports/outbound/inbox.repository.port';
import type { Db } from './client';
import { mapPgError } from './errors';
import { inboxMessages } from './schema';
import { querier } from './transaction';

export const inboxRepository = ({ db }: { db: Db }): InboxRepositoryPort => ({
  markProcessed: async (consumer, messageId, at) => {
    try {
      await querier(db).insert(inboxMessages).values({
        consumer,
        messageId,
        processedAt: at,
      });
      return true;
    } catch (err) {
      const mapped = mapPgError('postgres.inbox.markProcessed', err);
      if (mapped instanceof ConflictError) return false;
      throw mapped;
    }
  },
});
