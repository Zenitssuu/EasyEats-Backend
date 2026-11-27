import { pgTable, primaryKey, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';

export const inboxMessages = pgTable(
  'inbox_messages',
  {
    consumer: text('consumer').notNull(),
    messageId: text('message_id').notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.consumer, t.messageId] })]
);

export const notificationDeliveries = pgTable(
  'notification_deliveries',
  {
    id: uuid('id').primaryKey(),
    sourceEventId: text('source_event_id').notNull(),
    templateKey: text('template_key').notNull(),
    recipientEmail: text('recipient_email').notNull(),
    status: text('status').notNull().default('SENT'),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [unique().on(t.sourceEventId, t.templateKey, t.recipientEmail)]
);

export const orderContacts = pgTable('order_contacts', {
  orderId: uuid('order_id').primaryKey(),
  customerId: text('customer_id').notNull(),
  customerEmail: text('customer_email').notNull(),
  customerName: text('customer_name').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
});
