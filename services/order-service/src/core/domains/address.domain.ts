import { z } from 'zod';
import { ValidationError } from './errors';

export const DeliveryAddressSchema = z.object({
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

export type DeliveryAddress = z.infer<typeof DeliveryAddressSchema>;

export const parseDeliveryAddress = (input: unknown): DeliveryAddress => {
  const parsed = DeliveryAddressSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? 'invalid delivery address');
  }
  return parsed.data;
};
