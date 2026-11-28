import { createClient, type RedisClientType } from 'redis';
import type { CachePort } from '../../../core/ports/outbound/cache.port';
import type { LoggerPort } from '../../../core/ports/outbound/logger.port';

export type RedisHandle = {
  client: RedisClientType;
  connect: () => Promise<void>;
  close: () => Promise<void>;
};

export const createRedis = (url: string): RedisHandle => {
  const client = createClient({ url }) as RedisClientType;
  return {
    client,
    connect: async () => {
      if (!client.isOpen) await client.connect();
    },
    close: async () => {
      if (client.isOpen) await client.quit();
    },
  };
};

export const redisCache = ({ client, logger }: { client: RedisClientType; logger: LoggerPort }): CachePort => {
  const log = logger.child({ adapter: 'redis-cache' });

  return {
    get: async <T>(key: string): Promise<T | null> => {
      try {
        const raw = await client.get(key);
        if (raw === null) return null;
        return JSON.parse(raw) as T;
      } catch (err) {
        log.warn('cache get failed', { key, error: err });
        return null;
      }
    },

    set: async (key, value, ttlSeconds) => {
      try {
        await client.set(key, JSON.stringify(value), { EX: ttlSeconds });
      } catch (err) {
        log.warn('cache set failed', { key, error: err });
      }
    },

    del: async (...keys) => {
      if (keys.length === 0) return;
      try {
        await client.del(keys);
      } catch (err) {
        log.warn('cache del failed', { keys, error: err });
      }
    },
  };
};
