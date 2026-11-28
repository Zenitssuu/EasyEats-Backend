import { PublishCommand, type MessageAttributeValue, type SNSClient } from '@aws-sdk/client-sns';

export type PublishAttributes = Record<string, string>;

export type TopicPublisher = (body: string, attributes?: PublishAttributes) => Promise<void>;

/**
 * Publishes to one SNS topic. Attributes (eventType, source) let subscribers filter without parsing the body.
 * Used only by outbox relays in secondary adapters; services never call SNS directly.
 */
export const createSnsPublisher = ({ client, topicArn }: { client: SNSClient; topicArn: string }): TopicPublisher => {
  return async (body, attributes = {}) => {
    const messageAttributes: Record<string, MessageAttributeValue> = Object.fromEntries(
      Object.entries(attributes).map(([name, value]) => [name, { DataType: 'String', StringValue: value }])
    );
    await client.send(new PublishCommand({ TopicArn: topicArn, Message: body, MessageAttributes: messageAttributes }));
  };
};
