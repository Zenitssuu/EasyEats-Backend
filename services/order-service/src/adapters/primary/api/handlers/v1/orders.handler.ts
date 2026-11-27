import { Elysia } from 'elysia';
import { ValidationError } from '../../../../../core/domains/errors';
import type { OrdersServicePort } from '../../../../../core/ports/inbound/orders.port';
import type { Authenticator } from '../../auth';
import { ok, orderDto } from '../../response';
import { CancelOrderBody, ListOrdersQuery, PlaceOrderBody } from './orders.request';

const requireIdempotencyKey = (header: string | null): string => {
  if (!header || header.length < 1 || header.length > 128) {
    throw new ValidationError('Idempotency-Key header is required (1..128 characters)');
  }
  return header;
};

export const ordersHandler = ({ orders, authenticate }: { orders: OrdersServicePort; authenticate: Authenticator }) =>
  new Elysia({ prefix: '/api/v1/orders' })
    .derive(async ({ request }) => {
      const principal = await authenticate(request.headers.get('authorization') ?? undefined);
      return { principal };
    })
    .post(
      '/',
      async ({ principal, request, body, set }) => {
        const idempotencyKey = requireIdempotencyKey(request.headers.get('idempotency-key'));
        const result = await orders.placeOrder({
          customer: {
            subject: principal.subject,
            email: body.deliveryAddress.contactEmail,
            name: body.deliveryAddress.contactName,
          },
          idempotencyKey,
          input: {
            restaurantId: body.restaurantId,
            lines: body.lines,
            deliveryAddress: body.deliveryAddress,
          },
        });
        set.status = result.replayed ? 200 : 201;
        return ok({ order: orderDto(result.order), replayed: result.replayed });
      },
      { body: PlaceOrderBody }
    )
    .get('/', async ({ principal, query }) => {
      const parsed = ListOrdersQuery.parse(query);
      const page = await orders.listMyOrders(principal.subject, {
        ...(parsed.cursor !== undefined ? { cursor: parsed.cursor } : {}),
        ...(parsed.limit !== undefined ? { limit: parsed.limit } : {}),
      });
      return ok({
        items: page.items.map(orderDto),
        nextCursor: page.nextCursor,
      });
    })
    .get('/:id', async ({ principal, params }) => {
      const order = await orders.getMyOrder(principal.subject, params.id);
      return ok(orderDto(order));
    })
    .post(
      '/:id/cancel',
      async ({ principal, params, body }) => {
        const order = await orders.cancelMyOrder(principal.subject, params.id, body.reason);
        return ok(orderDto(order));
      },
      { body: CancelOrderBody }
    );
