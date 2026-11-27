import { Elysia } from 'elysia';
import type { CatalogServicePort } from '../../../../../core/ports/inbound/catalog.port';
import { menuDto, ok, quoteDto, restaurantDto, restaurantSummaryDto } from '../../response';
import { QuoteCartBody, SearchNearbyQuery } from './catalog.request';

export const catalogHandler = ({ catalog }: { catalog: CatalogServicePort }) =>
  new Elysia({ prefix: '/api/v1/restaurants' })
    .get(
      '/search',
      async ({ query }) => {
        const result = await catalog.searchNearby({
          latitude: query.latitude,
          longitude: query.longitude,
          radiusKm: query.radiusKm,
          ...(query.text !== undefined ? { text: query.text } : {}),
          ...(query.cuisine !== undefined ? { cuisine: query.cuisine } : {}),
          ...(query.cursor !== undefined ? { cursor: query.cursor } : {}),
          ...(query.limit !== undefined ? { limit: query.limit } : {}),
        });
        return ok({
          items: result.items.map(restaurantSummaryDto),
          nextCursor: result.nextCursor,
        });
      },
      { query: SearchNearbyQuery }
    )
    .get('/:id', async ({ params }) => {
      const restaurant = await catalog.getRestaurant(params.id);
      return ok(restaurantDto(restaurant));
    })
    .get('/:id/menu', async ({ params }) => {
      const menu = await catalog.getMenu(params.id);
      return ok(menuDto(menu));
    })
    .post(
      '/:id/quote',
      async ({ params, body }) => {
        const quote = await catalog.quoteCart({
          restaurantId: params.id,
          lines: body.lines,
          deliveryLatitude: body.deliveryLatitude,
          deliveryLongitude: body.deliveryLongitude,
        });
        return ok(quoteDto(quote));
      },
      { body: QuoteCartBody }
    );
