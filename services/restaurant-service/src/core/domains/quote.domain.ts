import {
  BelowMinimumOrderError,
  InvalidVariantError,
  ItemUnavailableError,
  OutsideDeliveryAreaError,
  RestaurantClosedError,
  ValidationError,
} from './errors';
import type { MenuItem } from './menu.domain';
import { distanceKm, type GeoPoint, type Restaurant } from './restaurant.domain';

export type QuoteLineInput = {
  menuItemId: string;
  quantity: number;
  variantOptionIds: string[];
};

export type QuotedLine = {
  menuItemId: string;
  name: string;
  /** Integer paise (1 INR = 100 paise). */
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
  variantOptionIds: string[];
};

export type Quote = {
  restaurantId: string;
  ownerId: string;
  restaurantName: string;
  restaurantPhone: string;
  lines: QuotedLine[];
  /** All money fields are integer paise. */
  subtotalPaise: number;
  deliveryFeePaise: number;
  taxPaise: number;
  totalPaise: number;
  distanceKm: number;
  estimatedDeliveryMinutes: number;
};

export type QuotePricing = {
  /** Basis points; 500 = 5%. */
  taxBps: number;
  avgSpeedKmh: number;
};

export type QuoteCartInput = {
  restaurant: Restaurant;
  items: MenuItem[];
  lines: QuoteLineInput[];
  deliveryPoint: GeoPoint;
  now: Date;
  pricing: QuotePricing;
};

const validateVariants = (item: MenuItem, selectedIds: string[]): void => {
  const optionById = new Map<string, { groupId: string; priceDeltaPaise: number }>();
  for (const group of item.variantGroups) {
    for (const opt of group.options) {
      optionById.set(opt.id, { groupId: group.id, priceDeltaPaise: opt.priceDeltaPaise });
    }
  }

  const counts = new Map<string, number>();
  for (const id of selectedIds) {
    const opt = optionById.get(id);
    if (!opt) throw new InvalidVariantError(`unknown variant option ${id}`);
    counts.set(opt.groupId, (counts.get(opt.groupId) ?? 0) + 1);
  }

  for (const group of item.variantGroups) {
    const count = counts.get(group.id) ?? 0;
    if (count < group.minSelect || count > group.maxSelect) {
      throw new InvalidVariantError(
        `group ${group.name} requires between ${group.minSelect} and ${group.maxSelect} selections`
      );
    }
  }
};

const unitPricePaise = (item: MenuItem, selectedIds: string[]): number => {
  const deltas = new Map<string, number>();
  for (const group of item.variantGroups) {
    for (const opt of group.options) {
      deltas.set(opt.id, opt.priceDeltaPaise);
    }
  }
  let price = item.pricePaise;
  for (const id of selectedIds) {
    price += deltas.get(id) ?? 0;
  }
  if (price < 0) throw new InvalidVariantError('unit price cannot be negative');
  return price;
};

/**
 * Pure cart quotation. Money stays in integer paise throughout
 * (delivery fee and tax use Math.round; no floating money).
 */
export const quoteCart = ({ restaurant, items, lines, deliveryPoint, pricing, now: _now }: QuoteCartInput): Quote => {
  void _now;
  if (lines.length === 0) throw new ValidationError('cart is empty');

  if (!restaurant.isAcceptingOrders) throw new RestaurantClosedError();

  const dist = distanceKm(restaurant.location, deliveryPoint);
  if (dist > restaurant.maxDeliveryRadiusKm) throw new OutsideDeliveryAreaError();

  const itemById = new Map(items.map((i) => [i.id, i]));
  const quotedLines: QuotedLine[] = [];
  let subtotalPaise = 0;

  for (const line of lines) {
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 20) {
      throw new ValidationError('quantity must be an integer between 1 and 20');
    }
    const item = itemById.get(line.menuItemId);
    if (!item || !item.isAvailable) throw new ItemUnavailableError(`item ${line.menuItemId} unavailable`);

    validateVariants(item, line.variantOptionIds);
    const unit = unitPricePaise(item, line.variantOptionIds);
    const lineTotalPaise = unit * line.quantity;
    subtotalPaise += lineTotalPaise;
    quotedLines.push({
      menuItemId: item.id,
      name: item.name,
      unitPricePaise: unit,
      quantity: line.quantity,
      lineTotalPaise,
      variantOptionIds: [...line.variantOptionIds],
    });
  }

  if (subtotalPaise < restaurant.minOrderPaise) throw new BelowMinimumOrderError();

  const deliveryFeePaise = restaurant.baseDeliveryFeePaise + Math.round(restaurant.perKmFeePaise * dist);
  const taxPaise = Math.round((subtotalPaise * pricing.taxBps) / 10000);
  const totalPaise = subtotalPaise + deliveryFeePaise + taxPaise;
  const travelMinutes = Math.ceil((dist / pricing.avgSpeedKmh) * 60);
  const estimatedDeliveryMinutes = restaurant.prepTimeMinutes + travelMinutes;

  return {
    restaurantId: restaurant.id,
    ownerId: restaurant.ownerId,
    restaurantName: restaurant.name,
    restaurantPhone: restaurant.phone,
    lines: quotedLines,
    subtotalPaise,
    deliveryFeePaise,
    taxPaise,
    totalPaise,
    distanceKm: dist,
    estimatedDeliveryMinutes,
  };
};
