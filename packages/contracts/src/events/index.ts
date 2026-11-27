import { z } from 'zod';

/**
 * Versioned domain-event contracts. Every event is published by a service's outbox relay to one SNS topic
 * (topicFor) and consumed by the SQS queues subscribed to it. Producers may only add optional fields to v1;
 * anything breaking gets a new `.v2` type. Consumers parse with these schemas before touching a use case.
 */

export const EventEnvelope = z.object({
  id: z.uuid(),
  type: z.string(),
  occurredAt: z.iso.datetime(),
  source: z.string(),
  data: z.unknown(),
});
export type EventEnvelope = z.infer<typeof EventEnvelope>;

const Paise = z.number().int().nonnegative();

export const UserRegisteredV1 = z.object({
  userId: z.uuid(),
  email: z.email(),
  fullName: z.string().nullable(),
});

export const OrderPlacedV1 = z.object({
  orderId: z.uuid(),
  customerId: z.string().min(1),
  customerEmail: z.email(),
  customerName: z.string(),
  restaurantId: z.uuid(),
  currency: z.literal('INR'),
  totalPaise: Paise,
});

export const OrderConfirmedV1 = z.object({
  orderId: z.uuid(),
  customerId: z.string().min(1),
  customerEmail: z.email(),
  customerName: z.string(),
  restaurantId: z.uuid(),
  totalPaise: Paise,
});

export const OrderStatusChangedV1 = z.object({
  orderId: z.uuid(),
  customerId: z.string().min(1),
  customerEmail: z.email(),
  customerName: z.string(),
  restaurantId: z.uuid(),
  status: z.enum(['ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'REJECTED', 'CANCELLED']),
});

export const OrderRefundRequestedV1 = z.object({
  orderId: z.uuid(),
  paymentId: z.uuid(),
  amountPaise: Paise,
  reason: z.string(),
});

export const PaymentSucceededV1 = z.object({
  paymentId: z.uuid(),
  orderId: z.uuid(),
  amountPaise: Paise,
  providerReference: z.string(),
});

export const PaymentFailedV1 = z.object({
  paymentId: z.uuid(),
  orderId: z.uuid(),
  reason: z.string(),
});

export const PaymentRefundedV1 = z.object({
  paymentId: z.uuid(),
  orderId: z.uuid(),
  refundId: z.uuid(),
  amountPaise: Paise,
});

export const eventSchemas = {
  'user.registered.v1': UserRegisteredV1,
  'order.placed.v1': OrderPlacedV1,
  'order.confirmed.v1': OrderConfirmedV1,
  'order.status_changed.v1': OrderStatusChangedV1,
  'order.refund_requested.v1': OrderRefundRequestedV1,
  'payment.succeeded.v1': PaymentSucceededV1,
  'payment.failed.v1': PaymentFailedV1,
  'payment.refunded.v1': PaymentRefundedV1,
} as const;

export type EventType = keyof typeof eventSchemas;
export type EventData<T extends EventType> = z.infer<(typeof eventSchemas)[T]>;

export const isEventType = (value: string): value is EventType => value in eventSchemas;

/** Topic per aggregate: producers publish to it, and each consumer queue subscribes to the topics it needs. */
export const topicFor = (type: EventType): 'user-events' | 'order-events' | 'payment-events' => {
  if (type.startsWith('user.')) return 'user-events';
  if (type.startsWith('order.')) return 'order-events';
  return 'payment-events';
};

/** Parses an envelope and its payload in one step; a malformed event is rejected before any use case runs. */
export const parseEvent = <T extends EventType>(
  type: T,
  raw: unknown
): { id: string; occurredAt: string; data: EventData<T> } => {
  const envelope = EventEnvelope.parse(raw);
  if (envelope.type !== type) throw new Error(`expected event ${type}, received ${envelope.type}`);
  const data = eventSchemas[type].parse(envelope.data) as EventData<T>;
  return { id: envelope.id, occurredAt: envelope.occurredAt, data };
};
