-- migrate:up

CREATE TABLE restaurants (
  id uuid PRIMARY KEY,
  owner_id text NOT NULL,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  cuisines text[] NOT NULL DEFAULT '{}',
  phone text NOT NULL,
  address_line1 text NOT NULL,
  address_city text NOT NULL,
  address_state text,
  address_postal_code text NOT NULL,
  address_country text NOT NULL DEFAULT 'IN',
  latitude double precision NOT NULL CHECK (latitude >= -90 AND latitude <= 90),
  longitude double precision NOT NULL CHECK (longitude >= -180 AND longitude <= 180),
  geo_location geography(Point, 4326) NOT NULL,
  base_delivery_fee_paise int NOT NULL DEFAULT 0 CHECK (base_delivery_fee_paise >= 0),
  per_km_fee_paise int NOT NULL DEFAULT 0 CHECK (per_km_fee_paise >= 0),
  max_delivery_radius_km numeric(5, 2) NOT NULL,
  min_order_paise int NOT NULL DEFAULT 0 CHECK (min_order_paise >= 0),
  prep_time_minutes int NOT NULL CHECK (prep_time_minutes BETWEEN 1 AND 240),
  is_accepting_orders boolean NOT NULL DEFAULT true,
  banner_image_key text,
  rating_avg numeric(3, 2) NOT NULL DEFAULT 0,
  rating_count int NOT NULL DEFAULT 0,
  search_vector tsvector NOT NULL DEFAULT ''::tsvector,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX restaurants_geo_location_gix ON restaurants USING GIST (geo_location);
CREATE INDEX restaurants_search_vector_gin ON restaurants USING GIN (search_vector);
CREATE INDEX restaurants_cuisines_gin ON restaurants USING GIN (cuisines);
CREATE INDEX restaurants_owner_id_idx ON restaurants (owner_id);

CREATE TABLE menu_categories (
  id uuid PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
  name text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);

CREATE INDEX menu_categories_restaurant_id_idx ON menu_categories (restaurant_id);

CREATE TABLE menu_items (
  id uuid PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES menu_categories (id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  price_paise int NOT NULL CHECK (price_paise >= 0),
  is_veg boolean NOT NULL DEFAULT true,
  is_available boolean NOT NULL DEFAULT true,
  image_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX menu_items_restaurant_category_idx ON menu_items (restaurant_id, category_id);

CREATE TABLE menu_variant_groups (
  id uuid PRIMARY KEY,
  item_id uuid NOT NULL REFERENCES menu_items (id) ON DELETE CASCADE,
  name text NOT NULL,
  min_select int NOT NULL CHECK (min_select >= 0),
  max_select int NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  CHECK (min_select <= max_select)
);

CREATE INDEX menu_variant_groups_item_id_idx ON menu_variant_groups (item_id);

CREATE TABLE menu_variant_options (
  id uuid PRIMARY KEY,
  group_id uuid NOT NULL REFERENCES menu_variant_groups (id) ON DELETE CASCADE,
  name text NOT NULL,
  price_delta_paise int NOT NULL DEFAULT 0,
  sort_order int NOT NULL DEFAULT 0
);

CREATE INDEX menu_variant_options_group_id_idx ON menu_variant_options (group_id);

-- migrate:down

DROP TABLE IF EXISTS menu_variant_options;
DROP TABLE IF EXISTS menu_variant_groups;
DROP TABLE IF EXISTS menu_items;
DROP TABLE IF EXISTS menu_categories;
DROP TABLE IF EXISTS restaurants;
