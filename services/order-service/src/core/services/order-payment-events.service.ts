import { NotFoundError } from '../domains/errors';
import { OrderEvents, attachPayment, transitionOrder, type Order } from '../domains/order.domain';
import type { OrderStatus } from '../domains/order-status.domain';
import type { OrderPaymentEventsPort } from '../ports/inbound/order-payment-events.port';
import type { ClockPort } from '../ports/outbound/clock.port';
import type { IdPort } from '../ports/outbound/id.port';
import type { InboxRepositoryPort } from '../ports/outbound/inbox.repository.port';
import type { LoggerPort } from '../ports/outbound/logger.port';
import type { OrdersRepositoryPort } from '../ports/outbound/orders.repository.port';
import type { OutboxRepositoryPort } from '../ports/outbound/outbox.repository.port';
import type { TransactionPort } from '../ports/outbound/transaction.port';
import { withSpan } from './with-span';

const CONSUMER = 'order-payment-events';

export const orderPaymentEventsService = ({
  logger,
  orders,
  tx,
  outbox,
  inbox,
  clock,
  ids,
}: {
  logger: LoggerPort;
  orders: OrdersRepositoryPort;
  tx: TransactionPort;
  outbox: OutboxRepositoryPort;
  inbox: InboxRepositoryPort;
  clock: ClockPort;
  ids: IdPort;
}): OrderPaymentEventsPort => {
  const log = logger.child({ service: 'order-payment-events' });

  const withInbox = async (messageId: string | undefined, fn: () => Promise<void>): Promise<void> => {
    await tx.run(async () => {
      if (messageId !== undefined) {
        const fresh = await inbox.markProcessed(CONSUMER, messageId, clock.now());
        if (!fresh) {
          log.info('duplicate payment event ignored', { messageId });
          return;
        }
      }
      await fn();
    });
  };

  const requireOrder = async (orderId: string): Promise<Order> => {
    const order = await orders.findById(orderId);
    if (!order) throw new NotFoundError('order');
    return order;
  };

  const appendHistory = async (
    orderId: string,
    fromStatus: OrderStatus | null,
    toStatus: OrderStatus,
    reason: string | null,
    at: Date
  ): Promise<void> => {
    await orders.appendHistory({
      id: ids.newId(),
      orderId,
      fromStatus,
      toStatus,
      actor: 'SYSTEM',
      reason,
      createdAt: at,
    });
  };

  return {
    handlePaymentSucceeded: ({ paymentId, orderId, amountPaise, messageId }) =>
      withSpan('orders.handlePaymentSucceeded', { 'order.id': orderId, 'payment.id': paymentId }, async () =>
        withInbox(messageId, async () => {
          const order = await requireOrder(orderId);

          if (order.status === 'CONFIRMED') {
            log.info('payment succeeded ignored; already confirmed', { orderId });
            return;
          }

          const now = clock.now();

          if (amountPaise !== order.totalPaise) {
            log.warn('payment amount mismatch', {
              orderId,
              expected: order.totalPaise,
              received: amountPaise,
            });
            if (order.status !== 'AWAITING_PAYMENT') return;
            const paid = attachPayment(order, paymentId, now);
            const failed = transitionOrder(
              paid,
              { next: 'PAYMENT_FAILED', actor: 'SYSTEM', reason: 'amount mismatch' },
              now
            );
            await orders.update(failed, order.version);
            await appendHistory(order.id, order.status, 'PAYMENT_FAILED', 'amount mismatch', now);
            return;
          }

          if (order.status !== 'AWAITING_PAYMENT') {
            log.warn('payment succeeded for non-awaiting order', { orderId, status: order.status });
            return;
          }

          const paid = attachPayment(order, paymentId, now);
          const confirmed = transitionOrder(paid, { next: 'CONFIRMED', actor: 'SYSTEM' }, now);
          const updated = await orders.update(confirmed, order.version);
          await appendHistory(order.id, order.status, 'CONFIRMED', null, now);

          await outbox.append({
            id: ids.newId(),
            aggregateType: 'order',
            aggregateId: updated.id,
            eventType: OrderEvents.confirmed,
            payload: {
              orderId: updated.id,
              customerId: updated.customerId,
              customerEmail: updated.customerEmail,
              customerName: updated.customerName,
              restaurantId: updated.restaurantId,
              totalPaise: updated.totalPaise,
            },
            occurredAt: now,
          });

          log.info('order confirmed after payment', { orderId: updated.id, paymentId });
        })
      ),

    handlePaymentFailed: ({ paymentId, orderId, reason, messageId }) =>
      withSpan('orders.handlePaymentFailed', { 'order.id': orderId, 'payment.id': paymentId }, async () =>
        withInbox(messageId, async () => {
          const order = await requireOrder(orderId);
          if (order.status !== 'AWAITING_PAYMENT') {
            log.info('payment failed ignored; order not awaiting payment', {
              orderId,
              status: order.status,
            });
            return;
          }

          const now = clock.now();
          const paid = attachPayment(order, paymentId, now);
          const failed = transitionOrder(paid, { next: 'PAYMENT_FAILED', actor: 'SYSTEM', reason }, now);
          await orders.update(failed, order.version);
          await appendHistory(order.id, order.status, 'PAYMENT_FAILED', reason, now);
          log.info('order payment failed', { orderId, paymentId, reason });
        })
      ),

    handlePaymentRefunded: ({ paymentId, orderId, refundId, amountPaise, messageId }) =>
      withSpan('orders.handlePaymentRefunded', { 'order.id': orderId, 'payment.id': paymentId }, async () =>
        withInbox(messageId, async () => {
          const order = await requireOrder(orderId);
          if (order.status === 'REFUNDED') {
            log.info('refund ignored; already refunded', { orderId, refundId });
            return;
          }
          if (order.status !== 'CANCELLED_REFUND_PENDING') {
            log.warn('refund for unexpected status', { orderId, status: order.status, amountPaise });
            return;
          }

          const now = clock.now();
          const refunded = transitionOrder(order, { next: 'REFUNDED', actor: 'SYSTEM' }, now);
          await orders.update(refunded, order.version);
          await appendHistory(order.id, order.status, 'REFUNDED', `refund ${refundId}`, now);
          log.info('order refunded', { orderId, paymentId, refundId });
        })
      ),
  };
};
