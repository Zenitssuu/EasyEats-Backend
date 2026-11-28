import { runOutboxRelay, type OutboxRelayOptions } from '@easyeats/kit/outbox';
import type { OutboxServicePort } from '../../../../core/ports/inbound/outbox.port';
import type { LoggerPort } from '../../../../core/ports/outbound/logger.port';

const asKitLogger = (logger: LoggerPort): OutboxRelayOptions['logger'] => {
  const wrap = (inner: LoggerPort): OutboxRelayOptions['logger'] => ({
    debug: () => undefined,
    info: (message, fields) => inner.info(message, fields),
    warn: (message, fields) => inner.warn(message, fields),
    error: (message, fields) => inner.error(message, fields),
    child: (fields) => wrap(inner.child(fields)),
  });
  return wrap(logger);
};

export const startOutboxRelay = ({
  outbox,
  logger,
  signal,
  idleMs,
}: {
  outbox: OutboxServicePort;
  logger: LoggerPort;
  signal: AbortSignal;
  idleMs?: number;
}): Promise<void> =>
  runOutboxRelay({
    name: 'payment-outbox',
    relayBatch: () => outbox.relayBatch(),
    logger: asKitLogger(logger),
    signal,
    ...(idleMs !== undefined ? { idleMs } : {}),
  });
