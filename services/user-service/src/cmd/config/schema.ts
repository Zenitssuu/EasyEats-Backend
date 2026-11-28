import { z } from 'zod';

export const configSchema = z.object({
  service: z.object({
    name: z.literal('user-service'),
    port: z.coerce.number().int().positive().default(3001),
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
});

export type Config = z.infer<typeof configSchema>;
