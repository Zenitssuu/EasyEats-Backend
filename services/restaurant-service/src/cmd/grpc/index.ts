import { connectNodeAdapter } from '@connectrpc/connect-node';
import http2 from 'node:http2';
import type { Config } from '../config/schema';
import { createGrpcContainer } from './container';

export const init = async ({ config }: { config: Config }): Promise<void> => {
  const { routes, shutdown } = await createGrpcContainer(config);
  const handler = connectNodeAdapter({ routes });
  const server = http2.createServer(handler);

  server.listen(config.grpc.port, () => {
    console.info(`grpc listening on :${config.grpc.port}`);
  });

  const stop = async (signal: string): Promise<void> => {
    console.info(`${signal} received, shutting down`);
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    await shutdown();
    process.exit(0);
  };

  process.on('SIGTERM', () => void stop('SIGTERM'));
  process.on('SIGINT', () => void stop('SIGINT'));
};
