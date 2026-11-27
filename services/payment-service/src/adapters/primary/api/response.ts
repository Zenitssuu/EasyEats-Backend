import type { Payment } from '../../../core/domains/payment.domain';

export type SuccessEnvelope<T> = { status: 'Success'; data: T };

export const ok = <T>(data: T): SuccessEnvelope<T> => ({ status: 'Success', data });

export const paymentDto = (payment: Payment) => ({
  id: payment.id,
  orderId: payment.orderId,
  customerId: payment.customerId,
  provider: payment.provider,
  status: payment.status,
  amountPaise: payment.amountPaise,
  currency: payment.currency,
  checkoutUrl: payment.checkoutUrl,
  failureReason: payment.failureReason,
  createdAt: payment.createdAt.toISOString(),
  updatedAt: payment.updatedAt.toISOString(),
  version: payment.version,
});
