import { NotFoundError, ValidationError } from '../domains/errors';
import {
  applyCategoryPatch,
  applyItemPatch,
  assertAllowedContentType,
  MediaPurpose,
  newCategory,
  newMenuItem,
  parseUpsertCategory,
  parseUpsertItem,
  type VariantGroup,
} from '../domains/menu.domain';
import {
  applyRestaurantPatch,
  assertOwner,
  CreateRestaurantInput,
  newRestaurant,
  UpdateRestaurantInput,
  type Restaurant,
} from '../domains/restaurant.domain';
import type { ManagementServicePort } from '../ports/inbound/management.port';
import type { CachePort } from '../ports/outbound/cache.port';
import type { ClockPort } from '../ports/outbound/clock.port';
import type { IdPort } from '../ports/outbound/id.port';
import type { LoggerPort } from '../ports/outbound/logger.port';
import type { MediaStoragePort } from '../ports/outbound/media-storage.port';
import type { MenuRepositoryPort } from '../ports/outbound/menu.repository.port';
import type { RestaurantRepositoryPort } from '../ports/outbound/restaurant.repository.port';
import type { TransactionPort } from '../ports/outbound/transaction.port';
import { menuCacheKey, restaurantCacheKey } from './cache-keys';
import { withSpan } from './with-span';

const MEDIA_URL_TTL_SECONDS = 900;

const extForContentType = (contentType: string): string => {
  switch (contentType) {
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    default:
      return 'jpg';
  }
};

export const managementService = ({
  logger,
  restaurants,
  menus,
  tx,
  cache,
  media,
  clock,
  ids,
}: {
  logger: LoggerPort;
  restaurants: RestaurantRepositoryPort;
  menus: MenuRepositoryPort;
  tx: TransactionPort;
  cache: CachePort;
  media: MediaStoragePort;
  clock: ClockPort;
  ids: IdPort;
}): ManagementServicePort => {
  const log = logger.child({ service: 'management' });

  const requireOwned = async (ownerId: string, restaurantId: string): Promise<Restaurant> => {
    const restaurant = await restaurants.findById(restaurantId);
    if (!restaurant) throw new NotFoundError('restaurant');
    assertOwner(restaurant, ownerId);
    return restaurant;
  };

  const invalidateRestaurant = async (restaurantId: string): Promise<void> => {
    await cache.del(restaurantCacheKey(restaurantId), menuCacheKey(restaurantId));
  };

  const buildVariantGroups = (inputGroups: ReturnType<typeof parseUpsertItem>['variantGroups']): VariantGroup[] =>
    inputGroups.map((group) => ({
      id: group.id ?? ids.newId(),
      name: group.name,
      minSelect: group.minSelect,
      maxSelect: group.maxSelect,
      options: group.options.map((opt) => ({
        id: opt.id ?? ids.newId(),
        name: opt.name,
        priceDeltaPaise: opt.priceDeltaPaise,
      })),
    }));

  return {
    createRestaurant: (ownerId, input) =>
      withSpan('management.createRestaurant', { 'owner.id': ownerId }, async () => {
        const parsed = CreateRestaurantInput.safeParse(input);
        if (!parsed.success) {
          throw new ValidationError(parsed.error.issues[0]?.message ?? 'invalid restaurant');
        }
        const restaurant = newRestaurant({
          id: ids.newId(),
          ownerId,
          input: parsed.data,
          now: clock.now(),
        });
        const saved = await restaurants.insert(restaurant);
        log.info('restaurant created', { restaurantId: saved.id, ownerId });
        return saved;
      }),

    updateRestaurant: (ownerId, id, patch) =>
      withSpan('management.updateRestaurant', { 'restaurant.id': id }, async () => {
        const parsed = UpdateRestaurantInput.safeParse(patch);
        if (!parsed.success) {
          throw new ValidationError(parsed.error.issues[0]?.message ?? 'invalid restaurant patch');
        }
        const existing = await requireOwned(ownerId, id);
        const next = applyRestaurantPatch(existing, parsed.data, clock.now());
        const saved = await restaurants.update(next);
        await invalidateRestaurant(id);
        return saved;
      }),

    setAcceptingOrders: (ownerId, id, isOpen) =>
      withSpan('management.setAcceptingOrders', { 'restaurant.id': id }, async () => {
        const existing = await requireOwned(ownerId, id);
        if (existing.isAcceptingOrders === isOpen) return existing;
        const saved = await restaurants.update({
          ...existing,
          isAcceptingOrders: isOpen,
          updatedAt: clock.now(),
        });
        await invalidateRestaurant(id);
        return saved;
      }),

    listMyRestaurants: (ownerId) =>
      withSpan('management.listMyRestaurants', { 'owner.id': ownerId }, async () => restaurants.findByOwner(ownerId)),

    upsertCategory: (ownerId, restaurantId, input) =>
      withSpan('management.upsertCategory', { 'restaurant.id': restaurantId }, async () => {
        await requireOwned(ownerId, restaurantId);
        const parsed = parseUpsertCategory(input);
        let category;
        if (parsed.id) {
          const menu = await menus.findMenu(restaurantId);
          const existing = menu.categories.find((c) => c.id === parsed.id);
          if (!existing) throw new NotFoundError('category');
          category = applyCategoryPatch(existing, parsed);
        } else {
          category = newCategory({ id: ids.newId(), restaurantId, input: parsed });
        }
        const saved = await menus.upsertCategory(category);
        await invalidateRestaurant(restaurantId);
        return saved;
      }),

    upsertItem: (ownerId, restaurantId, input) =>
      withSpan('management.upsertItem', { 'restaurant.id': restaurantId }, async () => {
        await requireOwned(ownerId, restaurantId);
        const parsed = parseUpsertItem(input);
        const menu = await menus.findMenu(restaurantId);
        const category = menu.categories.find((c) => c.id === parsed.categoryId);
        if (!category) throw new NotFoundError('category');

        const variantGroups = buildVariantGroups(parsed.variantGroups);
        const now = clock.now();

        const item = await tx.run(async () => {
          if (parsed.id) {
            const existing = await menus.findItem(restaurantId, parsed.id);
            if (!existing) throw new NotFoundError('menu item');
            return menus.upsertItem(applyItemPatch({ item: existing, input: parsed, variantGroups, now }));
          }
          return menus.upsertItem(
            newMenuItem({
              id: ids.newId(),
              restaurantId,
              input: parsed,
              variantGroups,
              now,
            })
          );
        });

        await invalidateRestaurant(restaurantId);
        return item;
      }),

    setItemAvailability: (ownerId, restaurantId, itemId, isAvailable) =>
      withSpan('management.setItemAvailability', { 'restaurant.id': restaurantId, 'item.id': itemId }, async () => {
        await requireOwned(ownerId, restaurantId);
        const existing = await menus.findItem(restaurantId, itemId);
        if (!existing) throw new NotFoundError('menu item');
        const saved = await menus.upsertItem({
          ...existing,
          isAvailable,
          updatedAt: clock.now(),
        });
        await invalidateRestaurant(restaurantId);
        return saved;
      }),

    deleteItem: (ownerId, restaurantId, itemId) =>
      withSpan('management.deleteItem', { 'restaurant.id': restaurantId, 'item.id': itemId }, async () => {
        await requireOwned(ownerId, restaurantId);
        const existing = await menus.findItem(restaurantId, itemId);
        if (!existing) throw new NotFoundError('menu item');
        await menus.deleteItem(restaurantId, itemId);
        await invalidateRestaurant(restaurantId);
      }),

    requestMediaUpload: (ownerId, restaurantId, request) =>
      withSpan('management.requestMediaUpload', { 'restaurant.id': restaurantId }, async () => {
        await requireOwned(ownerId, restaurantId);
        const purpose = MediaPurpose.safeParse(request.purpose);
        if (!purpose.success) throw new ValidationError('purpose must be BANNER or ITEM');
        const contentType = assertAllowedContentType(request.contentType);
        const ext = extForContentType(contentType);
        const key =
          purpose.data === 'BANNER'
            ? `restaurants/${restaurantId}/banner/${ids.newId()}.${ext}`
            : `restaurants/${restaurantId}/items/${ids.newId()}.${ext}`;
        const { uploadUrl } = await media.presignPut({
          key,
          contentType,
          expiresInSeconds: MEDIA_URL_TTL_SECONDS,
        });
        return { uploadUrl, key, expiresInSeconds: MEDIA_URL_TTL_SECONDS };
      }),
  };
};
