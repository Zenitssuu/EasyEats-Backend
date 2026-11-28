import type { DeliveryAddress } from './address.domain';
import { ValidationError } from './errors';
import { transitionOrderStatus, type OrderActor, type OrderStatus } from './order-status.domain';

export type OrderItem = {
  menuItemId: string;
  name: string;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
  variantOptionIds: string[];
};

export type RestaurantSnapshot = {
  name: string;
  phone: string;
};

export type Order = {
  id: string;
  customerId: string;
  customerEmail: string;
  customerName: string;
  restaurantId: string;
  ownerId: string;
  idempotencyKey: string;
  requestHash: string;
  status: OrderStatus;
  currency: 'INR';
  subtotalPaise: number;
  deliveryFeePaise: number;
  taxPaise: number;
  totalPaise: number;
  deliveryAddress: DeliveryAddress;
  restaurantSnapshot: RestaurantSnapshot;
  items: OrderItem[];
  paymentId: string | null;
  cancellationReason: string | null;
  placedAt: Date;
  updatedAt: Date;
  version: number;
};

export type QuoteForOrder = {
  restaurantId: string;
  ownerId: string;
  restaurantName: string;
  restaurantPhone: string;
  lines: OrderItem[];
  subtotalPaise: number;
  deliveryFeePaise: number;
  taxPaise: number;
  totalPaise: number;
};

export const OrderEvents = {
  placed: 'order.placed.v1',
  confirmed: 'order.confirmed.v1',
  statusChanged: 'order.status_changed.v1',
  refundRequested: 'order.refund_requested.v1',
} as const;

export const newOrder = ({
  id,
  customerId,
  customerEmail,
  customerName,
  idempotencyKey,
  requestHash,
  quote,
  deliveryAddress,
  now,
}: {
  id: string;
  customerId: string;
  customerEmail: string;
  customerName: string;
  idempotencyKey: string;
  requestHash: string;
  quote: QuoteForOrder;
  deliveryAddress: DeliveryAddress;
  now: Date;
}): Order => {
  const expected = quote.subtotalPaise + quote.deliveryFeePaise + quote.taxPaise;
  if (quote.totalPaise !== expected) {
    throw new ValidationError('quote totalPaise must equal subtotal + deliveryFee + tax');
  }

  return {
    id,
    customerId,
    customerEmail,
    customerName,
    restaurantId: quote.restaurantId,
    ownerId: quote.ownerId,
    idempotencyKey,
    requestHash,
    status: 'AWAITING_PAYMENT',
    currency: 'INR',
    subtotalPaise: quote.subtotalPaise,
    deliveryFeePaise: quote.deliveryFeePaise,
    taxPaise: quote.taxPaise,
    totalPaise: quote.totalPaise,
    deliveryAddress,
    restaurantSnapshot: { name: quote.restaurantName, phone: quote.restaurantPhone },
    items: quote.lines.map((line) => ({ ...line, variantOptionIds: [...line.variantOptionIds] })),
    paymentId: null,
    cancellationReason: null,
    placedAt: now,
    updatedAt: now,
    version: 1,
  };
};

export const transitionOrder = (
  order: Order,
  input: { next: OrderStatus; actor: OrderActor; reason?: string },
  now: Date
): Order => {
  const next = transitionOrderStatus({ current: order.status, next: input.next, actor: input.actor });
  return {
    ...order,
    status: next,
    cancellationReason: input.reason !== undefined ? input.reason : order.cancellationReason,
    updatedAt: now,
    version: order.version + 1,
  };
};

export const attachPayment = (order: Order, paymentId: string, now: Date): Order => ({
  ...order,
  paymentId,
  updatedAt: now,
  version: order.version + 1,
});
