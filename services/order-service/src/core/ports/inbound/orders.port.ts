import type { DeliveryAddress } from '../../domains/address.domain';
import type { Order } from '../../domains/order.domain';
import type { OrderStatus } from '../../domains/order-status.domain';

export type PlaceOrderInput = {
  restaurantId: string;
  lines: Array<{
    menuItemId: string;
    quantity: number;
    variantOptionIds: string[];
  }>;
  deliveryAddress: DeliveryAddress;
};

export type OwnerStatusUpdate = 'ACCEPTED' | 'REJECTED' | 'PREPARING' | 'OUT_FOR_DELIVERY' | 'DELIVERED';

export type OrdersServicePort = {
  placeOrder(input: {
    customer: { subject: string; email: string; name: string };
    idempotencyKey: string;
    input: PlaceOrderInput;
  }): Promise<{ order: Order; replayed: boolean }>;

  getMyOrder(subject: string, orderId: string): Promise<Order>;

  listMyOrders(
    subject: string,
    input: { cursor?: string; limit?: number }
  ): Promise<{ items: Order[]; nextCursor: string | null }>;

  cancelMyOrder(subject: string, orderId: string, reason: string): Promise<Order>;

  listRestaurantOrders(
    ownerSubject: string,
    restaurantId: string,
    input: { status?: OrderStatus; cursor?: string; limit?: number }
  ): Promise<{ items: Order[]; nextCursor: string | null }>;

  updateOrderStatusAsOwner(ownerSubject: string, orderId: string, next: OwnerStatusUpdate): Promise<Order>;
};
