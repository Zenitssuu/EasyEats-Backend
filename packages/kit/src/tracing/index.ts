import { trace, type Tracer } from '@opentelemetry/api';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-base';
import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';

export type TracingOptions = {
  serviceName: string;
  /** OTLP HTTP base URL, e.g. http://localhost:4318. Omit to keep spans in-process (no export). */
  otlpEndpoint?: string;
};

export type TracingHandle = { shutdown: () => Promise<void> };

/** Called once from src/cmd/<program>/index.ts before any service code runs. */
export const initTracing = ({ serviceName, otlpEndpoint }: TracingOptions): TracingHandle => {
  const spanProcessors = otlpEndpoint
    ? [new BatchSpanProcessor(new OTLPTraceExporter({ url: `${otlpEndpoint.replace(/\/$/, '')}/v1/traces` }))]
    : [];

  const provider = new NodeTracerProvider({
    resource: resourceFromAttributes({ [ATTR_SERVICE_NAME]: serviceName }),
    spanProcessors,
  });
  provider.register();

  return { shutdown: () => provider.shutdown() };
};

export const getTracer = (name: string): Tracer => trace.getTracer(name);
