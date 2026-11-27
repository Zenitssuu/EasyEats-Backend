import { InvalidOrderTransitionError } from './errors';

export type OrderStatus =
  | 'AWAITING_PAYMENT'
  | 'PAYMENT_FAILED'
  | 'EXPIRED'
  | 'CONFIRMED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'CANCELLED_REFUND_PENDING'
  | 'REFUNDED';

export type OrderActor = 'CUSTOMER' | 'OWNER' | 'SYSTEM';

export const TERMINAL_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'DELIVERED',
  'PAYMENT_FAILED',
  'EXPIRED',
  'REFUNDED',
]);

type TransitionKey = `${OrderStatus}->${OrderStatus}:${OrderActor}`;

const ALLOWED: ReadonlySet<TransitionKey> = new Set([
  'AWAITING_PAYMENT->CONFIRMED:SYSTEM',
  'AWAITING_PAYMENT->PAYMENT_FAILED:SYSTEM',
  'AWAITING_PAYMENT->EXPIRED:SYSTEM',
  'CONFIRMED->ACCEPTED:OWNER',
  'CONFIRMED->REJECTED:OWNER',
  'CONFIRMED->CANCELLED:CUSTOMER',
  'REJECTED->CANCELLED_REFUND_PENDING:SYSTEM',
  'CANCELLED->CANCELLED_REFUND_PENDING:SYSTEM',
  'ACCEPTED->PREPARING:OWNER',
  'PREPARING->OUT_FOR_DELIVERY:OWNER',
  'OUT_FOR_DELIVERY->DELIVERED:OWNER',
  'CANCELLED_REFUND_PENDING->REFUNDED:SYSTEM',
]);

export const transitionOrderStatus = ({
  current,
  next,
  actor,
}: {
  current: OrderStatus;
  next: OrderStatus;
  actor: OrderActor;
}): OrderStatus => {
  const key = `${current}->${next}:${actor}` as TransitionKey;
  if (!ALLOWED.has(key)) {
    throw new InvalidOrderTransitionError(`cannot transition ${current} -> ${next} as ${actor}`);
  }
  return next;
};
