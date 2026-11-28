import { Elysia } from 'elysia';
import type { ManagementServicePort } from '../../../../../core/ports/inbound/management.port';
import type { Authenticator } from '../../auth';
import { categoryDto, itemDto, ok, restaurantDto } from '../../response';
import {
  AcceptingBody,
  CreateRestaurantBody,
  ItemAvailabilityBody,
  MediaUploadBody,
  UpdateRestaurantBody,
  UpsertCategoryBody,
  UpsertItemBody,
} from './owner.request';

export const ownerHandler = ({
  management,
  authenticate,
}: {
  management: ManagementServicePort;
  authenticate: Authenticator;
}) =>
  new Elysia({ prefix: '/api/v1/owner' })
    .derive(async ({ request }) => {
      const principal = await authenticate(request.headers.get('authorization') ?? undefined);
      return { principal };
    })
    .post(
      '/restaurants',
      async ({ principal, body }) => {
        const restaurant = await management.createRestaurant(principal.subject, body);
        return ok(restaurantDto(restaurant));
      },
      { body: CreateRestaurantBody }
    )
    .get('/restaurants', async ({ principal }) => {
      const list = await management.listMyRestaurants(principal.subject);
      return ok(list.map(restaurantDto));
    })
    .patch(
      '/restaurants/:id',
      async ({ principal, params, body }) => {
        const restaurant = await management.updateRestaurant(principal.subject, params.id, body);
        return ok(restaurantDto(restaurant));
      },
      { body: UpdateRestaurantBody }
    )
    .put(
      '/restaurants/:id/accepting',
      async ({ principal, params, body }) => {
        const restaurant = await management.setAcceptingOrders(principal.subject, params.id, body.isOpen);
        return ok(restaurantDto(restaurant));
      },
      { body: AcceptingBody }
    )
    .post(
      '/restaurants/:id/menu/categories',
      async ({ principal, params, body }) => {
        const category = await management.upsertCategory(principal.subject, params.id, body);
        return ok(categoryDto(category));
      },
      { body: UpsertCategoryBody }
    )
    .post(
      '/restaurants/:id/menu/items',
      async ({ principal, params, body }) => {
        const item = await management.upsertItem(principal.subject, params.id, body);
        return ok(itemDto(item));
      },
      { body: UpsertItemBody }
    )
    .patch(
      '/restaurants/:id/menu/items/:itemId/availability',
      async ({ principal, params, body }) => {
        const item = await management.setItemAvailability(
          principal.subject,
          params.id,
          params.itemId,
          body.isAvailable
        );
        return ok(itemDto(item));
      },
      { body: ItemAvailabilityBody }
    )
    .delete('/restaurants/:id/menu/items/:itemId', async ({ principal, params }) => {
      await management.deleteItem(principal.subject, params.id, params.itemId);
      return ok({ deleted: true });
    })
    .post(
      '/restaurants/:id/media/upload-url',
      async ({ principal, params, body }) => {
        const result = await management.requestMediaUpload(principal.subject, params.id, body);
        return ok(result);
      },
      { body: MediaUploadBody }
    );
