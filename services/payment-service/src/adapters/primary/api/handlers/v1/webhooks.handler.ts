import { Elysia } from 'elysia';
import { ValidationError } from '../../../../../core/domains/errors';
import type { PaymentProvider } from '../../../../../core/domains/payment.domain';
import type { WebhookPort } from '../../../../../core/ports/inbound/webhooks.port';
import { ok } from '../../response';

const providerFromPath = (value: string): PaymentProvider => {
  if (value === 'stripe') return 'STRIPE';
  if (value === 'razorpay') return 'RAZORPAY';
  throw new ValidationError('provider must be stripe or razorpay');
};

const headersToRecord = (headers: Headers): Record<string, string> => {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
};

export const webhooksHandler = ({ webhooks }: { webhooks: WebhookPort }) =>
  new Elysia({ prefix: '/api/v1/payments/webhooks' }).post(
    '/:provider',
    async ({ params, request, set }) => {
      const provider = providerFromPath(params.provider);
      const rawBody = await request.text();
      const result = await webhooks.handle(provider, rawBody, headersToRecord(request.headers));
      set.status = 200;
      return ok(result);
    },
    { parse: 'none' }
  );
