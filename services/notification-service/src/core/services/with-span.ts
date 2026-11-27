import { SpanStatusCode, trace, type Attributes } from '@opentelemetry/api';

export const withSpan = <T>(name: string, attributes: Attributes, fn: () => Promise<T>): Promise<T> =>
  trace.getTracer('notification-service').startActiveSpan(name, { attributes }, async (span) => {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof Error) span.recordException(err);
      span.setStatus({ code: SpanStatusCode.ERROR });
      throw err;
    } finally {
      span.end();
    }
  });
