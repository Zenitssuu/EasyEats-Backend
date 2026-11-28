import { SNSClient } from '@aws-sdk/client-sns';
import { SQSClient } from '@aws-sdk/client-sqs';
import { createConnectTransport } from '@connectrpc/connect-node';
import type { Transport } from '@connectrpc/connect';
import { createJwtVerifier } from '@easyeats/kit/authn';
import { createJsonLogger } from '@easyeats/kit/logging';
import { initTracing } from '@easyeats/kit/tracing';
import { requestHashPort } from '../../adapters/secondary/crypto/request-hash';
import { uuidIdPort } from '../../adapters/secondary/ids/uuid';
import { createDb, type Db, type DbHandle } from '../../adapters/secondary/postgres/client';
import type { ClockPort } from '../../core/ports/outbound/clock.port';
import type { HashPort } from '../../core/ports/outbound/hash.port';
import type { IdPort } from '../../core/ports/outbound/id.port';
import type { LoggerPort } from '../../core/ports/outbound/logger.port';
import type { Config } from '../config/schema';
import { lazy } from './lazy';

export type InfrastructureContainer = {
  getLogger: () => LoggerPort;
  getDb: () => Db;
  getSnsClient: () => SNSClient;
  getSqsClient: () => SQSClient;
  getClock: () => ClockPort;
  getIds: () => IdPort;
  getHash: () => HashPort;
  getCatalogTransport: () => Transport;
  getVerifyJwt: () => ReturnType<typeof createJwtVerifier>;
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

  const getSnsClient = lazy(
    () =>
      new SNSClient({
        region: config.sns.region,
        ...(config.sns.endpoint !== undefined ? { endpoint: config.sns.endpoint } : {}),
      })
  );

  const getSqsClient = lazy(
    () =>
      new SQSClient({
        region: config.sqs.region,
        ...(config.sqs.endpoint !== undefined ? { endpoint: config.sqs.endpoint } : {}),
      })
  );

  const getClock = lazy((): ClockPort => ({ now: () => new Date() }));
  const getIds = lazy(() => uuidIdPort());
  const getHash = lazy(() => requestHashPort());

  const getCatalogTransport = lazy(() =>
    createConnectTransport({
      baseUrl: config.restaurantRpc.url,
      httpVersion: '2',
    })
  );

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
    getSnsClient,
    getSqsClient,
    getClock,
    getIds,
    getHash,
    getCatalogTransport,
    getVerifyJwt,
    shutdown: async () => {
      if (getDbHandle.created()) await getDbHandle().close();
      await tracing.shutdown();
    },
  };
};
