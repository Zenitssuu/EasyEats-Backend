import type { Order } from '../../domains/order.domain';
import type { OrderActor, OrderStatus } from '../../domains/order-status.domain';

export type OrderHistoryRow = {
  id: string;
  orderId: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  actor: OrderActor;
  reason: string | null;
  createdAt: Date;
};

export type OrderCursor = {
  placedAt: Date;
  id: string;
};

export type OrdersRepositoryPort = {
  findById(id: string): Promise<Order | null>;
  findByIdempotencyKey(customerId: string, key: string): Promise<Order | null>;
  insert(order: Order, history: OrderHistoryRow): Promise<Order>;
  update(order: Order, expectedVersion: number): Promise<Order>;
  listByCustomer(
    customerId: string,
    input: { cursor?: OrderCursor; limit: number }
  ): Promise<{ items: Order[]; nextCursor: OrderCursor | null }>;
  listByOwnerAndRestaurant(
    ownerId: string,
    restaurantId: string,
    input: { status?: OrderStatus; cursor?: OrderCursor; limit: number }
  ): Promise<{ items: Order[]; nextCursor: OrderCursor | null }>;
  findStaleAwaitingPayment(before: Date, limit: number): Promise<Order[]>;
  appendHistory(row: OrderHistoryRow): Promise<void>;
};
