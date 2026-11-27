import { z } from 'zod';

export const OwnerStatusBody = z.object({
  status: z.enum(['ACCEPTED', 'REJECTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED']),
});

export const ListOwnerOrdersQuery = z.object({
  status: z
    .enum([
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
      'REFUNDED',
    ])
    .optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(50).optional(),
});
