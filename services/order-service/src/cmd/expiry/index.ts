import type { Config } from '../config/schema';
import { createExpiryContainer } from './container';

export const init = async ({ config }: { config: Config }): Promise<void> => {
  const { start, shutdown } = createExpiryContainer(config);
  const controller = new AbortController();

  console.info('order expiry loop starting');

  const stop = async (signal: string): Promise<void> => {
    console.info(`${signal} received, shutting down expiry`);
    controller.abort();
    await shutdown();
    process.exit(0);
  };

  process.on('SIGTERM', () => void stop('SIGTERM'));
  process.on('SIGINT', () => void stop('SIGINT'));

  await start(controller.signal);
};
