import { S3Client } from '@aws-sdk/client-s3';
import { createJwtVerifier } from '@easyeats/kit/authn';
import { createJsonLogger } from '@easyeats/kit/logging';
import { initTracing } from '@easyeats/kit/tracing';
import { uuidIdPort } from '../../adapters/secondary/ids/uuid';
import { createDb, type Db, type DbHandle } from '../../adapters/secondary/postgres/client';
import { createRedis, type RedisHandle } from '../../adapters/secondary/redis/cache.adapter';
import type { ClockPort } from '../../core/ports/outbound/clock.port';
import type { IdPort } from '../../core/ports/outbound/id.port';
import type { LoggerPort } from '../../core/ports/outbound/logger.port';
import type { Config } from '../config/schema';
import { lazy } from './lazy';

export type InfrastructureContainer = {
  getLogger: () => LoggerPort;
  getDb: () => Db;
  getRedis: () => RedisHandle;
  getS3Client: () => S3Client;
  getClock: () => ClockPort;
  getIds: () => IdPort;
  getVerifyJwt: () => ReturnType<typeof createJwtVerifier>;
  ensureConnected: () => Promise<void>;
  shutdown: () => Promise<void>;
};

export const createInfrastructureContainer = (config: Config): InfrastructureContainer => {
  const tracing = initTracing({
    serviceName: config.service.name,
    ...(config.tracing.otlpEndpoint !== undefined ? { otlpEndpoint: config.tracing.otlpEndpoint } : {}),
  });

  const getLogger = lazy(() => createJsonLogger({ service: config.service.name, level: config.logLevel }));

  const getDbHandle = lazy((): DbHandle => createDb(config.database.url));
  const getDb = lazy(() => getDbHandle().db);

  const getRedis = lazy((): RedisHandle => createRedis(config.redis.url));

  const getS3Client = lazy(
    () =>
      new S3Client({
        region: config.s3.region,
        ...(config.s3.endpoint !== undefined ? { endpoint: config.s3.endpoint, forcePathStyle: true } : {}),
      })
  );

  const getClock = lazy((): ClockPort => ({ now: () => new Date() }));
  const getIds = lazy(() => uuidIdPort());

  const getVerifyJwt = lazy(() =>
    createJwtVerifier({
      jwksUrl: config.auth.jwksUrl,
      issuer: config.auth.issuer,
      audience: config.auth.audience,
    })
  );

  return {
    getLogger,
    getDb,
    getRedis,
    getS3Client,
    getClock,
    getIds,
    getVerifyJwt,
    ensureConnected: async () => {
      await getRedis().connect();
    },
    shutdown: async () => {
      if (getRedis.created()) await getRedis().close();
      if (getDbHandle.created()) await getDbHandle().close();
      await tracing.shutdown();
    },
  };
};
