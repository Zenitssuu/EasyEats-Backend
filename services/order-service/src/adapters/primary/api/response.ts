import type { Order } from '../../../core/domains/order.domain';

export type SuccessEnvelope<T> = { status: 'Success'; data: T };

export const ok = <T>(data: T): SuccessEnvelope<T> => ({ status: 'Success', data });

export const orderDto = (order: Order) => ({
  id: order.id,
  customerId: order.customerId,
  customerEmail: order.customerEmail,
  customerName: order.customerName,
  restaurantId: order.restaurantId,
  ownerId: order.ownerId,
  status: order.status,
  currency: order.currency,
  subtotalPaise: order.subtotalPaise,
  deliveryFeePaise: order.deliveryFeePaise,
  taxPaise: order.taxPaise,
  totalPaise: order.totalPaise,
  deliveryAddress: order.deliveryAddress,
  restaurantSnapshot: order.restaurantSnapshot,
  items: order.items,
  paymentId: order.paymentId,
  cancellationReason: order.cancellationReason,
  placedAt: order.placedAt.toISOString(),
  updatedAt: order.updatedAt.toISOString(),
  version: order.version,
});
