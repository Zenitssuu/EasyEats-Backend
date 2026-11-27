import type { OrderContact } from './order-contact.domain';

export type TemplateKey =
  | 'WELCOME'
  | 'ORDER_CONFIRMED'
  | 'ORDER_ACCEPTED'
  | 'ORDER_PREPARING'
  | 'ORDER_OUT_FOR_DELIVERY'
  | 'ORDER_DELIVERED'
  | 'ORDER_REJECTED'
  | 'ORDER_CANCELLED'
  | 'ORDER_REFUNDED';

export type NotificationPlan = {
  templateKey: TemplateKey;
  recipientEmail: string;
  data: Record<string, string | number>;
  sourceEventId: string;
};

export type NeedsContact = {
  needsContact: string;
  templateKey: 'ORDER_REFUNDED';
  amountPaise: number;
  sourceEventId: string;
};

export type PlanFromEventResult =
  | { kind: 'send'; plan: NotificationPlan }
  | { kind: 'needsContact'; value: NeedsContact }
  | { kind: 'projectContact'; contact: OrderContact }
  | { kind: 'ignore' };

const STATUS_TEMPLATE: Record<
  'ACCEPTED' | 'PREPARING' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'REJECTED' | 'CANCELLED',
  TemplateKey
> = {
  ACCEPTED: 'ORDER_ACCEPTED',
  PREPARING: 'ORDER_PREPARING',
  OUT_FOR_DELIVERY: 'ORDER_OUT_FOR_DELIVERY',
  DELIVERED: 'ORDER_DELIVERED',
  REJECTED: 'ORDER_REJECTED',
  CANCELLED: 'ORDER_CANCELLED',
};

type Envelope = { id: string; type: string; data: unknown };

const asRecord = (data: unknown): Record<string, unknown> | null =>
  typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : null;

/** Dispatch table: pure decision logic, no IO. Refunds need a contact lookup resolved by the service. */
export const planFromEvent = (envelope: Envelope): PlanFromEventResult => {
  const data = asRecord(envelope.data);
  if (!data) return { kind: 'ignore' };

  switch (envelope.type) {
    case 'user.registered.v1': {
      const email = data['email'];
      if (typeof email !== 'string') return { kind: 'ignore' };
      const fullName = data['fullName'];
      return {
        kind: 'send',
        plan: {
          templateKey: 'WELCOME',
          recipientEmail: email,
          data: {
            fullName: typeof fullName === 'string' && fullName.length > 0 ? fullName : 'there',
          },
          sourceEventId: envelope.id,
        },
      };
    }
    case 'order.placed.v1': {
      const orderId = data['orderId'];
      const customerId = data['customerId'];
      const customerEmail = data['customerEmail'];
      const customerName = data['customerName'];
      if (
        typeof orderId !== 'string' ||
        typeof customerId !== 'string' ||
        typeof customerEmail !== 'string' ||
        typeof customerName !== 'string'
      ) {
        return { kind: 'ignore' };
      }
      return {
        kind: 'projectContact',
        contact: { orderId, customerId, customerEmail, customerName },
      };
    }
    case 'order.confirmed.v1': {
      const customerEmail = data['customerEmail'];
      const customerName = data['customerName'];
      const orderId = data['orderId'];
      const totalPaise = data['totalPaise'];
      if (
        typeof customerEmail !== 'string' ||
        typeof customerName !== 'string' ||
        typeof orderId !== 'string' ||
        typeof totalPaise !== 'number'
      ) {
        return { kind: 'ignore' };
      }
      return {
        kind: 'send',
        plan: {
          templateKey: 'ORDER_CONFIRMED',
          recipientEmail: customerEmail,
          data: { customerName, orderId, totalPaise },
          sourceEventId: envelope.id,
        },
      };
    }
    case 'order.status_changed.v1': {
      const customerEmail = data['customerEmail'];
      const customerName = data['customerName'];
      const orderId = data['orderId'];
      const status = data['status'];
      if (
        typeof customerEmail !== 'string' ||
        typeof customerName !== 'string' ||
        typeof orderId !== 'string' ||
        typeof status !== 'string' ||
        !(status in STATUS_TEMPLATE)
      ) {
        return { kind: 'ignore' };
      }
      return {
        kind: 'send',
        plan: {
          templateKey: STATUS_TEMPLATE[status as keyof typeof STATUS_TEMPLATE],
          recipientEmail: customerEmail,
          data: { customerName, orderId, status },
          sourceEventId: envelope.id,
        },
      };
    }
    case 'payment.refunded.v1': {
      const orderId = data['orderId'];
      const amountPaise = data['amountPaise'];
      if (typeof orderId !== 'string' || typeof amountPaise !== 'number') return { kind: 'ignore' };
      return {
        kind: 'needsContact',
        value: {
          needsContact: orderId,
          templateKey: 'ORDER_REFUNDED',
          amountPaise,
          sourceEventId: envelope.id,
        },
      };
    }
    case 'payment.succeeded.v1':
    case 'payment.failed.v1':
    default:
      return { kind: 'ignore' };
  }
};

/** Convenience wrapper: returns a send plan or null when no immediate email is planned. */
export const planNotifications = (envelope: Envelope): NotificationPlan | null => {
  const result = planFromEvent(envelope);
  return result.kind === 'send' ? result.plan : null;
};
