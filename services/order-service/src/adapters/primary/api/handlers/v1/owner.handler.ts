import { Elysia } from 'elysia';
import type { OrdersServicePort } from '../../../../../core/ports/inbound/orders.port';
import type { Authenticator } from '../../auth';
import { ok, orderDto } from '../../response';
import { ListOwnerOrdersQuery, OwnerStatusBody } from './owner.request';

export const ownerHandler = ({ orders, authenticate }: { orders: OrdersServicePort; authenticate: Authenticator }) =>
  new Elysia({ prefix: '/api/v1/owner/orders' })
    .derive(async ({ request }) => {
      const principal = await authenticate(request.headers.get('authorization') ?? undefined);
      return { principal };
    })
    .get('/restaurants/:restaurantId', async ({ principal, params, query }) => {
      const parsed = ListOwnerOrdersQuery.parse(query);
      const page = await orders.listRestaurantOrders(principal.subject, params.restaurantId, {
        ...(parsed.status !== undefined ? { status: parsed.status } : {}),
        ...(parsed.cursor !== undefined ? { cursor: parsed.cursor } : {}),
        ...(parsed.limit !== undefined ? { limit: parsed.limit } : {}),
      });
      return ok({
        items: page.items.map(orderDto),
        nextCursor: page.nextCursor,
      });
    })
    .patch(
      '/:id/status',
      async ({ principal, params, body }) => {
        const order = await orders.updateOrderStatusAsOwner(principal.subject, params.id, body.status);
        return ok(orderDto(order));
      },
      { body: OwnerStatusBody }
    );
