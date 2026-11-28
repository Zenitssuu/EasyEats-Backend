import type { OrderContact } from '../../domains/order-contact.domain';

export type OrderContactsRepositoryPort = {
  upsert(contact: OrderContact): Promise<void>;
  findByOrderId(orderId: string): Promise<OrderContact | null>;
};
