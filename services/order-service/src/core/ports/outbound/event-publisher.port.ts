import type { OutboxEvent } from './outbox.repository.port';

export type EventPublisherPort = {
  publish(event: OutboxEvent): Promise<void>;
};
