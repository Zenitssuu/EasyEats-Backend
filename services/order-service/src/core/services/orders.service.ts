import { parseDeliveryAddress } from '../domains/address.domain';
import { CheckoutNotAllowedError, ConflictError, IdempotencyKeyReusedError, NotFoundError } from '../domains/errors';
import { OrderEvents, newOrder, transitionOrder, type Order } from '../domains/order.domain';
import type { OrderStatus } from '../domains/order-status.domain';
import type { OrdersServicePort, OwnerStatusUpdate } from '../ports/inbound/orders.port';
import type { CatalogGatewayPort } from '../ports/outbound/catalog.gateway.port';
import type { ClockPort } from '../ports/outbound/clock.port';
import type { HashPort } from '../ports/outbound/hash.port';
import type { IdPort } from '../ports/outbound/id.port';
import type { LoggerPort } from '../ports/outbound/logger.port';
import type { OrderHistoryRow, OrdersRepositoryPort } from '../ports/outbound/orders.repository.port';
import type { OutboxRepositoryPort } from '../ports/outbound/outbox.repository.port';
import type { TransactionPort } from '../ports/outbound/transaction.port';
import { clampLimit, decodeCursor, encodeCursor } from './cursor';
import { withSpan } from './with-span';

const historyRow = ({
  id,
  orderId,
  fromStatus,
  toStatus,
  actor,
  reason,
  createdAt,
}: {
  id: string;
  orderId: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  actor: 'CUSTOMER' | 'OWNER' | 'SYSTEM';
  reason?: string | null;
  createdAt: Date;
}): OrderHistoryRow => ({
  id,
  orderId,
  fromStatus,
  toStatus,
  actor,
  reason: reason ?? null,
  createdAt,
});

const statusChangedPayload = (
  order: Order,
  status: 'ACCEPTED' | 'PREPARING' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'REJECTED' | 'CANCELLED'
) => ({
  orderId: order.id,
  customerId: order.customerId,
  customerEmail: order.customerEmail,
  customerName: order.customerName,
  restaurantId: order.restaurantId,
  status,
});

export const ordersService = ({
  logger,
  orders,
  catalog,
  tx,
  outbox,
  clock,
  ids,
  hash,
}: {
  logger: LoggerPort;
  orders: OrdersRepositoryPort;
  catalog: CatalogGatewayPort;
  tx: TransactionPort;
  outbox: OutboxRepositoryPort;
  clock: ClockPort;
  ids: IdPort;
  hash: HashPort;
}): OrdersServicePort => {
  const log = logger.child({ service: 'orders' });

  const requireOwnedByCustomer = async (subject: string, orderId: string): Promise<Order> => {
    const order = await orders.findById(orderId);
    if (!order || order.customerId !== subject) throw new NotFoundError('order');
    return order;
  };

  const requireOwnedByOwner = async (ownerSubject: string, orderId: string): Promise<Order> => {
    const order = await orders.findById(orderId);
    if (!order || order.ownerId !== ownerSubject) throw new NotFoundError('order');
    return order;
  };

  return {
    placeOrder: ({ customer, idempotencyKey, input }) =>
      withSpan('orders.placeOrder', { 'order.restaurantId': input.restaurantId }, async () => {
        const deliveryAddress = parseDeliveryAddress(input.deliveryAddress);
        const requestHash = hash.hash(input);

        const existing = await orders.findByIdempotencyKey(customer.subject, idempotencyKey);
        if (existing) {
          if (existing.requestHash !== requestHash) throw new IdempotencyKeyReusedError();
          return { order: existing, replayed: true };
        }

        const quote = await catalog.quoteCart({
          restaurantId: input.restaurantId,
          lines: input.lines,
          deliveryLatitude: deliveryAddress.latitude,
          deliveryLongitude: deliveryAddress.longitude,
        });

        try {
          return await tx.run(async () => {
            const raced = await orders.findByIdempotencyKey(customer.subject, idempotencyKey);
            if (raced) {
              if (raced.requestHash !== requestHash) throw new IdempotencyKeyReusedError();
              return { order: raced, replayed: true };
            }

            const now = clock.now();
            const order = newOrder({
              id: ids.newId(),
              customerId: customer.subject,
              customerEmail: customer.email,
              customerName: customer.name,
              idempotencyKey,
              requestHash,
              quote: {
                restaurantId: quote.restaurantId,
                ownerId: quote.ownerId,
                restaurantName: quote.restaurantName,
                restaurantPhone: quote.restaurantPhone,
                lines: quote.lines,
                subtotalPaise: quote.subtotalPaise,
                deliveryFeePaise: quote.deliveryFeePaise,
                taxPaise: quote.taxPaise,
                totalPaise: quote.totalPaise,
              },
              deliveryAddress,
              now,
            });

            const inserted = await orders.insert(
              order,
              historyRow({
                id: ids.newId(),
                orderId: order.id,
                fromStatus: null,
                toStatus: 'AWAITING_PAYMENT',
                actor: 'CUSTOMER',
                createdAt: now,
              })
            );

            await outbox.append({
              id: ids.newId(),
              aggregateType: 'order',
              aggregateId: inserted.id,
              eventType: OrderEvents.placed,
              payload: {
                orderId: inserted.id,
                customerId: inserted.customerId,
                customerEmail: inserted.customerEmail,
                customerName: inserted.customerName,
                restaurantId: inserted.restaurantId,
                currency: 'INR',
                totalPaise: inserted.totalPaise,
              },
              occurredAt: now,
            });

            log.info('order placed', { orderId: inserted.id, restaurantId: inserted.restaurantId });
            return { order: inserted, replayed: false };
          });
        } catch (err) {
          if (!(err instanceof ConflictError)) throw err;
          const replay = await orders.findByIdempotencyKey(customer.subject, idempotencyKey);
          if (!replay) throw err;
          if (replay.requestHash !== requestHash) throw new IdempotencyKeyReusedError();
          return { order: replay, replayed: true };
        }
      }),

    getMyOrder: (subject, orderId) =>
      withSpan('orders.getMyOrder', { 'order.id': orderId }, async () => requireOwnedByCustomer(subject, orderId)),

    listMyOrders: (subject, input) =>
      withSpan('orders.listMyOrders', { 'order.customerId': subject }, async () => {
        const limit = clampLimit(input.limit);
        const cursor = input.cursor !== undefined ? decodeCursor(input.cursor) : undefined;
        const page = await orders.listByCustomer(subject, {
          limit,
          ...(cursor !== undefined ? { cursor } : {}),
        });
        return {
          items: page.items,
          nextCursor: page.nextCursor ? encodeCursor(page.nextCursor) : null,
        };
      }),

    cancelMyOrder: (subject, orderId, reason) =>
      withSpan('orders.cancelMyOrder', { 'order.id': orderId }, async () =>
        tx.run(async () => {
          const order = await requireOwnedByCustomer(subject, orderId);
          if (order.status !== 'CONFIRMED' || order.paymentId === null) {
            throw new CheckoutNotAllowedError('order is not cancellable');
          }

          const now = clock.now();
          const cancelled = transitionOrder(order, { next: 'CANCELLED', actor: 'CUSTOMER', reason }, now);
          const pending = transitionOrder(cancelled, { next: 'CANCELLED_REFUND_PENDING', actor: 'SYSTEM' }, now);

          // Two logical hops but one optimistic write: version bumped twice above.
          // Persist the final state; history records both transitions.
          const expectedVersion = order.version;
          const updated = await orders.update(pending, expectedVersion);
          await orders.appendHistory(
            historyRow({
              id: ids.newId(),
              orderId: order.id,
              fromStatus: order.status,
              toStatus: 'CANCELLED',
              actor: 'CUSTOMER',
              reason,
              createdAt: now,
            })
          );
          await orders.appendHistory(
            historyRow({
              id: ids.newId(),
              orderId: order.id,
              fromStatus: 'CANCELLED',
              toStatus: 'CANCELLED_REFUND_PENDING',
              actor: 'SYSTEM',
              createdAt: now,
            })
          );

          await outbox.append({
            id: ids.newId(),
            aggregateType: 'order',
            aggregateId: updated.id,
            eventType: OrderEvents.statusChanged,
            payload: statusChangedPayload(updated, 'CANCELLED'),
            occurredAt: now,
          });
          await outbox.append({
            id: ids.newId(),
            aggregateType: 'order',
            aggregateId: updated.id,
            eventType: OrderEvents.refundRequested,
            payload: {
              orderId: updated.id,
              paymentId: updated.paymentId,
              amountPaise: updated.totalPaise,
              reason,
            },
            occurredAt: now,
          });

          log.info('order cancelled by customer', { orderId: updated.id });
          return updated;
        })
      ),

    listRestaurantOrders: (ownerSubject, restaurantId, input) =>
      withSpan('orders.listRestaurantOrders', { 'order.restaurantId': restaurantId }, async () => {
        const limit = clampLimit(input.limit);
        const cursor = input.cursor !== undefined ? decodeCursor(input.cursor) : undefined;
        const page = await orders.listByOwnerAndRestaurant(ownerSubject, restaurantId, {
          limit,
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(cursor !== undefined ? { cursor } : {}),
        });
        return {
          items: page.items,
          nextCursor: page.nextCursor ? encodeCursor(page.nextCursor) : null,
        };
      }),

    updateOrderStatusAsOwner: (ownerSubject, orderId, next: OwnerStatusUpdate) =>
      withSpan('orders.updateOrderStatusAsOwner', { 'order.id': orderId, 'order.next': next }, async () =>
        tx.run(async () => {
          const order = await requireOwnedByOwner(ownerSubject, orderId);
          const now = clock.now();

          if (next === 'REJECTED') {
            if (order.paymentId === null) {
              throw new CheckoutNotAllowedError('order cannot be rejected without a payment');
            }
            const rejected = transitionOrder(order, { next: 'REJECTED', actor: 'OWNER' }, now);
            const pending = transitionOrder(rejected, { next: 'CANCELLED_REFUND_PENDING', actor: 'SYSTEM' }, now);
            const updated = await orders.update(pending, order.version);
            await orders.appendHistory(
              historyRow({
                id: ids.newId(),
                orderId: order.id,
                fromStatus: order.status,
                toStatus: 'REJECTED',
                actor: 'OWNER',
                createdAt: now,
              })
            );
            await orders.appendHistory(
              historyRow({
                id: ids.newId(),
                orderId: order.id,
                fromStatus: 'REJECTED',
                toStatus: 'CANCELLED_REFUND_PENDING',
                actor: 'SYSTEM',
                createdAt: now,
              })
            );
            await outbox.append({
              id: ids.newId(),
              aggregateType: 'order',
              aggregateId: updated.id,
              eventType: OrderEvents.statusChanged,
              payload: statusChangedPayload(updated, 'REJECTED'),
              occurredAt: now,
            });
            await outbox.append({
              id: ids.newId(),
              aggregateType: 'order',
              aggregateId: updated.id,
              eventType: OrderEvents.refundRequested,
              payload: {
                orderId: updated.id,
                paymentId: updated.paymentId,
                amountPaise: updated.totalPaise,
                reason: 'rejected by restaurant',
              },
              occurredAt: now,
            });
            log.info('order rejected by owner', { orderId: updated.id });
            return updated;
          }

          const advanced = transitionOrder(order, { next, actor: 'OWNER' }, now);
          const updated = await orders.update(advanced, order.version);
          await orders.appendHistory(
            historyRow({
              id: ids.newId(),
              orderId: order.id,
              fromStatus: order.status,
              toStatus: next,
              actor: 'OWNER',
              createdAt: now,
            })
          );
          await outbox.append({
            id: ids.newId(),
            aggregateType: 'order',
            aggregateId: updated.id,
            eventType: OrderEvents.statusChanged,
            payload: statusChangedPayload(updated, next),
            occurredAt: now,
          });
          log.info('order status updated by owner', { orderId: updated.id, status: next });
          return updated;
        })
      ),
  };
};
