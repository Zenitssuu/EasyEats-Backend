import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { DependencyUnavailableError, WebhookSignatureError } from '../../../core/domains/errors';
import type { NormalizedWebhook } from '../../../core/domains/webhook.domain';
import type { PaymentGatewayPort } from '../../../core/ports/outbound/payment-gateway.port';

type RazorpayPaymentLink = {
  id: string;
  short_url: string;
  reference_id?: string;
  amount_paid?: number;
  notes?: Record<string, string>;
};

type RazorpayRefund = {
  id: string;
  status: string;
};

type RazorpayWebhookPayload = {
  event?: string;
  payload?: {
    payment_link?: {
      entity?: {
        id?: string;
        reference_id?: string;
        amount_paid?: number;
        status?: string;
      };
    };
    payment?: {
      entity?: {
        id?: string;
        amount?: number;
      };
    };
  };
};

const basicAuth = (keyId: string, keySecret: string): string =>
  `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;

const safeEqualHex = (a: string, b: string): boolean => {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
};

const mapFetchError = async (res: Response, op: string): Promise<never> => {
  if (res.status >= 500) {
    throw new DependencyUnavailableError(`${op}: razorpay ${res.status}`);
  }
  const body = await res.text();
  throw new Error(`${op} failed: ${res.status} ${body}`);
};

export const razorpayGateway = ({
  keyId,
  keySecret,
  webhookSecret,
}: {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
}): PaymentGatewayPort => {
  const auth = basicAuth(keyId, keySecret);
  const baseUrl = 'https://api.razorpay.com';

  return {
    provider: 'RAZORPAY',

    createCheckoutSession: async ({ paymentId, orderId, amountPaise, successUrl }) => {
      try {
        const res = await fetch(`${baseUrl}/v1/payment_links`, {
          method: 'POST',
          headers: {
            Authorization: auth,
            'Content-Type': 'application/json',
            'X-Razorpay-Idempotency': paymentId,
          },
          body: JSON.stringify({
            amount: amountPaise,
            currency: 'INR',
            reference_id: paymentId,
            callback_url: successUrl,
            callback_method: 'get',
            notes: { orderId },
          }),
        });

        if (!res.ok) {
          if (res.status >= 500 || res.status === 429) {
            throw new DependencyUnavailableError(`razorpay payment link create: ${res.status}`);
          }
          await mapFetchError(res, 'razorpay.createCheckoutSession');
        }

        const link = (await res.json()) as RazorpayPaymentLink;
        return {
          providerSessionId: link.id,
          checkoutUrl: link.short_url,
        };
      } catch (err) {
        if (err instanceof DependencyUnavailableError) throw err;
        if (err instanceof TypeError) {
          throw new DependencyUnavailableError(err.message || 'razorpay connection failed');
        }
        throw err;
      }
    },

    verifyWebhook: (rawBody, headers): NormalizedWebhook => {
      const signature = headers['x-razorpay-signature'];
      if (!signature) {
        throw new WebhookSignatureError('missing x-razorpay-signature header');
      }

      const expected = createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
      if (!safeEqualHex(expected, signature)) {
        throw new WebhookSignatureError('invalid razorpay webhook signature');
      }

      const providerEventId = headers['x-razorpay-event-id'] ?? createHash('sha256').update(rawBody).digest('hex');

      let parsed: RazorpayWebhookPayload;
      try {
        parsed = JSON.parse(rawBody) as RazorpayWebhookPayload;
      } catch {
        return {
          providerEventId,
          kind: 'IGNORED',
          paymentId: null,
          providerPaymentRef: null,
          amountPaise: null,
          reason: null,
        };
      }

      const event = parsed.event ?? '';
      const link = parsed.payload?.payment_link?.entity;
      const paymentEntity = parsed.payload?.payment?.entity;

      if (event === 'payment_link.paid') {
        return {
          providerEventId,
          kind: 'PAYMENT_SUCCEEDED',
          paymentId: link?.reference_id ?? null,
          providerPaymentRef: paymentEntity?.id ?? link?.id ?? null,
          amountPaise: link?.amount_paid ?? paymentEntity?.amount ?? null,
          reason: null,
        };
      }

      if (event === 'payment_link.expired' || event === 'payment_link.cancelled') {
        return {
          providerEventId,
          kind: 'PAYMENT_FAILED',
          paymentId: link?.reference_id ?? null,
          providerPaymentRef: null,
          amountPaise: null,
          reason: event === 'payment_link.expired' ? 'checkout expired' : 'checkout cancelled',
        };
      }

      return {
        providerEventId,
        kind: 'IGNORED',
        paymentId: null,
        providerPaymentRef: null,
        amountPaise: null,
        reason: null,
      };
    },

    refund: async ({ providerPaymentRef, amountPaise, idempotencyKey }) => {
      try {
        const res = await fetch(`${baseUrl}/v1/payments/${providerPaymentRef}/refund`, {
          method: 'POST',
          headers: {
            Authorization: auth,
            'Content-Type': 'application/json',
            'X-Razorpay-Idempotency': idempotencyKey,
          },
          body: JSON.stringify({ amount: amountPaise }),
        });

        if (!res.ok) {
          if (res.status >= 500 || res.status === 429) {
            throw new DependencyUnavailableError(`razorpay refund: ${res.status}`);
          }
          await mapFetchError(res, 'razorpay.refund');
        }

        const refund = (await res.json()) as RazorpayRefund;
        return {
          providerRefundId: refund.id,
          status: refund.status === 'processed' ? 'SUCCEEDED' : 'PENDING',
        };
      } catch (err) {
        if (err instanceof DependencyUnavailableError) throw err;
        if (err instanceof TypeError) {
          throw new DependencyUnavailableError(err.message || 'razorpay connection failed');
        }
        throw err;
      }
    },
  };
};
