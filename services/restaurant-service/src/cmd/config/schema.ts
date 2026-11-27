import { z } from 'zod';

export const configSchema = z.object({
  service: z.object({
    name: z.literal('restaurant-service'),
    port: z.coerce.number().int().positive().default(3002),
  }),
  grpc: z
    .object({
      port: z.coerce.number().int().positive().default(50052),
    })
    .default(() => ({ port: 50052 })),
  logLevel: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  database: z.object({
    url: z.string().min(1),
  }),
  redis: z.object({
    url: z.string().min(1),
  }),
  auth: z.object({
    jwksUrl: z.string().url(),
    issuer: z.string().min(1),
    audience: z.string().min(1),
  }),
  s3: z.object({
    region: z.string().min(1),
    bucket: z.string().min(1),
    endpoint: z.string().url().optional(),
    publicBaseUrl: z.string().url(),
  }),
  pricing: z
    .object({
      taxBps: z.coerce.number().int().nonnegative().default(500),
      avgSpeedKmh: z.coerce.number().positive().default(25),
    })
    .default(() => ({ taxBps: 500, avgSpeedKmh: 25 })),
  cache: z
    .object({
      menuTtlSeconds: z.coerce.number().int().positive().default(300),
      searchTtlSeconds: z.coerce.number().int().positive().default(60),
    })
    .default(() => ({ menuTtlSeconds: 300, searchTtlSeconds: 60 })),
  tracing: z
    .object({
      otlpEndpoint: z.string().url().optional(),
    })
    .default(() => ({})),
});

export type Config = z.infer<typeof configSchema>;
