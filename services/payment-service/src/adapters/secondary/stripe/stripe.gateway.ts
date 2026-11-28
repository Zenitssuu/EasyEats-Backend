import { createHash, createHmac } from 'node:crypto';
import Stripe from 'stripe';
import { DependencyUnavailableError, WebhookSignatureError } from '../../../core/domains/errors';
import type { NormalizedWebhook } from '../../../core/domains/webhook.domain';
import type { PaymentGatewayPort } from '../../../core/ports/outbound/payment-gateway.port';

/** Bun's Stripe default uses SubtleCrypto (async-only); this keeps webhook verify sync. */
class NodeHmacCryptoProvider extends Stripe.CryptoProvider {
  override computeHMACSignature(payload: string, secret: string): string {
    return createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
  }

  override computeHMACSignatureAsync(payload: string, secret: string): Promise<string> {
    return Promise.resolve(this.computeHMACSignature(payload, secret));
  }

  override computeSHA256(data: Uint8Array): Uint8Array {
    return new Uint8Array(createHash('sha256').update(data).digest());
  }

  override computeSHA256Async(data: Uint8Array): Promise<Uint8Array> {
    return Promise.resolve(this.computeSHA256(data));
  }
}

const isTransientStripeError = (err: unknown): boolean => {
  if (!(err instanceof Error)) return false;
  const e = err as Error & { statusCode?: number; type?: string };
  if (e.type === 'StripeConnectionError') return true;
  if (typeof e.statusCode === 'number' && e.statusCode >= 500) return true;
  return false;
};

const mapStripeError = (err: unknown): never => {
  if (isTransientStripeError(err)) {
    throw new DependencyUnavailableError(err instanceof Error ? err.message : 'stripe unavailable');
  }
  throw err;
};

export const stripeGateway = ({
  secretKey,
  webhookSecret,
}: {
  secretKey: string;
  webhookSecret: string;
}): PaymentGatewayPort => {
  const cryptoProvider = new NodeHmacCryptoProvider();
  const stripe = new Stripe(secretKey);

  return {
    provider: 'STRIPE',

    createCheckoutSession: async ({ paymentId, orderId, amountPaise, idempotencyKey, successUrl, cancelUrl }) => {
      try {
        const session = await stripe.checkout.sessions.create(
          {
            mode: 'payment',
            line_items: [
              {
                price_data: {
                  currency: 'inr',
                  unit_amount: amountPaise,
                  product_data: { name: `EasyEats order ${orderId}` },
                },
                quantity: 1,
              },
            ],
            client_reference_id: orderId,
            metadata: { paymentId, orderId },
            success_url: successUrl,
            cancel_url: cancelUrl,
          },
          { idempotencyKey }
        );

        if (!session.url) {
          throw new DependencyUnavailableError('stripe checkout session missing url');
        }

        return {
          providerSessionId: session.id,
          checkoutUrl: session.url,
        };
      } catch (err) {
        return mapStripeError(err);
      }
    },

    verifyWebhook: (rawBody, headers): NormalizedWebhook => {
      const signature = headers['stripe-signature'];
      if (!signature) {
        throw new WebhookSignatureError('missing stripe-signature header');
      }

      let event: Stripe.Event;
      try {
        event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret, undefined, cryptoProvider);
      } catch {
        throw new WebhookSignatureError('invalid stripe webhook signature');
      }

      if (event.type === 'checkout.session.completed') {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.payment_status === 'paid') {
          const paymentId = typeof session.metadata?.paymentId === 'string' ? session.metadata.paymentId : null;
          const paymentIntent =
            typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent?.id ?? null);
          return {
            providerEventId: event.id,
            kind: 'PAYMENT_SUCCEEDED',
            paymentId,
            providerPaymentRef: paymentIntent,
            amountPaise: session.amount_total,
            reason: null,
          };
        }
      }

      if (event.type === 'checkout.session.expired') {
        const session = event.data.object as Stripe.Checkout.Session;
        const paymentId = typeof session.metadata?.paymentId === 'string' ? session.metadata.paymentId : null;
        return {
          providerEventId: event.id,
          kind: 'PAYMENT_FAILED',
          paymentId,
          providerPaymentRef: null,
          amountPaise: null,
          reason: 'checkout expired',
        };
      }

      return {
        providerEventId: event.id,
        kind: 'IGNORED',
        paymentId: null,
        providerPaymentRef: null,
        amountPaise: null,
        reason: null,
      };
    },

    refund: async ({ providerPaymentRef, amountPaise, idempotencyKey }) => {
      try {
        const refund = await stripe.refunds.create(
          {
            payment_intent: providerPaymentRef,
            amount: amountPaise,
          },
          { idempotencyKey }
        );

        return {
          providerRefundId: refund.id,
          status: refund.status === 'succeeded' ? 'SUCCEEDED' : 'PENDING',
        };
      } catch (err) {
        return mapStripeError(err);
      }
    },
  };
};
