import { z } from 'zod';

export const UpdateProfileBody = z.object({
  fullName: z.string().trim().min(1).max(100).nullable().optional(),
  phone: z.string().nullable().optional(),
});

export const GrantRoleBody = z.object({
  role: z.enum(['CUSTOMER', 'RESTAURANT_OWNER', 'ADMIN']),
});
