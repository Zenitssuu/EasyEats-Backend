import type { PaymentProvider } from '../../domains/payment.domain';
import type { NormalizedWebhook } from '../../domains/webhook.domain';

export type PaymentGatewayPort = {
  readonly provider: PaymentProvider;

  createCheckoutSession(input: {
    paymentId: string;
    orderId: string;
    amountPaise: number;
    currency: 'INR';
    idempotencyKey: string;
    successUrl: string;
    cancelUrl: string;
  }): Promise<{ providerSessionId: string; checkoutUrl: string }>;

  verifyWebhook(rawBody: string, headers: Record<string, string>): NormalizedWebhook;

  refund(input: {
    paymentId: string;
    providerPaymentRef: string;
    amountPaise: number;
    idempotencyKey: string;
  }): Promise<{ providerRefundId: string; status: 'SUCCEEDED' | 'PENDING' }>;
};
