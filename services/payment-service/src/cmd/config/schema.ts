import { z } from 'zod';

const PaymentProvider = z.enum(['STRIPE', 'RAZORPAY']);

export const configSchema = z
  .object({
    service: z.object({
      name: z.literal('payment-service'),
      port: z.coerce.number().int().positive().default(3004),
    }),
    logLevel: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    database: z.object({
      url: z.string().min(1),
    }),
    auth: z.object({
      jwksUrl: z.string().url(),
      issuer: z.string().min(1),
      audience: z.string().min(1),
    }),
    sns: z.object({
      region: z.string().min(1),
      accountId: z.string().min(1),
      endpoint: z.string().url().optional(),
    }),
    sqs: z.object({
      region: z.string().min(1),
      endpoint: z.string().url().optional(),
      orderEventsQueueUrl: z.string().url(),
    }),
    checkout: z.object({
      successUrl: z.string().url(),
      cancelUrl: z.string().url(),
    }),
    providers: z.object({
      activeProviders: z.array(PaymentProvider).min(1),
      stripe: z
        .object({
          secretKey: z.string().min(1),
          webhookSecret: z.string().min(1),
        })
        .optional(),
      razorpay: z
        .object({
          keyId: z.string().min(1),
          keySecret: z.string().min(1),
          webhookSecret: z.string().min(1),
        })
        .optional(),
    }),
    tracing: z
      .object({
        otlpEndpoint: z.string().url().optional(),
      })
      .default(() => ({})),
    outbox: z
      .object({
        batchSize: z.coerce.number().int().positive().default(50),
        leaseSeconds: z.coerce.number().int().positive().default(30),
        maxAttempts: z.coerce.number().int().positive().default(10),
        idleMs: z.coerce.number().int().positive().default(1000),
      })
      .default(() => ({
        batchSize: 50,
        leaseSeconds: 30,
        maxAttempts: 10,
        idleMs: 1000,
      })),
  })
  .superRefine((cfg, ctx) => {
    for (const provider of cfg.providers.activeProviders) {
      if (provider === 'STRIPE' && !cfg.providers.stripe) {
        ctx.addIssue({
          code: 'custom',
          path: ['providers', 'stripe'],
          message: 'stripe credentials required when STRIPE is an active provider',
        });
      }
      if (provider === 'RAZORPAY' && !cfg.providers.razorpay) {
        ctx.addIssue({
          code: 'custom',
          path: ['providers', 'razorpay'],
          message: 'razorpay credentials required when RAZORPAY is an active provider',
        });
      }
    }
  });

export type Config = z.infer<typeof configSchema>;
