-- migrate:up

CREATE TABLE payments (
  id uuid PRIMARY KEY,
  order_id uuid NOT NULL UNIQUE,
  customer_id text NOT NULL,
  provider text NOT NULL CHECK (provider IN ('STRIPE', 'RAZORPAY')),
  provider_session_id text,
  provider_payment_ref text,
  provider_refund_id text,
  amount_paise int NOT NULL CHECK (amount_paise > 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  status text NOT NULL CHECK (status IN (
    'INITIATED',
    'SUCCEEDED',
    'FAILED',
    'REFUND_INITIATED',
    'REFUNDED'
  )),
  checkout_url text,
  failure_reason text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  version int NOT NULL DEFAULT 1
);

CREATE UNIQUE INDEX payments_provider_session_uidx
  ON payments (provider, provider_session_id)
  WHERE provider_session_id IS NOT NULL;

CREATE INDEX payments_customer_created_idx ON payments (customer_id, created_at DESC);

CREATE TABLE refunds (
  id uuid PRIMARY KEY,
  payment_id uuid NOT NULL REFERENCES payments (id),
  order_id uuid NOT NULL,
  amount_paise int NOT NULL CHECK (amount_paise > 0),
  provider_refund_id text,
  reason text,
  status text NOT NULL CHECK (status IN ('REQUESTED', 'SUCCEEDED', 'PENDING')),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);

CREATE INDEX refunds_payment_id_idx ON refunds (payment_id);

CREATE TABLE webhook_inbox (
  provider text NOT NULL,
  provider_event_id text NOT NULL,
  event_kind text NOT NULL,
  payload text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, provider_event_id)
);

CREATE TABLE inbox_messages (
  consumer text NOT NULL,
  message_id text NOT NULL,
  processed_at timestamptz NOT NULL,
  PRIMARY KEY (consumer, message_id)
);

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
DROP TABLE IF EXISTS inbox_messages;
DROP TABLE IF EXISTS webhook_inbox;
DROP TABLE IF EXISTS refunds;
DROP TABLE IF EXISTS payments;
