import type { PaymentProvider } from '../../domains/payment.domain';

export type WebhookInboxRepositoryPort = {
  /** Returns false when the provider event was already recorded (duplicate). */
  recordIfNew(provider: PaymentProvider, eventId: string, kind: string, payload: string, at: Date): Promise<boolean>;
};
