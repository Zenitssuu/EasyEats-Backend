import { z } from 'zod';

export const SearchNearbyQuery = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce.number().min(1).max(50).default(5),
  text: z.string().trim().min(1).max(100).optional(),
  cuisine: z.string().trim().min(1).max(40).optional(),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

export const QuoteCartBody = z.object({
  lines: z
    .array(
      z.object({
        menuItemId: z.string().uuid(),
        quantity: z.number().int().min(1).max(20),
        variantOptionIds: z.array(z.string().uuid()).default([]),
      })
    )
    .min(1),
  deliveryLatitude: z.number().min(-90).max(90),
  deliveryLongitude: z.number().min(-180).max(180),
});
