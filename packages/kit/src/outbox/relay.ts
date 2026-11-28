import type { Logger } from '../logging';
import { sleep } from '../runtime';

export type OutboxRelayOptions = {
  name: string;
  /**
   * Claims a batch of pending outbox rows, publishes them, marks them sent, and returns how many were delivered.
   * Implemented by each service's outbox service (a port), so the relay itself knows nothing about the database.
   */
  relayBatch: () => Promise<number>;
  logger: Logger;
  signal: AbortSignal;
  idleMs?: number;
  errorBackoffMs?: number;
};

/**
 * Poll loop for the transactional outbox. Full batches loop immediately; an empty batch sleeps for idleMs.
 * Failures back off so a broken broker does not turn the relay into a hot loop.
 */
export const runOutboxRelay = async (options: OutboxRelayOptions): Promise<void> => {
  const { name, relayBatch, signal } = options;
  const idleMs = options.idleMs ?? 1000;
  const errorBackoffMs = options.errorBackoffMs ?? 5000;
  const log = options.logger.child({ relay: name });

  log.info('relay started');
  while (!signal.aborted) {
    let delivered: number;
    try {
      delivered = await relayBatch();
    } catch (err) {
      log.error('relay batch failed; backing off', { error: err });
      await sleep(errorBackoffMs, signal);
      continue;
    }
    if (delivered === 0) await sleep(idleMs, signal);
  }
  log.info('relay stopped');
};
