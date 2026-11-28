import type { SNSClient } from '@aws-sdk/client-sns';
import { topicFor, type EventType } from '@easyeats/contracts/events';
import { createSnsPublisher, type TopicPublisher } from '@easyeats/kit/messaging';
import type { EventPublisherPort } from '../../../core/ports/outbound/event-publisher.port';
import type { OutboxEvent } from '../../../core/ports/outbound/outbox.repository.port';

export const snsEventPublisher = ({
  client,
  accountId,
  region,
  source = 'payment-service',
}: {
  client: SNSClient;
  accountId: string;
  region: string;
  source?: string;
}): EventPublisherPort => {
  const publishers = new Map<string, TopicPublisher>();

  const publisherFor = (topic: string): TopicPublisher => {
    const existing = publishers.get(topic);
    if (existing) return existing;
    const topicArn = `arn:aws:sns:${region}:${accountId}:${topic}`;
    const created = createSnsPublisher({ client, topicArn });
    publishers.set(topic, created);
    return created;
  };

  return {
    publish: async (event: OutboxEvent) => {
      const topic = topicFor(event.eventType as EventType);
      const envelope = {
        id: event.id,
        type: event.eventType,
        occurredAt: event.occurredAt.toISOString(),
        source,
        data: event.payload,
      };
      await publisherFor(topic)(JSON.stringify(envelope), {
        eventType: event.eventType,
        source,
      });
    },
  };
};
