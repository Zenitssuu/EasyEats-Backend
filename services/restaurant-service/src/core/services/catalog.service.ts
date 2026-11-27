import { NotFoundError, ValidationError } from '../domains/errors';
import type { Menu } from '../domains/menu.domain';
import { quoteCart as quoteCartPure } from '../domains/quote.domain';
import type { Restaurant } from '../domains/restaurant.domain';
import type { CatalogServicePort } from '../ports/inbound/catalog.port';
import type { CachePort } from '../ports/outbound/cache.port';
import type { ClockPort } from '../ports/outbound/clock.port';
import type { LoggerPort } from '../ports/outbound/logger.port';
import type { MenuRepositoryPort } from '../ports/outbound/menu.repository.port';
import type { RestaurantRepositoryPort } from '../ports/outbound/restaurant.repository.port';
import {
  decodeSearchCursor,
  encodeSearchCursor,
  hashSearchQuery,
  menuCacheKey,
  restaurantCacheKey,
  searchCacheKey,
} from './cache-keys';
import { withSpan } from './with-span';

export type CatalogPricingConfig = {
  taxBps: number;
  avgSpeedKmh: number;
};

export type CatalogCacheConfig = {
  menuTtlSeconds: number;
  searchTtlSeconds: number;
};

export const catalogService = ({
  logger,
  restaurants,
  menus,
  cache,
  clock,
  pricing,
  cacheTtl,
}: {
  logger: LoggerPort;
  restaurants: RestaurantRepositoryPort;
  menus: MenuRepositoryPort;
  cache: CachePort;
  clock: ClockPort;
  pricing: CatalogPricingConfig;
  cacheTtl: CatalogCacheConfig;
}): CatalogServicePort => {
  const log = logger.child({ service: 'catalog' });

  const loadRestaurant = async (id: string): Promise<Restaurant> => {
    const cached = await cache.get<Restaurant>(restaurantCacheKey(id));
    if (cached) {
      return {
        ...cached,
        createdAt: new Date(cached.createdAt),
        updatedAt: new Date(cached.updatedAt),
      };
    }
    const restaurant = await restaurants.findById(id);
    if (!restaurant) throw new NotFoundError('restaurant');
    await cache.set(restaurantCacheKey(id), restaurant, cacheTtl.menuTtlSeconds);
    return restaurant;
  };

  const loadMenu = async (restaurantId: string): Promise<Menu> => {
    const key = menuCacheKey(restaurantId);
    const cached = await cache.get<Menu>(key);
    if (cached) {
      return {
        categories: cached.categories,
        items: cached.items.map((item) => ({
          ...item,
          createdAt: new Date(item.createdAt),
          updatedAt: new Date(item.updatedAt),
        })),
      };
    }
    const menu = await menus.findMenu(restaurantId);
    const activeCategories = menu.categories.filter((c) => c.isActive);
    const activeIds = new Set(activeCategories.map((c) => c.id));
    const filtered: Menu = {
      categories: activeCategories,
      items: menu.items.filter((i) => activeIds.has(i.categoryId)),
    };
    await cache.set(key, filtered, cacheTtl.menuTtlSeconds);
    return filtered;
  };

  return {
    searchNearby: (query) =>
      withSpan('catalog.searchNearby', { 'geo.lat': query.latitude, 'geo.lng': query.longitude }, async () => {
        const limit = Math.min(Math.max(query.limit ?? 20, 1), 50);
        if (query.latitude < -90 || query.latitude > 90 || query.longitude < -180 || query.longitude > 180) {
          throw new ValidationError('invalid coordinates');
        }
        if (query.radiusKm < 1 || query.radiusKm > 50) {
          throw new ValidationError('radiusKm must be between 1 and 50');
        }

        const cursor = query.cursor ? decodeSearchCursor(query.cursor) : null;
        if (query.cursor && !cursor) throw new ValidationError('invalid cursor');

        const hash = hashSearchQuery({
          lat: query.latitude,
          lng: query.longitude,
          r: query.radiusKm,
          t: query.text,
          c: query.cuisine,
          cur: query.cursor,
          lim: limit,
        });
        const cacheKey = searchCacheKey(hash);
        type Page = { items: Awaited<ReturnType<RestaurantRepositoryPort['searchNearby']>>; nextCursor: string | null };
        const cached = await cache.get<Page>(cacheKey);
        if (cached) return cached;

        const rows = await restaurants.searchNearby({
          latitude: query.latitude,
          longitude: query.longitude,
          radiusKm: query.radiusKm,
          limit: limit + 1,
          ...(query.text !== undefined ? { text: query.text } : {}),
          ...(query.cuisine !== undefined ? { cuisine: query.cuisine } : {}),
          ...(cursor ? { cursor } : {}),
        });

        const hasMore = rows.length > limit;
        const pageRows = hasMore ? rows.slice(0, limit) : rows;
        const last = pageRows[pageRows.length - 1];
        const nextCursor = hasMore && last ? encodeSearchCursor(last.distanceKm, last.id) : null;
        const page: Page = { items: pageRows, nextCursor };
        await cache.set(cacheKey, page, cacheTtl.searchTtlSeconds);
        return page;
      }),

    getRestaurant: (id) => withSpan('catalog.getRestaurant', { 'restaurant.id': id }, async () => loadRestaurant(id)),

    getMenu: (restaurantId) =>
      withSpan('catalog.getMenu', { 'restaurant.id': restaurantId }, async () => {
        await loadRestaurant(restaurantId);
        return loadMenu(restaurantId);
      }),

    quoteCart: (input) =>
      withSpan('catalog.quoteCart', { 'restaurant.id': input.restaurantId }, async () => {
        const restaurant = await loadRestaurant(input.restaurantId);
        const menu = await loadMenu(input.restaurantId);
        const quote = quoteCartPure({
          restaurant,
          items: menu.items,
          lines: input.lines,
          deliveryPoint: { latitude: input.deliveryLatitude, longitude: input.deliveryLongitude },
          now: clock.now(),
          pricing,
        });
        log.info('cart quoted', {
          restaurantId: restaurant.id,
          totalPaise: quote.totalPaise,
          lines: quote.lines.length,
        });
        return quote;
      }),
  };
};
