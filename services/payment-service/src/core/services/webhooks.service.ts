import { markFailed, markSucceeded, PaymentEvents } from '../domains/payment.domain';
import type { WebhookPort, WebhookResult } from '../ports/inbound/webhooks.port';
import type { ClockPort } from '../ports/outbound/clock.port';
import type { IdPort } from '../ports/outbound/id.port';
import type { LoggerPort } from '../ports/outbound/logger.port';
import type { OutboxRepositoryPort } from '../ports/outbound/outbox.repository.port';
import type { PaymentGatewayRegistryPort } from '../ports/outbound/payment-gateway-registry.port';
import type { PaymentsRepositoryPort } from '../ports/outbound/payments.repository.port';
import type { TransactionPort } from '../ports/outbound/transaction.port';
import type { WebhookInboxRepositoryPort } from '../ports/outbound/webhook-inbox.repository.port';
import { withSpan } from './with-span';

export const webhooksService = ({
  logger,
  payments,
  webhookInbox,
  gateways,
  tx,
  outbox,
  clock,
  ids,
}: {
  logger: LoggerPort;
  payments: PaymentsRepositoryPort;
  webhookInbox: WebhookInboxRepositoryPort;
  gateways: PaymentGatewayRegistryPort;
  tx: TransactionPort;
  outbox: OutboxRepositoryPort;
  clock: ClockPort;
  ids: IdPort;
}): WebhookPort => {
  const log = logger.child({ service: 'webhooks' });

  return {
    handle: (provider, rawBody, headers) =>
      withSpan('webhooks.handle', { 'payment.provider': provider }, async (): Promise<WebhookResult> => {
        const gateway = gateways.get(provider);
        const normalized = gateway.verifyWebhook(rawBody, headers);

        return tx.run(async () => {
          const now = clock.now();
          const fresh = await webhookInbox.recordIfNew(
            provider,
            normalized.providerEventId,
            normalized.kind,
            rawBody,
            now
          );
          if (!fresh) return { status: 'duplicate' };

          if (normalized.kind === 'IGNORED') {
            return { status: 'ignored' };
          }

          if (!normalized.paymentId) {
            log.warn('webhook missing paymentId; ignored', {
              provider,
              providerEventId: normalized.providerEventId,
              kind: normalized.kind,
            });
            return { status: 'ignored' };
          }

          const payment = await payments.findById(normalized.paymentId);
          if (!payment) {
            log.warn('webhook for unknown payment; ignored', {
              provider,
              paymentId: normalized.paymentId,
              providerEventId: normalized.providerEventId,
            });
            return { status: 'ignored' };
          }

          if (normalized.kind === 'PAYMENT_SUCCEEDED') {
            const amountPaise = normalized.amountPaise ?? payment.amountPaise;
            const providerPaymentRef = normalized.providerPaymentRef ?? '';
            const updated = markSucceeded(payment, { providerPaymentRef, amountPaise }, now);

            if (updated === payment) {
              return { status: 'processed' };
            }

            await payments.update(updated, payment.version);

            if (updated.status === 'SUCCEEDED' && updated.providerPaymentRef) {
              await outbox.append({
                id: ids.newId(),
                aggregateType: 'payment',
                aggregateId: updated.id,
                eventType: PaymentEvents.succeeded,
                payload: {
                  paymentId: updated.id,
                  orderId: updated.orderId,
                  amountPaise: updated.amountPaise,
                  providerReference: updated.providerPaymentRef,
                },
                occurredAt: now,
              });
              log.info('payment succeeded via webhook', {
                paymentId: updated.id,
                orderId: updated.orderId,
              });
            } else if (updated.status === 'FAILED') {
              await outbox.append({
                id: ids.newId(),
                aggregateType: 'payment',
                aggregateId: updated.id,
                eventType: PaymentEvents.failed,
                payload: {
                  paymentId: updated.id,
                  orderId: updated.orderId,
                  reason: updated.failureReason ?? 'amount mismatch',
                },
                occurredAt: now,
              });
              log.warn('payment failed via webhook amount mismatch', {
                paymentId: updated.id,
                orderId: updated.orderId,
              });
            }

            return { status: 'processed' };
          }

          const updated = markFailed(payment, normalized.reason ?? 'payment failed', now);
          if (updated === payment) {
            return { status: 'processed' };
          }

          await payments.update(updated, payment.version);
          await outbox.append({
            id: ids.newId(),
            aggregateType: 'payment',
            aggregateId: updated.id,
            eventType: PaymentEvents.failed,
            payload: {
              paymentId: updated.id,
              orderId: updated.orderId,
              reason: updated.failureReason ?? 'payment failed',
            },
            occurredAt: now,
          });
          log.info('payment failed via webhook', {
            paymentId: updated.id,
            orderId: updated.orderId,
            reason: updated.failureReason,
          });
          return { status: 'processed' };
        });
      }),
  };
};
