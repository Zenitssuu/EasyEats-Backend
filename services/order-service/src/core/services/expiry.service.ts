import { transitionOrder } from '../domains/order.domain';
import type { OrderExpiryServicePort } from '../ports/inbound/expiry.port';
import type { ClockPort } from '../ports/outbound/clock.port';
import type { IdPort } from '../ports/outbound/id.port';
import type { LoggerPort } from '../ports/outbound/logger.port';
import type { OrdersRepositoryPort } from '../ports/outbound/orders.repository.port';
import type { TransactionPort } from '../ports/outbound/transaction.port';
import { withSpan } from './with-span';

export const orderExpiryService = ({
  logger,
  orders,
  tx,
  clock,
  ids,
  ttlMinutes,
}: {
  logger: LoggerPort;
  orders: OrdersRepositoryPort;
  tx: TransactionPort;
  clock: ClockPort;
  ids: IdPort;
  ttlMinutes: number;
}): OrderExpiryServicePort => {
  const log = logger.child({ service: 'order-expiry' });

  return {
    expireStale: () =>
      withSpan('orders.expireStale', { 'expiry.ttlMinutes': ttlMinutes }, async () => {
        const before = new Date(clock.now().getTime() - ttlMinutes * 60_000);
        const stale = await orders.findStaleAwaitingPayment(before, 100);
        if (stale.length === 0) return 0;

        let count = 0;
        for (const order of stale) {
          await tx.run(async () => {
            const current = await orders.findById(order.id);
            if (!current || current.status !== 'AWAITING_PAYMENT') return;
            const now = clock.now();
            const expired = transitionOrder(
              current,
              { next: 'EXPIRED', actor: 'SYSTEM', reason: 'payment timeout' },
              now
            );
            await orders.update(expired, current.version);
            await orders.appendHistory({
              id: ids.newId(),
              orderId: current.id,
              fromStatus: current.status,
              toStatus: 'EXPIRED',
              actor: 'SYSTEM',
              reason: 'payment timeout',
              createdAt: now,
            });
            count += 1;
          });
        }

        if (count > 0) log.info('expired awaiting-payment orders', { count });
        return count;
      }),
  };
};
