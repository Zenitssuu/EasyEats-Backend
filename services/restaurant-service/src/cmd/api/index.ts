import type { Config } from '../config/schema';
import { createApiContainer } from './container';

export const init = async ({ config }: { config: Config }): Promise<void> => {
  const { app, shutdown } = await createApiContainer(config);

  app.listen(config.service.port);
  console.info(`api listening on :${config.service.port}`);

  const stop = async (signal: string): Promise<void> => {
    console.info(`${signal} received, shutting down`);
    await app.stop();
    await shutdown();
    process.exit(0);
  };

  process.on('SIGTERM', () => void stop('SIGTERM'));
  process.on('SIGINT', () => void stop('SIGINT'));
};
