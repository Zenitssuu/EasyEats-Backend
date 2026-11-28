import type { SQSClient } from '@aws-sdk/client-sqs';
import { runSqsConsumer, type InboundMessage } from '@easyeats/kit/messaging';
import type { NotificationsServicePort } from '../../../core/ports/inbound/notifications.port';
import type { LoggerPort } from '../../../core/ports/outbound/logger.port';

const asKitLogger = (logger: LoggerPort) => {
  const wrap = (inner: LoggerPort) => ({
    debug: (_message: string, _fields?: Record<string, unknown>) => undefined,
    info: (message: string, fields?: Record<string, unknown>) => inner.info(message, fields),
    warn: (message: string, fields?: Record<string, unknown>) => inner.warn(message, fields),
    error: (message: string, fields?: Record<string, unknown>) => inner.error(message, fields),
    child: (fields: Record<string, unknown>) => wrap(inner.child(fields)),
  });
  return wrap(logger);
};

export const startNotificationsConsumer = ({
  client,
  queueUrl,
  notifications,
  logger,
  signal,
}: {
  client: SQSClient;
  queueUrl: string;
  notifications: NotificationsServicePort;
  logger: LoggerPort;
  signal: AbortSignal;
}): Promise<void> => {
  const log = logger.child({ consumer: 'notification-events' });

  const handler = async (message: InboundMessage): Promise<void> => {
    try {
      await notifications.handleMessage({
        messageId: message.messageId,
        body: message.body,
        eventType: message.eventType,
      });
    } catch (err) {
      // Transient failures must throw so SQS retries (kit leaves the message on the queue).
      log.error('notification handler failed', { messageId: message.messageId, error: err });
      throw err;
    }
  };

  return runSqsConsumer({
    client,
    queueUrl,
    handler,
    logger: asKitLogger(log),
    signal,
  });
};
