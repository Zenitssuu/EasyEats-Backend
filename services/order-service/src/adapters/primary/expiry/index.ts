import { sleep } from '@easyeats/kit/runtime';
import type { OrderExpiryServicePort } from '../../../core/ports/inbound/expiry.port';
import type { LoggerPort } from '../../../core/ports/outbound/logger.port';

export const startExpiryLoop = async ({
  expiry,
  logger,
  signal,
  intervalSeconds,
}: {
  expiry: OrderExpiryServicePort;
  logger: LoggerPort;
  signal: AbortSignal;
  intervalSeconds: number;
}): Promise<void> => {
  const log = logger.child({ loop: 'order-expiry' });
  log.info('expiry loop starting', { intervalSeconds });

  while (!signal.aborted) {
    try {
      const count = await expiry.expireStale();
      if (count > 0) log.info('expiry tick complete', { count });
    } catch (err) {
      log.error('expiry tick failed', { error: err });
    }
    await sleep(intervalSeconds * 1000, signal);
  }

  log.info('expiry loop stopped');
};
