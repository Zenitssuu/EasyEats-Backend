import { z } from 'zod';

export const CheckoutBody = z.object({
  orderId: z.uuid(),
});
export type CheckoutBody = z.infer<typeof CheckoutBody>;
