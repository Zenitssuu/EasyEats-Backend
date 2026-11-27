import type { Payment } from '../../domains/payment.domain';

export type RefundRecord = {
  id: string;
  paymentId: string;
  orderId: string;
  amountPaise: number;
  providerRefundId: string | null;
  reason: string | null;
  status: 'REQUESTED' | 'SUCCEEDED' | 'PENDING';
  createdAt: Date;
  updatedAt: Date;
};

export type PaymentsRepositoryPort = {
  findById(id: string): Promise<Payment | null>;
  findByOrderId(orderId: string): Promise<Payment | null>;
  insert(payment: Payment): Promise<Payment>;
  update(payment: Payment, expectedVersion: number): Promise<Payment>;
  insertRefund(refund: RefundRecord): Promise<void>;
};
