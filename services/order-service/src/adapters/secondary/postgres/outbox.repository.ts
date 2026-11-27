import { eq, sql } from 'drizzle-orm';
import type {
  NewOutboxEvent,
  OutboxEvent,
  OutboxRepositoryPort,
} from '../../../core/ports/outbound/outbox.repository.port';
import type { Db } from './client';
import { mapPgError } from './errors';
import { outboxEvents } from './schema';
import { querier } from './transaction';

type ClaimedRow = {
  id: string;
  aggregate_type: string;
  aggregate_id: string;
  event_type: string;
  payload: unknown;
  occurred_at: Date;
  attempts: number;
};

const toDomain = (row: ClaimedRow): OutboxEvent => ({
  id: row.id,
  aggregateType: row.aggregate_type,
  aggregateId: row.aggregate_id,
  eventType: row.event_type,
  payload: row.payload,
  occurredAt: row.occurred_at instanceof Date ? row.occurred_at : new Date(row.occurred_at),
  attempts: row.attempts,
});

export const outboxRepository = ({ db }: { db: Db }): OutboxRepositoryPort => ({
  append: async (event: NewOutboxEvent) => {
    try {
      await querier(db).insert(outboxEvents).values({
        id: event.id,
        aggregateType: event.aggregateType,
        aggregateId: event.aggregateId,
        eventType: event.eventType,
        payload: event.payload,
        occurredAt: event.occurredAt,
        status: 'PENDING',
        attempts: 0,
        availableAt: event.occurredAt,
      });
    } catch (err) {
      throw mapPgError('postgres.outbox.append', err);
    }
  },

  claimBatch: async ({ limit, leaseSeconds }) => {
    try {
      const result = await querier(db).execute(sql`
        UPDATE outbox_events
        SET status = 'PROCESSING',
            locked_until = now() + make_interval(secs => ${leaseSeconds}),
            attempts = attempts + 1
        WHERE id IN (
          SELECT id
          FROM outbox_events
          WHERE (status = 'PENDING' AND available_at <= now())
             OR (status = 'PROCESSING' AND locked_until < now())
          ORDER BY occurred_at
          LIMIT ${limit}
          FOR UPDATE SKIP LOCKED
        )
        RETURNING id, aggregate_type, aggregate_id, event_type, payload, occurred_at, attempts
      `);
      const rows = (result.rows ?? result) as ClaimedRow[];
      return Array.isArray(rows) ? rows.map(toDomain) : [];
    } catch (err) {
      throw mapPgError('postgres.outbox.claimBatch', err);
    }
  },

  markPublished: async (id, at) => {
    try {
      await querier(db)
        .update(outboxEvents)
        .set({
          status: 'PUBLISHED',
          publishedAt: at,
          lockedUntil: null,
          lastError: null,
        })
        .where(eq(outboxEvents.id, id));
    } catch (err) {
      throw mapPgError('postgres.outbox.markPublished', err);
    }
  },

  markFailed: async (id, { error, retryAt }) => {
    try {
      if (retryAt === null) {
        await querier(db)
          .update(outboxEvents)
          .set({
            status: 'FAILED',
            lastError: error,
            lockedUntil: null,
          })
          .where(eq(outboxEvents.id, id));
        return;
      }

      await querier(db)
        .update(outboxEvents)
        .set({
          status: 'PENDING',
          availableAt: retryAt,
          lockedUntil: null,
          lastError: error,
        })
        .where(eq(outboxEvents.id, id));
    } catch (err) {
      throw mapPgError('postgres.outbox.markFailed', err);
    }
  },
});
