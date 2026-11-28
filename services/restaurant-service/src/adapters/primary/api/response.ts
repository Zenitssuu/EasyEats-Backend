import type { Menu, MenuCategory, MenuItem } from '../../../core/domains/menu.domain';
import type { Quote } from '../../../core/domains/quote.domain';
import type { Restaurant, RestaurantSummary } from '../../../core/domains/restaurant.domain';

export type SuccessEnvelope<T> = { status: 'Success'; data: T };

export const ok = <T>(data: T): SuccessEnvelope<T> => ({ status: 'Success', data });

export const restaurantDto = (restaurant: Restaurant) => ({
  id: restaurant.id,
  ownerId: restaurant.ownerId,
  name: restaurant.name,
  slug: restaurant.slug,
  description: restaurant.description,
  cuisines: restaurant.cuisines,
  phone: restaurant.phone,
  address: restaurant.address,
  location: restaurant.location,
  baseDeliveryFeePaise: restaurant.baseDeliveryFeePaise,
  perKmFeePaise: restaurant.perKmFeePaise,
  maxDeliveryRadiusKm: restaurant.maxDeliveryRadiusKm,
  minOrderPaise: restaurant.minOrderPaise,
  prepTimeMinutes: restaurant.prepTimeMinutes,
  isAcceptingOrders: restaurant.isAcceptingOrders,
  bannerImageKey: restaurant.bannerImageKey,
  ratingAvg: restaurant.ratingAvg,
  ratingCount: restaurant.ratingCount,
  createdAt: restaurant.createdAt.toISOString(),
  updatedAt: restaurant.updatedAt.toISOString(),
});

export const restaurantSummaryDto = (summary: RestaurantSummary) => ({
  id: summary.id,
  name: summary.name,
  slug: summary.slug,
  description: summary.description,
  cuisines: summary.cuisines,
  location: summary.location,
  baseDeliveryFeePaise: summary.baseDeliveryFeePaise,
  perKmFeePaise: summary.perKmFeePaise,
  maxDeliveryRadiusKm: summary.maxDeliveryRadiusKm,
  minOrderPaise: summary.minOrderPaise,
  prepTimeMinutes: summary.prepTimeMinutes,
  isAcceptingOrders: summary.isAcceptingOrders,
  bannerImageKey: summary.bannerImageKey,
  ratingAvg: summary.ratingAvg,
  ratingCount: summary.ratingCount,
  distanceKm: summary.distanceKm,
});

export const categoryDto = (category: MenuCategory) => ({
  id: category.id,
  restaurantId: category.restaurantId,
  name: category.name,
  sortOrder: category.sortOrder,
  isActive: category.isActive,
});

export const itemDto = (item: MenuItem) => ({
  id: item.id,
  restaurantId: item.restaurantId,
  categoryId: item.categoryId,
  name: item.name,
  description: item.description,
  pricePaise: item.pricePaise,
  isVeg: item.isVeg,
  isAvailable: item.isAvailable,
  imageKey: item.imageKey,
  variantGroups: item.variantGroups,
  createdAt: item.createdAt.toISOString(),
  updatedAt: item.updatedAt.toISOString(),
});

export const menuDto = (menu: Menu) => ({
  categories: menu.categories.map((c) => ({
    ...categoryDto(c),
    items: menu.items.filter((i) => i.categoryId === c.id).map(itemDto),
  })),
});

/** Quote money fields remain integer paise in JSON (not bigint). */
export const quoteDto = (quote: Quote) => ({
  restaurantId: quote.restaurantId,
  ownerId: quote.ownerId,
  restaurantName: quote.restaurantName,
  restaurantPhone: quote.restaurantPhone,
  lines: quote.lines,
  subtotalPaise: quote.subtotalPaise,
  deliveryFeePaise: quote.deliveryFeePaise,
  taxPaise: quote.taxPaise,
  totalPaise: quote.totalPaise,
  distanceKm: quote.distanceKm,
  estimatedDeliveryMinutes: quote.estimatedDeliveryMinutes,
});
