import { z } from 'zod';
import { NotFoundError, ValidationError } from './errors';

export type GeoPoint = {
  latitude: number;
  longitude: number;
};

export type Address = {
  line1: string;
  city: string;
  state: string | null;
  postalCode: string;
  country: string;
};

export type Restaurant = {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  description: string | null;
  cuisines: string[];
  phone: string;
  address: Address;
  location: GeoPoint;
  baseDeliveryFeePaise: number;
  perKmFeePaise: number;
  maxDeliveryRadiusKm: number;
  minOrderPaise: number;
  prepTimeMinutes: number;
  isAcceptingOrders: boolean;
  bannerImageKey: string | null;
  ratingAvg: number;
  ratingCount: number;
  createdAt: Date;
  updatedAt: Date;
};

/** Public search hit; distanceKm is metres/1000 from the query point. */
export type RestaurantSummary = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  cuisines: string[];
  location: GeoPoint;
  baseDeliveryFeePaise: number;
  perKmFeePaise: number;
  maxDeliveryRadiusKm: number;
  minOrderPaise: number;
  prepTimeMinutes: number;
  isAcceptingOrders: boolean;
  bannerImageKey: string | null;
  ratingAvg: number;
  ratingCount: number;
  distanceKm: number;
};

const phoneSchema = z.string().regex(/^\d{10,15}$/, 'phone must be 10-15 digits');

const cuisineSchema = z
  .array(z.string().trim().min(1).max(40))
  .max(10)
  .superRefine((arr, ctx) => {
    const seen = new Set<string>();
    for (const c of arr) {
      const key = c.toLowerCase();
      if (seen.has(key)) {
        ctx.addIssue({ code: 'custom', message: 'cuisines must be unique' });
        return;
      }
      seen.add(key);
    }
  });

const addressSchema = z.object({
  line1: z.string().trim().min(1).max(200),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100).nullable().optional(),
  postalCode: z.string().trim().min(1).max(20),
  country: z.string().trim().min(2).max(2).default('IN'),
});

export const CreateRestaurantInput = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).nullable().optional(),
  cuisines: cuisineSchema.default([]),
  phone: phoneSchema,
  address: addressSchema,
  location: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
  baseDeliveryFeePaise: z.number().int().nonnegative().default(0),
  perKmFeePaise: z.number().int().nonnegative().default(0),
  maxDeliveryRadiusKm: z.number().min(1).max(50),
  minOrderPaise: z.number().int().nonnegative().default(0),
  prepTimeMinutes: z.number().int().min(1).max(240),
  bannerImageKey: z.string().trim().min(1).max(512).nullable().optional(),
});

export type CreateRestaurantInput = z.infer<typeof CreateRestaurantInput>;

export const UpdateRestaurantInput = CreateRestaurantInput.partial();

export type UpdateRestaurantInput = z.infer<typeof UpdateRestaurantInput>;

export const slugFromName = (name: string): string =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const newRestaurant = ({
  id,
  ownerId,
  input,
  now,
}: {
  id: string;
  ownerId: string;
  input: CreateRestaurantInput;
  now: Date;
}): Restaurant => {
  const parsed = CreateRestaurantInput.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? 'invalid restaurant');
  }
  const data = parsed.data;
  return {
    id,
    ownerId,
    name: data.name,
    slug: slugFromName(data.name),
    description: data.description ?? null,
    cuisines: data.cuisines,
    phone: data.phone,
    address: {
      line1: data.address.line1,
      city: data.address.city,
      state: data.address.state ?? null,
      postalCode: data.address.postalCode,
      country: data.address.country,
    },
    location: data.location,
    baseDeliveryFeePaise: data.baseDeliveryFeePaise,
    perKmFeePaise: data.perKmFeePaise,
    maxDeliveryRadiusKm: data.maxDeliveryRadiusKm,
    minOrderPaise: data.minOrderPaise,
    prepTimeMinutes: data.prepTimeMinutes,
    isAcceptingOrders: true,
    bannerImageKey: data.bannerImageKey ?? null,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: now,
    updatedAt: now,
  };
};

export const applyRestaurantPatch = (restaurant: Restaurant, patch: UpdateRestaurantInput, now: Date): Restaurant => {
  const merged = {
    name: patch.name ?? restaurant.name,
    description: patch.description !== undefined ? patch.description : restaurant.description,
    cuisines: patch.cuisines ?? restaurant.cuisines,
    phone: patch.phone ?? restaurant.phone,
    address: patch.address
      ? {
          line1: patch.address.line1 ?? restaurant.address.line1,
          city: patch.address.city ?? restaurant.address.city,
          state: patch.address.state !== undefined ? patch.address.state : restaurant.address.state,
          postalCode: patch.address.postalCode ?? restaurant.address.postalCode,
          country: patch.address.country ?? restaurant.address.country,
        }
      : restaurant.address,
    location: patch.location ?? restaurant.location,
    baseDeliveryFeePaise: patch.baseDeliveryFeePaise ?? restaurant.baseDeliveryFeePaise,
    perKmFeePaise: patch.perKmFeePaise ?? restaurant.perKmFeePaise,
    maxDeliveryRadiusKm: patch.maxDeliveryRadiusKm ?? restaurant.maxDeliveryRadiusKm,
    minOrderPaise: patch.minOrderPaise ?? restaurant.minOrderPaise,
    prepTimeMinutes: patch.prepTimeMinutes ?? restaurant.prepTimeMinutes,
    bannerImageKey: patch.bannerImageKey !== undefined ? patch.bannerImageKey : restaurant.bannerImageKey,
  };

  const parsed = CreateRestaurantInput.safeParse(merged);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? 'invalid restaurant patch');
  }
  const data = parsed.data;

  return {
    ...restaurant,
    name: data.name,
    slug: patch.name !== undefined ? slugFromName(data.name) : restaurant.slug,
    description: data.description ?? null,
    cuisines: data.cuisines,
    phone: data.phone,
    address: {
      line1: data.address.line1,
      city: data.address.city,
      state: data.address.state ?? null,
      postalCode: data.address.postalCode,
      country: data.address.country,
    },
    location: data.location,
    baseDeliveryFeePaise: data.baseDeliveryFeePaise,
    perKmFeePaise: data.perKmFeePaise,
    maxDeliveryRadiusKm: data.maxDeliveryRadiusKm,
    minOrderPaise: data.minOrderPaise,
    prepTimeMinutes: data.prepTimeMinutes,
    bannerImageKey: data.bannerImageKey ?? null,
    updatedAt: now,
  };
};

/** Hides existence of restaurants owned by someone else. */
export const assertOwner = (restaurant: Restaurant, ownerId: string): void => {
  if (restaurant.ownerId !== ownerId) throw new NotFoundError('restaurant');
};

const EARTH_RADIUS_KM = 6371;

/** Great-circle distance in kilometres (haversine). Pure; no I/O. */
export const distanceKm = (a: GeoPoint, b: GeoPoint): number => {
  const toRad = (deg: number): number => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
};

export const toSummary = (restaurant: Restaurant, distance: number): RestaurantSummary => ({
  id: restaurant.id,
  name: restaurant.name,
  slug: restaurant.slug,
  description: restaurant.description,
  cuisines: restaurant.cuisines,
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
  distanceKm: distance,
});
