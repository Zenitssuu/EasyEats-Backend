import { z } from 'zod';

export const DeliveryAddressBody = z.object({
  line1: z.string().trim().min(1).max(200),
  line2: z.string().trim().min(1).max(200).optional(),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100).optional(),
  postalCode: z.string().regex(/^\d{6}$/, 'postalCode must be a 6-digit Indian PIN'),
  country: z.literal('IN').default('IN'),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  contactName: z.string().trim().min(1).max(100),
  contactPhone: z.string().regex(/^\d{10}$/, 'contactPhone must be a 10-digit number'),
  contactEmail: z.email(),
});

export const PlaceOrderBody = z.object({
  restaurantId: z.uuid(),
  lines: z
    .array(
      z.object({
        menuItemId: z.uuid(),
        quantity: z.number().int().min(1).max(20),
        variantOptionIds: z.array(z.string()).max(20).default([]),
      })
    )
    .min(1)
    .max(50),
  deliveryAddress: DeliveryAddressBody,
});

export const CancelOrderBody = z.object({
  reason: z.string().trim().min(1).max(500),
});

export const ListOrdersQuery = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(50).optional(),
});
