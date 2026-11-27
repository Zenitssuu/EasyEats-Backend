import type { PaymentProvider } from '../../domains/payment.domain';

export type WebhookResult = {
  status: 'processed' | 'duplicate' | 'ignored';
};

export type WebhookPort = {
  handle(provider: PaymentProvider, rawBody: string, headers: Record<string, string>): Promise<WebhookResult>;
};
