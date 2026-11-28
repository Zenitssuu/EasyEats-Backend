import type { Config } from '../config/schema';
import { createConsumerContainer } from './container';

export const init = async ({ config }: { config: Config }): Promise<void> => {
  const { start, shutdown } = createConsumerContainer(config);
  const controller = new AbortController();

  console.info('notification-events consumer starting');

  const stop = async (signal: string): Promise<void> => {
    console.info(`${signal} received, shutting down consumer`);
    controller.abort();
    await shutdown();
    process.exit(0);
  };

  process.on('SIGTERM', () => void stop('SIGTERM'));
  process.on('SIGINT', () => void stop('SIGINT'));

  await start(controller.signal);
};
