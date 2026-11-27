import { NotFoundError, ValidationError } from '../domains/errors';
import {
  completeRefund,
  newPayment,
  PaymentEvents,
  startRefund,
  type PaymentProvider,
} from '../domains/payment.domain';
import type { OrderEventsPort } from '../ports/inbound/order-events.port';
import type { ClockPort } from '../ports/outbound/clock.port';
import type { IdPort } from '../ports/outbound/id.port';
import type { InboxRepositoryPort } from '../ports/outbound/inbox.repository.port';
import type { LoggerPort } from '../ports/outbound/logger.port';
import type { OutboxRepositoryPort } from '../ports/outbound/outbox.repository.port';
import type { PaymentGatewayRegistryPort } from '../ports/outbound/payment-gateway-registry.port';
import type { PaymentsRepositoryPort } from '../ports/outbound/payments.repository.port';
import type { TransactionPort } from '../ports/outbound/transaction.port';
import { withSpan } from './with-span';

const CONSUMER = 'payment-order-events';

type RefundPrep = {
  provider: PaymentProvider;
  providerPaymentRef: string;
};

export const orderEventsService = ({
  logger,
  payments,
  inbox,
  tx,
  outbox,
  gateways,
  clock,
  ids,
  defaultProvider,
}: {
  logger: LoggerPort;
  payments: PaymentsRepositoryPort;
  inbox?: InboxRepositoryPort;
  tx: TransactionPort;
  outbox: OutboxRepositoryPort;
  gateways: PaymentGatewayRegistryPort;
  clock: ClockPort;
  ids: IdPort;
  defaultProvider: PaymentProvider;
}): OrderEventsPort => {
  const log = logger.child({ service: 'order-events' });

  const withInbox = async (messageId: string | undefined, fn: () => Promise<void>): Promise<void> => {
    await tx.run(async () => {
      if (messageId !== undefined && inbox) {
        const fresh = await inbox.markProcessed(CONSUMER, messageId, clock.now());
        if (!fresh) {
          log.info('duplicate order event ignored', { messageId });
          return;
        }
      }
      await fn();
    });
  };

  return {
    handleOrderPlaced: ({ orderId, customerId, totalPaise, messageId }) =>
      withSpan('payments.handleOrderPlaced', { 'order.id': orderId }, async () =>
        withInbox(messageId, async () => {
          const existing = await payments.findByOrderId(orderId);
          if (existing) {
            log.info('order placed ignored; payment already exists', {
              orderId,
              paymentId: existing.id,
            });
            return;
          }

          const now = clock.now();
          const payment = newPayment({
            id: ids.newId(),
            orderId,
            customerId,
            amountPaise: totalPaise,
            provider: defaultProvider,
            now,
          });
          await payments.insert(payment);
          log.info('payment initiated for order', { orderId, paymentId: payment.id });
        })
      ),

    handleRefundRequested: ({ orderId, paymentId, amountPaise, reason, messageId }) =>
      withSpan('payments.handleRefundRequested', { 'order.id': orderId, 'payment.id': paymentId }, async () => {
        const prepared = await tx.run(async (): Promise<RefundPrep | null> => {
          if (messageId !== undefined && inbox) {
            const fresh = await inbox.markProcessed(CONSUMER, messageId, clock.now());
            if (!fresh) {
              const existing = await payments.findById(paymentId);
              if (
                existing &&
                existing.orderId === orderId &&
                existing.status === 'REFUND_INITIATED' &&
                existing.providerPaymentRef
              ) {
                log.info('retrying incomplete refund after duplicate delivery', {
                  paymentId,
                  orderId,
                  messageId,
                });
                return {
                  provider: existing.provider,
                  providerPaymentRef: existing.providerPaymentRef,
                };
              }
              log.info('duplicate refund event ignored', { messageId, paymentId });
              return null;
            }
          }

          const payment = await payments.findById(paymentId);
          if (!payment) throw new NotFoundError('payment');
          if (payment.orderId !== orderId) {
            throw new ValidationError('payment does not belong to order');
          }
          if (payment.status === 'REFUNDED') {
            log.info('refund ignored; already refunded', { paymentId, orderId });
            return null;
          }

          const now = clock.now();
          const started = startRefund(payment, now);
          if (started !== payment) {
            await payments.update(started, payment.version);
            await payments.insertRefund({
              id: ids.newId(),
              paymentId: started.id,
              orderId: started.orderId,
              amountPaise,
              providerRefundId: null,
              reason,
              status: 'REQUESTED',
              createdAt: now,
              updatedAt: now,
            });
          }

          if (!started.providerPaymentRef) {
            throw new ValidationError('payment has no provider reference for refund');
          }

          return {
            provider: started.provider,
            providerPaymentRef: started.providerPaymentRef,
          };
        });

        if (!prepared) return;

        const gateway = gateways.get(prepared.provider);
        const refundResult = await gateway.refund({
          paymentId,
          providerPaymentRef: prepared.providerPaymentRef,
          amountPaise,
          idempotencyKey: `${paymentId}:refund`,
        });

        if (refundResult.status === 'PENDING') {
          log.info('refund pending at provider', { paymentId, orderId });
          await tx.run(async () => {
            const now = clock.now();
            await payments.insertRefund({
              id: ids.newId(),
              paymentId,
              orderId,
              amountPaise,
              providerRefundId: refundResult.providerRefundId,
              reason,
              status: 'PENDING',
              createdAt: now,
              updatedAt: now,
            });
          });
          return;
        }

        await tx.run(async () => {
          const payment = await payments.findById(paymentId);
          if (!payment) throw new NotFoundError('payment');
          if (payment.status === 'REFUNDED') return;

          const now = clock.now();
          const refundId = ids.newId();
          const completed = completeRefund(payment, { providerRefundId: refundResult.providerRefundId }, now);
          if (completed !== payment) {
            await payments.update(completed, payment.version);
          }

          await payments.insertRefund({
            id: refundId,
            paymentId,
            orderId,
            amountPaise,
            providerRefundId: refundResult.providerRefundId,
            reason,
            status: 'SUCCEEDED',
            createdAt: now,
            updatedAt: now,
          });

          await outbox.append({
            id: ids.newId(),
            aggregateType: 'payment',
            aggregateId: paymentId,
            eventType: PaymentEvents.refunded,
            payload: {
              paymentId,
              orderId,
              refundId,
              amountPaise,
            },
            occurredAt: now,
          });

          log.info('payment refunded', { paymentId, orderId, refundId });
        });
      }),
  };
};
