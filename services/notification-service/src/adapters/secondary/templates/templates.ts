import type { TemplateKey } from '../../../core/domains/notification.domain';
import { escapeHtml, renderLayout } from './layout';

const formatInr = (paise: number): string =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(paise / 100);

const asString = (data: Record<string, string | number>, key: string, fallback = ''): string => {
  const value = data[key];
  return value === undefined ? fallback : String(value);
};

const asPaise = (data: Record<string, string | number>, key: string): number => {
  const value = data[key];
  return typeof value === 'number' ? value : Number(value) || 0;
};

type TemplateDef = {
  subject: (data: Record<string, string | number>) => string;
  render: (data: Record<string, string | number>) => { html: string; text: string };
};

export const templates: Record<TemplateKey, TemplateDef> = {
  WELCOME: {
    subject: () => 'Welcome to EasyEats!',
    render: (data) => {
      const fullName = asString(data, 'fullName', 'there');
      const html = renderLayout({
        title: 'Welcome to EasyEats!',
        preheader: 'Your culinary adventure starts now.',
        heading: 'Welcome to the family!',
        bodyHtml: `<p style="margin: 0 0 20px 0;">Hi ${escapeHtml(fullName)},</p>
<p style="margin: 0;">We're absolutely thrilled you've joined EasyEats! You're now part of a community that loves discovering delicious food from the best local restaurants, all in one place.</p>
<p style="margin: 15px 0 0 0;">Happy eating,<br>The EasyEats Team</p>`,
      });
      const text = `Hi ${fullName},\n\nWelcome to EasyEats! We're thrilled you've joined.\n\nHappy eating,\nThe EasyEats Team`;
      return { html, text };
    },
  },
  ORDER_CONFIRMED: {
    subject: (data) => `Order confirmed #${asString(data, 'orderId')}`,
    render: (data) => {
      const customerName = asString(data, 'customerName');
      const orderId = asString(data, 'orderId');
      const total = formatInr(asPaise(data, 'totalPaise'));
      const html = renderLayout({
        title: 'Your EasyEats Order is Confirmed!',
        preheader: 'Great choice! Your delicious meal is on its way.',
        heading: `Thanks for your order, ${customerName}!`,
        bodyHtml: `<p style="margin: 0 0 20px 0;">Your order has been confirmed and the restaurant is preparing your meal.</p>
<p style="margin: 0;"><strong>Order ID:</strong> #${escapeHtml(orderId)}</p>
<p style="margin: 10px 0 0 0;"><strong>Total:</strong> ${escapeHtml(total)}</p>`,
      });
      const text = `Thanks for your order, ${customerName}!\n\nOrder ID: #${orderId}\nTotal: ${total}\n\nYour order has been confirmed.`;
      return { html, text };
    },
  },
  ORDER_ACCEPTED: {
    subject: (data) => `Order accepted #${asString(data, 'orderId')}`,
    render: (data) => statusTemplate(data, 'accepted', 'The restaurant has accepted your order.'),
  },
  ORDER_PREPARING: {
    subject: (data) => `Order preparing #${asString(data, 'orderId')}`,
    render: (data) => statusTemplate(data, 'being prepared', 'The restaurant is preparing your meal.'),
  },
  ORDER_OUT_FOR_DELIVERY: {
    subject: (data) => `Order out for delivery #${asString(data, 'orderId')}`,
    render: (data) => statusTemplate(data, 'out for delivery', 'Your order is on its way.'),
  },
  ORDER_DELIVERED: {
    subject: (data) => `Order delivered #${asString(data, 'orderId')}`,
    render: (data) => statusTemplate(data, 'delivered', 'Your order has been delivered. Enjoy!'),
  },
  ORDER_REJECTED: {
    subject: (data) => `Order rejected #${asString(data, 'orderId')}`,
    render: (data) => statusTemplate(data, 'rejected', 'Unfortunately the restaurant could not accept your order.'),
  },
  ORDER_CANCELLED: {
    subject: (data) => `Order cancelled #${asString(data, 'orderId')}`,
    render: (data) => statusTemplate(data, 'cancelled', 'Your order has been cancelled.'),
  },
  ORDER_REFUNDED: {
    subject: (data) => `Refund processed #${asString(data, 'orderId')}`,
    render: (data) => {
      const customerName = asString(data, 'customerName');
      const orderId = asString(data, 'orderId');
      const amount = formatInr(asPaise(data, 'amountPaise'));
      const html = renderLayout({
        title: 'Refund processed',
        preheader: 'Your EasyEats refund has been processed.',
        heading: 'Refund processed',
        bodyHtml: `<p style="margin: 0 0 20px 0;">Hi ${escapeHtml(customerName)},</p>
<p style="margin: 0;">We've processed a refund of <strong>${escapeHtml(amount)}</strong> for order #${escapeHtml(orderId)}.</p>`,
      });
      const text = `Hi ${customerName},\n\nWe've processed a refund of ${amount} for order #${orderId}.`;
      return { html, text };
    },
  },
};

const statusTemplate = (
  data: Record<string, string | number>,
  statusLabel: string,
  message: string
): { html: string; text: string } => {
  const customerName = asString(data, 'customerName');
  const orderId = asString(data, 'orderId');
  const html = renderLayout({
    title: `Order ${statusLabel}`,
    preheader: message,
    heading: `Order ${statusLabel}`,
    bodyHtml: `<p style="margin: 0 0 20px 0;">Hi ${escapeHtml(customerName)},</p>
<p style="margin: 0;">${escapeHtml(message)}</p>
<p style="margin: 10px 0 0 0;"><strong>Order ID:</strong> #${escapeHtml(orderId)}</p>`,
  });
  const text = `Hi ${customerName},\n\n${message}\n\nOrder ID: #${orderId}`;
  return { html, text };
};
