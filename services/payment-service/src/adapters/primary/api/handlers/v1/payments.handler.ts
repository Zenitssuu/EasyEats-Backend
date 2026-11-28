import { Elysia } from 'elysia';
import type { PaymentsServicePort } from '../../../../../core/ports/inbound/payments.port';
import type { Authenticator } from '../../auth';
import { ok, paymentDto } from '../../response';
import { CheckoutBody } from './payments.request';

export const paymentsHandler = ({
  payments,
  authenticate,
}: {
  payments: PaymentsServicePort;
  authenticate: Authenticator;
}) =>
  new Elysia({ prefix: '/api/v1/payments' })
    .derive(async ({ request }) => {
      const principal = await authenticate(request.headers.get('authorization') ?? undefined);
      return { principal };
    })
    .post(
      '/checkout',
      async ({ principal, body }) => {
        const result = await payments.createCheckout(principal.subject, body.orderId);
        return ok(result);
      },
      { body: CheckoutBody }
    )
    .get('/orders/:orderId', async ({ principal, params }) => {
      const payment = await payments.getPaymentForOrder(principal.subject, params.orderId);
      return ok(paymentDto(payment));
    });
