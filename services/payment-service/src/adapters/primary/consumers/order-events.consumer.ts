import type { SQSClient } from '@aws-sdk/client-sqs';
import { EventEnvelope, isEventType, parseEvent } from '@easyeats/contracts/events';
import { runSqsConsumer, type InboundMessage } from '@easyeats/kit/messaging';
import type { OrderEventsPort } from '../../../core/ports/inbound/order-events.port';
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

export const startOrderEventsConsumer = ({
  client,
  queueUrl,
  orderEvents,
  logger,
  signal,
}: {
  client: SQSClient;
  queueUrl: string;
  orderEvents: OrderEventsPort;
  logger: LoggerPort;
  signal: AbortSignal;
}): Promise<void> => {
  const log = logger.child({ consumer: 'payment-order-events' });

  const handler = async (message: InboundMessage): Promise<void> => {
    let raw: unknown;
    try {
      raw = JSON.parse(message.body);
    } catch (err) {
      log.error('malformed order event JSON; acknowledging', {
        messageId: message.messageId,
        error: err,
      });
      return;
    }

    const envelopeResult = EventEnvelope.safeParse(raw);
    if (!envelopeResult.success) {
      log.error('malformed order event envelope; acknowledging', {
        messageId: message.messageId,
        error: envelopeResult.error,
      });
      return;
    }

    const envelope = envelopeResult.data;
    const { type } = envelope;
    if (!isEventType(type)) {
      log.info('ignoring unknown event type', { messageId: message.messageId, type });
      return;
    }

    try {
      switch (type) {
        case 'order.placed.v1': {
          const event = parseEvent(type, raw);
          await orderEvents.handleOrderPlaced({
            orderId: event.data.orderId,
            customerId: event.data.customerId,
            totalPaise: event.data.totalPaise,
            messageId: envelope.id,
          });
          return;
        }
        case 'order.refund_requested.v1': {
          const event = parseEvent(type, raw);
          await orderEvents.handleRefundRequested({
            orderId: event.data.orderId,
            paymentId: event.data.paymentId,
            amountPaise: event.data.amountPaise,
            reason: event.data.reason,
            messageId: envelope.id,
          });
          return;
        }
        default:
          log.info('ignoring non-order event', { messageId: message.messageId, type });
      }
    } catch (err) {
      log.error('order event handler failed', { messageId: message.messageId, type, error: err });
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
