import type { Payment, PaymentStatus } from '../../domains/payment.domain';

export type CheckoutResult = {
  paymentId: string;
  checkoutUrl: string;
  status: PaymentStatus;
};

export type PaymentsServicePort = {
  createCheckout(customerSubject: string, orderId: string): Promise<CheckoutResult>;
  getPaymentForOrder(customerSubject: string, orderId: string): Promise<Payment>;
};
