import {
  boolean,
  customType,
  doublePrecision,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

const geographyPoint = customType<{ data: string; driverData: string }>({
  dataType() {
    return 'geography(Point,4326)';
  },
});

const tsvector = customType<{ data: string; driverData: string }>({
  dataType() {
    return 'tsvector';
  },
});

export const restaurants = pgTable('restaurants', {
  id: uuid('id').primaryKey(),
  ownerId: text('owner_id').notNull(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  cuisines: text('cuisines').array().notNull().default([]),
  phone: text('phone').notNull(),
  addressLine1: text('address_line1').notNull(),
  addressCity: text('address_city').notNull(),
  addressState: text('address_state'),
  addressPostalCode: text('address_postal_code').notNull(),
  addressCountry: text('address_country').notNull().default('IN'),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  geoLocation: geographyPoint('geo_location').notNull(),
  baseDeliveryFeePaise: integer('base_delivery_fee_paise').notNull().default(0),
  perKmFeePaise: integer('per_km_fee_paise').notNull().default(0),
  maxDeliveryRadiusKm: numeric('max_delivery_radius_km', { precision: 5, scale: 2 }).notNull(),
  minOrderPaise: integer('min_order_paise').notNull().default(0),
  prepTimeMinutes: integer('prep_time_minutes').notNull(),
  isAcceptingOrders: boolean('is_accepting_orders').notNull().default(true),
  bannerImageKey: text('banner_image_key'),
  ratingAvg: numeric('rating_avg', { precision: 3, scale: 2 }).notNull().default('0'),
  ratingCount: integer('rating_count').notNull().default(0),
  searchVector: tsvector('search_vector').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const menuCategories = pgTable('menu_categories', {
  id: uuid('id').primaryKey(),
  restaurantId: uuid('restaurant_id')
    .notNull()
    .references(() => restaurants.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
});

export const menuItems = pgTable('menu_items', {
  id: uuid('id').primaryKey(),
  restaurantId: uuid('restaurant_id')
    .notNull()
    .references(() => restaurants.id, { onDelete: 'cascade' }),
  categoryId: uuid('category_id')
    .notNull()
    .references(() => menuCategories.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description'),
  pricePaise: integer('price_paise').notNull(),
  isVeg: boolean('is_veg').notNull().default(true),
  isAvailable: boolean('is_available').notNull().default(true),
  imageKey: text('image_key'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const menuVariantGroups = pgTable('menu_variant_groups', {
  id: uuid('id').primaryKey(),
  itemId: uuid('item_id')
    .notNull()
    .references(() => menuItems.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  minSelect: integer('min_select').notNull(),
  maxSelect: integer('max_select').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const menuVariantOptions = pgTable('menu_variant_options', {
  id: uuid('id').primaryKey(),
  groupId: uuid('group_id')
    .notNull()
    .references(() => menuVariantGroups.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  priceDeltaPaise: integer('price_delta_paise').notNull().default(0),
  sortOrder: integer('sort_order').notNull().default(0),
});
