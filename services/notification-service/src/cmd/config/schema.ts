import { z } from 'zod';

export const configSchema = z
  .object({
    service: z.object({
      name: z.literal('notification-service'),
      port: z.coerce.number().int().positive().default(3005),
    }),
    logLevel: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    database: z.object({
      url: z.string().min(1),
    }),
    sqs: z.object({
      region: z.string().min(1),
      endpoint: z.string().url().optional(),
      queueUrl: z.string().url(),
    }),
    email: z.object({
      from: z.string().email(),
      transport: z.enum(['ses', 'smtp']),
      ses: z
        .object({
          region: z.string().min(1),
        })
        .optional(),
      smtp: z
        .object({
          host: z.string().min(1),
          port: z.coerce.number().int().positive(),
        })
        .optional(),
    }),
    tracing: z
      .object({
        otlpEndpoint: z.string().url().optional(),
      })
      .default(() => ({})),
  })
  .superRefine((cfg, ctx) => {
    if (cfg.email.transport === 'ses' && !cfg.email.ses) {
      ctx.addIssue({
        code: 'custom',
        path: ['email', 'ses'],
        message: 'email.ses is required when transport is ses',
      });
    }
    if (cfg.email.transport === 'smtp' && !cfg.email.smtp) {
      ctx.addIssue({
        code: 'custom',
        path: ['email', 'smtp'],
        message: 'email.smtp is required when transport is smtp',
      });
    }
  });

export type Config = z.infer<typeof configSchema>;
