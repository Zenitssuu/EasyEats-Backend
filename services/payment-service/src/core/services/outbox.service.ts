import type { OutboxServicePort } from '../ports/inbound/outbox.port';
import type { ClockPort } from '../ports/outbound/clock.port';
import type { EventPublisherPort } from '../ports/outbound/event-publisher.port';
import type { LoggerPort } from '../ports/outbound/logger.port';
import type { OutboxRepositoryPort } from '../ports/outbound/outbox.repository.port';
import { withSpan } from './with-span';

const backoffSeconds = (attempts: number): number => Math.min(2 ** attempts, 900);

export const outboxService = ({
  logger,
  outbox,
  publisher,
  clock,
  batchSize,
  leaseSeconds,
  maxAttempts,
}: {
  logger: LoggerPort;
  outbox: OutboxRepositoryPort;
  publisher: EventPublisherPort;
  clock: ClockPort;
  batchSize: number;
  leaseSeconds: number;
  maxAttempts: number;
}): OutboxServicePort => {
  const log = logger.child({ service: 'outbox' });

  return {
    relayBatch: () =>
      withSpan('outbox.relayBatch', { 'outbox.batchSize': batchSize }, async () => {
        const now = clock.now();
        const claimed = await outbox.claimBatch({ limit: batchSize, now, leaseSeconds });
        if (claimed.length === 0) return 0;

        for (const event of claimed) {
          try {
            await publisher.publish(event);
            await outbox.markPublished(event.id, clock.now());
          } catch (err) {
            const message = err instanceof Error ? err.message : 'publish failed';
            const retryAt =
              event.attempts >= maxAttempts
                ? null
                : new Date(clock.now().getTime() + backoffSeconds(event.attempts) * 1000);
            await outbox.markFailed(event.id, { error: message, retryAt });
            log.warn('outbox publish failed', {
              eventId: event.id,
              eventType: event.eventType,
              attempts: event.attempts,
              deadLetter: retryAt === null,
              error: message,
            });
          }
        }

        return claimed.length;
      }),
  };
};
