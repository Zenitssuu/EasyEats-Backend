-- migrate:up

CREATE TABLE orders (
  id uuid PRIMARY KEY,
  customer_id text NOT NULL,
  customer_email text NOT NULL,
  customer_name text NOT NULL,
  restaurant_id uuid NOT NULL,
  owner_id text NOT NULL,
  idempotency_key text NOT NULL,
  request_hash text NOT NULL,
  status text NOT NULL CHECK (status IN (
    'AWAITING_PAYMENT',
    'PAYMENT_FAILED',
    'EXPIRED',
    'CONFIRMED',
    'ACCEPTED',
    'PREPARING',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'REJECTED',
    'CANCELLED',
    'CANCELLED_REFUND_PENDING',
    'REFUNDED'
  )),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  subtotal_paise int NOT NULL CHECK (subtotal_paise >= 0),
  delivery_fee_paise int NOT NULL CHECK (delivery_fee_paise >= 0),
  tax_paise int NOT NULL CHECK (tax_paise >= 0),
  total_paise int NOT NULL CHECK (total_paise >= 0),
  delivery_address jsonb NOT NULL,
  restaurant_snapshot jsonb NOT NULL,
  payment_id uuid,
  cancellation_reason text,
  placed_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  version int NOT NULL DEFAULT 1,
  UNIQUE (customer_id, idempotency_key)
);

CREATE INDEX orders_customer_placed_idx ON orders (customer_id, placed_at DESC, id);
CREATE INDEX orders_restaurant_status_placed_idx ON orders (restaurant_id, status, placed_at DESC);
CREATE INDEX orders_status_placed_idx ON orders (status, placed_at);
CREATE INDEX orders_owner_id_idx ON orders (owner_id);

CREATE TABLE order_items (
  id uuid PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  menu_item_id uuid NOT NULL,
  name text NOT NULL,
  unit_price_paise int NOT NULL CHECK (unit_price_paise >= 0),
  quantity int NOT NULL CHECK (quantity >= 1),
  line_total_paise int NOT NULL CHECK (line_total_paise >= 0),
  variant_option_ids text[] NOT NULL DEFAULT '{}'
);

CREATE INDEX order_items_order_id_idx ON order_items (order_id);

CREATE TABLE order_status_history (
  id uuid PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  actor text NOT NULL,
  reason text,
  created_at timestamptz NOT NULL
);

CREATE INDEX order_status_history_order_id_idx ON order_status_history (order_id);

CREATE TABLE outbox_events (
  id uuid PRIMARY KEY,
  aggregate_type text NOT NULL,
  aggregate_id text NOT NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  occurred_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PROCESSING', 'PUBLISHED', 'FAILED')),
  attempts int NOT NULL DEFAULT 0,
  available_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz,
  last_error text,
  published_at timestamptz
);

CREATE INDEX outbox_events_status_available_idx ON outbox_events (status, available_at);

CREATE TABLE inbox_messages (
  consumer text NOT NULL,
  message_id text NOT NULL,
  processed_at timestamptz NOT NULL,
  PRIMARY KEY (consumer, message_id)
);

-- migrate:down

DROP TABLE IF EXISTS inbox_messages;
DROP TABLE IF EXISTS outbox_events;
DROP TABLE IF EXISTS order_status_history;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
