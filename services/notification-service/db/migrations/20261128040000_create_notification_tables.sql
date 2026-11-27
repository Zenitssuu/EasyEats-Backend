-- migrate:up

CREATE TABLE inbox_messages (
  consumer text NOT NULL,
  message_id text NOT NULL,
  processed_at timestamptz NOT NULL,
  PRIMARY KEY (consumer, message_id)
);

CREATE TABLE notification_deliveries (
  id uuid PRIMARY KEY,
  source_event_id text NOT NULL,
  template_key text NOT NULL,
  recipient_email text NOT NULL,
  status text NOT NULL DEFAULT 'SENT' CHECK (status IN ('SENT')),
  sent_at timestamptz NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE (source_event_id, template_key, recipient_email)
);

CREATE TABLE order_contacts (
  order_id uuid PRIMARY KEY,
  customer_id text NOT NULL,
  customer_email text NOT NULL,
  customer_name text NOT NULL,
  updated_at timestamptz NOT NULL
);

-- migrate:down

DROP TABLE IF EXISTS order_contacts;
DROP TABLE IF EXISTS notification_deliveries;
DROP TABLE IF EXISTS inbox_messages;
