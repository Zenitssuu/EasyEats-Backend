import { sql } from 'drizzle-orm';
import type { WebhookInboxRepositoryPort } from '../../../core/ports/outbound/webhook-inbox.repository.port';
import type { Db } from './client';
import { mapPgError } from './errors';
import { querier } from './transaction';

export const webhookInboxRepository = ({ db }: { db: Db }): WebhookInboxRepositoryPort => ({
  recordIfNew: async (provider, eventId, kind, payload, at) => {
    try {
      const result = await querier(db).execute(sql`
        INSERT INTO webhook_inbox (provider, provider_event_id, event_kind, payload, received_at)
        VALUES (${provider}, ${eventId}, ${kind}, ${payload}, ${at})
        ON CONFLICT (provider, provider_event_id) DO NOTHING
        RETURNING provider_event_id
      `);
      const rows = (result.rows ?? result) as unknown[];
      return Array.isArray(rows) && rows.length > 0;
    } catch (err) {
      throw mapPgError('postgres.webhookInbox.recordIfNew', err);
    }
  },
});
