-- migrate:up

CREATE TABLE users (
  id uuid PRIMARY KEY,
  external_subject text NOT NULL UNIQUE,
  email text NOT NULL,
  full_name text,
  phone text,
  roles text[] NOT NULL DEFAULT '{CUSTOMER}',
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX users_email_lower_uidx ON users (lower(email));

CREATE TABLE user_addresses (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  label text NOT NULL CHECK (label IN ('HOME', 'WORK', 'OTHER')),
  line1 text NOT NULL,
  line2 text,
  city text NOT NULL,
  state text,
  postal_code text NOT NULL,
  country text NOT NULL DEFAULT 'IN',
  latitude double precision,
  longitude double precision,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX user_addresses_one_default_uidx ON user_addresses (user_id) WHERE is_default;
CREATE INDEX user_addresses_user_id_idx ON user_addresses (user_id);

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

-- migrate:down

DROP TABLE IF EXISTS outbox_events;
DROP TABLE IF EXISTS user_addresses;
DROP TABLE IF EXISTS users;
