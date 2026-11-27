export type NormalizedWebhook = {
  providerEventId: string;
  kind: 'PAYMENT_SUCCEEDED' | 'PAYMENT_FAILED' | 'IGNORED';
  paymentId: string | null;
  providerPaymentRef: string | null;
  amountPaise: number | null;
  reason: string | null;
};
