import { NotFoundError, ValidationError } from '../domains/errors';
import { attachCheckout, type Payment } from '../domains/payment.domain';
import type { CheckoutResult, PaymentsServicePort } from '../ports/inbound/payments.port';
import type { ClockPort } from '../ports/outbound/clock.port';
import type { IdPort } from '../ports/outbound/id.port';
import type { LoggerPort } from '../ports/outbound/logger.port';
import type { PaymentGatewayRegistryPort } from '../ports/outbound/payment-gateway-registry.port';
import type { PaymentsRepositoryPort } from '../ports/outbound/payments.repository.port';
import type { TransactionPort } from '../ports/outbound/transaction.port';
import { withSpan } from './with-span';

const requireOwnedPayment = (payment: Payment | null, customerSubject: string): Payment => {
  if (!payment || payment.customerId !== customerSubject) {
    throw new NotFoundError('payment');
  }
  return payment;
};

export const paymentsService = ({
  logger,
  payments,
  gateways,
  clock,
  ids: _ids,
  tx,
  config,
}: {
  logger: LoggerPort;
  payments: PaymentsRepositoryPort;
  gateways: PaymentGatewayRegistryPort;
  clock: ClockPort;
  ids: IdPort;
  tx: TransactionPort;
  config: { successUrl: string; cancelUrl: string };
}): PaymentsServicePort => {
  const log = logger.child({ service: 'payments' });

  return {
    createCheckout: (customerSubject, orderId) =>
      withSpan('payments.createCheckout', { 'order.id': orderId }, async (): Promise<CheckoutResult> => {
        const existing = requireOwnedPayment(await payments.findByOrderId(orderId), customerSubject);

        if (existing.status === 'SUCCEEDED' || existing.status === 'REFUNDED') {
          throw new ValidationError('already paid');
        }

        if (existing.checkoutUrl) {
          return {
            paymentId: existing.id,
            checkoutUrl: existing.checkoutUrl,
            status: existing.status,
          };
        }

        if (existing.status !== 'INITIATED') {
          throw new ValidationError(`cannot create checkout for status ${existing.status}`);
        }

        const gateway = gateways.get(existing.provider);
        const session = await gateway.createCheckoutSession({
          paymentId: existing.id,
          orderId: existing.orderId,
          amountPaise: existing.amountPaise,
          currency: existing.currency,
          idempotencyKey: existing.id,
          successUrl: config.successUrl,
          cancelUrl: config.cancelUrl,
        });

        const updated = await tx.run(async () => {
          const current = requireOwnedPayment(await payments.findByOrderId(orderId), customerSubject);
          if (current.checkoutUrl) return current;
          const attached = attachCheckout(
            current,
            { providerSessionId: session.providerSessionId, checkoutUrl: session.checkoutUrl },
            clock.now()
          );
          return payments.update(attached, current.version);
        });

        log.info('checkout session created', {
          paymentId: updated.id,
          orderId: updated.orderId,
          provider: updated.provider,
        });

        if (!updated.checkoutUrl) {
          throw new ValidationError('checkout url missing after session create');
        }

        return {
          paymentId: updated.id,
          checkoutUrl: updated.checkoutUrl,
          status: updated.status,
        };
      }),

    getPaymentForOrder: (customerSubject, orderId) =>
      withSpan('payments.getPaymentForOrder', { 'order.id': orderId }, async () =>
        requireOwnedPayment(await payments.findByOrderId(orderId), customerSubject)
      ),
  };
};
