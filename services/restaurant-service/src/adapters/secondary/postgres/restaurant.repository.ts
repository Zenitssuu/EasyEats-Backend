import { eq, sql } from 'drizzle-orm';
import type { Restaurant } from '../../../core/domains/restaurant.domain';
import type {
  NearbySearchQuery,
  NearbySearchRow,
  RestaurantRepositoryPort,
} from '../../../core/ports/outbound/restaurant.repository.port';
import type { Db } from './client';
import { mapPgError } from './errors';
import { restaurants } from './schema';
import { querier } from './transaction';

type RestaurantRow = typeof restaurants.$inferSelect;

const toDomain = (row: RestaurantRow): Restaurant => ({
  id: row.id,
  ownerId: row.ownerId,
  name: row.name,
  slug: row.slug,
  description: row.description,
  cuisines: row.cuisines,
  phone: row.phone,
  address: {
    line1: row.addressLine1,
    city: row.addressCity,
    state: row.addressState,
    postalCode: row.addressPostalCode,
    country: row.addressCountry,
  },
  location: { latitude: row.latitude, longitude: row.longitude },
  baseDeliveryFeePaise: row.baseDeliveryFeePaise,
  perKmFeePaise: row.perKmFeePaise,
  maxDeliveryRadiusKm: Number(row.maxDeliveryRadiusKm),
  minOrderPaise: row.minOrderPaise,
  prepTimeMinutes: row.prepTimeMinutes,
  isAcceptingOrders: row.isAcceptingOrders,
  bannerImageKey: row.bannerImageKey,
  ratingAvg: Number(row.ratingAvg),
  ratingCount: row.ratingCount,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const searchDocument = (name: string, cuisines: string[]): string => `${name} ${cuisines.join(' ')}`;

export const restaurantRepository = ({ db }: { db: Db }): RestaurantRepositoryPort => ({
  findById: async (id) => {
    try {
      const rows = await querier(db).select().from(restaurants).where(eq(restaurants.id, id)).limit(1);
      const row = rows[0];
      return row ? toDomain(row) : null;
    } catch (err) {
      throw mapPgError('postgres.restaurants.findById', err);
    }
  },

  findByOwner: async (ownerId) => {
    try {
      const rows = await querier(db).select().from(restaurants).where(eq(restaurants.ownerId, ownerId));
      return rows.map(toDomain);
    } catch (err) {
      throw mapPgError('postgres.restaurants.findByOwner', err);
    }
  },

  insert: async (restaurant) => {
    try {
      const doc = searchDocument(restaurant.name, restaurant.cuisines);
      const rows = await querier(db)
        .insert(restaurants)
        .values({
          id: restaurant.id,
          ownerId: restaurant.ownerId,
          name: restaurant.name,
          slug: restaurant.slug,
          description: restaurant.description,
          cuisines: restaurant.cuisines,
          phone: restaurant.phone,
          addressLine1: restaurant.address.line1,
          addressCity: restaurant.address.city,
          addressState: restaurant.address.state,
          addressPostalCode: restaurant.address.postalCode,
          addressCountry: restaurant.address.country,
          latitude: restaurant.location.latitude,
          longitude: restaurant.location.longitude,
          geoLocation: sql`ST_SetSRID(ST_MakePoint(${restaurant.location.longitude}, ${restaurant.location.latitude}), 4326)::geography`,
          baseDeliveryFeePaise: restaurant.baseDeliveryFeePaise,
          perKmFeePaise: restaurant.perKmFeePaise,
          maxDeliveryRadiusKm: String(restaurant.maxDeliveryRadiusKm),
          minOrderPaise: restaurant.minOrderPaise,
          prepTimeMinutes: restaurant.prepTimeMinutes,
          isAcceptingOrders: restaurant.isAcceptingOrders,
          bannerImageKey: restaurant.bannerImageKey,
          ratingAvg: String(restaurant.ratingAvg),
          ratingCount: restaurant.ratingCount,
          searchVector: sql`to_tsvector('simple', ${doc})`,
          createdAt: restaurant.createdAt,
          updatedAt: restaurant.updatedAt,
        })
        .returning();
      const row = rows[0];
      if (!row) throw new Error('insert returned no row');
      return toDomain(row);
    } catch (err) {
      throw mapPgError('postgres.restaurants.insert', err);
    }
  },

  update: async (restaurant) => {
    try {
      const doc = searchDocument(restaurant.name, restaurant.cuisines);
      const rows = await querier(db)
        .update(restaurants)
        .set({
          name: restaurant.name,
          slug: restaurant.slug,
          description: restaurant.description,
          cuisines: restaurant.cuisines,
          phone: restaurant.phone,
          addressLine1: restaurant.address.line1,
          addressCity: restaurant.address.city,
          addressState: restaurant.address.state,
          addressPostalCode: restaurant.address.postalCode,
          addressCountry: restaurant.address.country,
          latitude: restaurant.location.latitude,
          longitude: restaurant.location.longitude,
          geoLocation: sql`ST_SetSRID(ST_MakePoint(${restaurant.location.longitude}, ${restaurant.location.latitude}), 4326)::geography`,
          baseDeliveryFeePaise: restaurant.baseDeliveryFeePaise,
          perKmFeePaise: restaurant.perKmFeePaise,
          maxDeliveryRadiusKm: String(restaurant.maxDeliveryRadiusKm),
          minOrderPaise: restaurant.minOrderPaise,
          prepTimeMinutes: restaurant.prepTimeMinutes,
          isAcceptingOrders: restaurant.isAcceptingOrders,
          bannerImageKey: restaurant.bannerImageKey,
          ratingAvg: String(restaurant.ratingAvg),
          ratingCount: restaurant.ratingCount,
          searchVector: sql`to_tsvector('simple', ${doc})`,
          updatedAt: restaurant.updatedAt,
        })
        .where(eq(restaurants.id, restaurant.id))
        .returning();
      const row = rows[0];
      if (!row) throw new Error('update returned no row');
      return toDomain(row);
    } catch (err) {
      throw mapPgError('postgres.restaurants.update', err);
    }
  },

  searchNearby: async (query: NearbySearchQuery): Promise<NearbySearchRow[]> => {
    try {
      const radiusMeters = query.radiusKm * 1000;
      const cursorDistanceM = query.cursor ? query.cursor.distanceKm * 1000 : null;
      const cursorId = query.cursor?.id ?? null;
      const text = query.text?.trim() || null;
      const cuisine = query.cuisine?.trim() || null;

      const result = await querier(db).execute(sql`
        SELECT
          id,
          name,
          slug,
          description,
          cuisines,
          latitude,
          longitude,
          base_delivery_fee_paise,
          per_km_fee_paise,
          max_delivery_radius_km,
          min_order_paise,
          prep_time_minutes,
          is_accepting_orders,
          banner_image_key,
          rating_avg,
          rating_count,
          ST_Distance(
            geo_location,
            ST_SetSRID(ST_MakePoint(${query.longitude}, ${query.latitude}), 4326)::geography
          ) AS distance_m
        FROM restaurants
        WHERE ST_DWithin(
          geo_location,
          ST_SetSRID(ST_MakePoint(${query.longitude}, ${query.latitude}), 4326)::geography,
          ${radiusMeters}
        )
        AND (${text}::text IS NULL OR search_vector @@ plainto_tsquery('simple', ${text}))
        AND (${cuisine}::text IS NULL OR ${cuisine} = ANY(cuisines))
        AND (
          ${cursorDistanceM}::float8 IS NULL
          OR ST_Distance(
            geo_location,
            ST_SetSRID(ST_MakePoint(${query.longitude}, ${query.latitude}), 4326)::geography
          ) > ${cursorDistanceM}
          OR (
            ST_Distance(
              geo_location,
              ST_SetSRID(ST_MakePoint(${query.longitude}, ${query.latitude}), 4326)::geography
            ) = ${cursorDistanceM}
            AND id > ${cursorId}::uuid
          )
        )
        ORDER BY distance_m ASC, id ASC
        LIMIT ${query.limit}
      `);

      const rows = result.rows as Array<Record<string, unknown>>;
      return rows.map((row) => {
        const distanceM = Number(row['distance_m']);
        return {
          id: String(row['id']),
          name: String(row['name']),
          slug: String(row['slug']),
          description: (row['description'] as string | null) ?? null,
          cuisines: (row['cuisines'] as string[]) ?? [],
          location: {
            latitude: Number(row['latitude']),
            longitude: Number(row['longitude']),
          },
          baseDeliveryFeePaise: Number(row['base_delivery_fee_paise']),
          perKmFeePaise: Number(row['per_km_fee_paise']),
          maxDeliveryRadiusKm: Number(row['max_delivery_radius_km']),
          minOrderPaise: Number(row['min_order_paise']),
          prepTimeMinutes: Number(row['prep_time_minutes']),
          isAcceptingOrders: Boolean(row['is_accepting_orders']),
          bannerImageKey: (row['banner_image_key'] as string | null) ?? null,
          ratingAvg: Number(row['rating_avg']),
          ratingCount: Number(row['rating_count']),
          distanceKm: distanceM / 1000,
        };
      });
    } catch (err) {
      throw mapPgError('postgres.restaurants.searchNearby', err);
    }
  },
});
