import { DeleteMessageCommand, ReceiveMessageCommand, type SQSClient } from '@aws-sdk/client-sqs';
import type { Logger } from '../logging';
import { sleep } from '../runtime';

export type InboundMessage = {
  messageId: string;
  body: string;
  eventType?: string;
  receiveCount: number;
};

/**
 * A handler must be idempotent: SQS is at-least-once, so the same message can arrive twice.
 * Throwing leaves the message on the queue; after maxReceiveCount it moves to the DLQ.
 */
export type MessageHandler = (message: InboundMessage) => Promise<void>;

type SnsNotification = {
  Type: string;
  Message: string;
  MessageAttributes?: Record<string, { Value?: string }>;
};

const isSnsNotification = (value: unknown): value is SnsNotification =>
  typeof value === 'object' &&
  value !== null &&
  (value as { Type?: unknown }).Type === 'Notification' &&
  typeof (value as { Message?: unknown }).Message === 'string';

/** SNS wraps messages in a notification envelope unless raw delivery is enabled; this handles both. */
export const unwrapSnsBody = (raw: string): { body: string; eventType?: string } => {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isSnsNotification(parsed)) {
      return { body: parsed.Message, eventType: parsed.MessageAttributes?.eventType?.Value };
    }
  } catch {
    // Not JSON: a plain SQS message.
  }
  return { body: raw };
};

export type SqsConsumerOptions = {
  client: SQSClient;
  queueUrl: string;
  handler: MessageHandler;
  logger: Logger;
  signal: AbortSignal;
  maxMessages?: number;
  waitSeconds?: number;
  visibilityTimeoutSeconds?: number;
};

/** Long-polling loop. Deletes a message only after its handler succeeds. Stops when the signal aborts. */
export const runSqsConsumer = async (options: SqsConsumerOptions): Promise<void> => {
  const { client, queueUrl, handler, signal } = options;
  const log = options.logger.child({ queue: queueUrl });

  const processOne = async (message: {
    MessageId?: string;
    Body?: string;
    ReceiptHandle?: string;
    Attributes?: Record<string, string>;
  }): Promise<void> => {
    if (!message.Body || !message.ReceiptHandle) return;
    const messageId = message.MessageId ?? 'unknown';
    const { body, eventType } = unwrapSnsBody(message.Body);

    try {
      await handler({
        messageId,
        body,
        eventType,
        receiveCount: Number(message.Attributes?.ApproximateReceiveCount ?? 1),
      });
    } catch (err) {
      log.error('message handler failed; will retry or dead-letter', { messageId, eventType, error: err });
      return;
    }

    try {
      await client.send(new DeleteMessageCommand({ QueueUrl: queueUrl, ReceiptHandle: message.ReceiptHandle }));
    } catch (err) {
      log.warn('delete failed; message will be redelivered', { messageId, error: err });
    }
  };

  log.info('consumer started');
  while (!signal.aborted) {
    try {
      const response = await client.send(
        new ReceiveMessageCommand({
          QueueUrl: queueUrl,
          MaxNumberOfMessages: options.maxMessages ?? 10,
          WaitTimeSeconds: options.waitSeconds ?? 10,
          VisibilityTimeout: options.visibilityTimeoutSeconds ?? 30,
          MessageSystemAttributeNames: ['ApproximateReceiveCount'],
        })
      );
      for (const message of response.Messages ?? []) {
        await processOne(message);
      }
    } catch (err) {
      log.error('receive failed; backing off', { error: err });
      await sleep(1000, signal);
    }
  }
  log.info('consumer stopped');
};
