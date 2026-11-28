import type { SQSClient } from '@aws-sdk/client-sqs';
import { EventEnvelope, isEventType, parseEvent } from '@easyeats/contracts/events';
import { runSqsConsumer, type InboundMessage } from '@easyeats/kit/messaging';
import type { OrderPaymentEventsPort } from '../../../core/ports/inbound/order-payment-events.port';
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

export const startOrderPaymentEventsConsumer = ({
  client,
  queueUrl,
  payments,
  logger,
  signal,
}: {
  client: SQSClient;
  queueUrl: string;
  payments: OrderPaymentEventsPort;
  logger: LoggerPort;
  signal: AbortSignal;
}): Promise<void> => {
  const log = logger.child({ consumer: 'order-payment-events' });

  const handler = async (message: InboundMessage): Promise<void> => {
    let raw: unknown;
    try {
      raw = JSON.parse(message.body);
    } catch (err) {
      log.error('malformed payment event JSON; dead-letter note', {
        messageId: message.messageId,
        error: err,
        deadLetter: true,
      });
      return;
    }

    const envelopeResult = EventEnvelope.safeParse(raw);
    if (!envelopeResult.success) {
      log.error('malformed payment event envelope; dead-letter note', {
        messageId: message.messageId,
        error: envelopeResult.error,
        deadLetter: true,
      });
      return;
    }

    const { type } = envelopeResult.data;
    if (!isEventType(type)) {
      log.info('ignoring unknown event type', { messageId: message.messageId, type });
      return;
    }

    try {
      switch (type) {
        case 'payment.succeeded.v1': {
          const event = parseEvent(type, raw);
          await payments.handlePaymentSucceeded({
            paymentId: event.data.paymentId,
            orderId: event.data.orderId,
            amountPaise: event.data.amountPaise,
            messageId: message.messageId,
          });
          return;
        }
        case 'payment.failed.v1': {
          const event = parseEvent(type, raw);
          await payments.handlePaymentFailed({
            paymentId: event.data.paymentId,
            orderId: event.data.orderId,
            reason: event.data.reason,
            messageId: message.messageId,
          });
          return;
        }
        case 'payment.refunded.v1': {
          const event = parseEvent(type, raw);
          await payments.handlePaymentRefunded({
            paymentId: event.data.paymentId,
            orderId: event.data.orderId,
            refundId: event.data.refundId,
            amountPaise: event.data.amountPaise,
            messageId: message.messageId,
          });
          return;
        }
        default:
          log.info('ignoring non-payment event', { messageId: message.messageId, type });
      }
    } catch (err) {
      // Transient failures (e.g. DB down) must throw so SQS retries.
      log.error('payment event handler failed', { messageId: message.messageId, type, error: err });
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
