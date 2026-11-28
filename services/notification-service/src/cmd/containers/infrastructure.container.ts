import { SQSClient } from '@aws-sdk/client-sqs';
import { createJsonLogger } from '@easyeats/kit/logging';
import { initTracing } from '@easyeats/kit/tracing';
import { createEmailSender } from '../../adapters/secondary/email';
import { uuidIdPort } from '../../adapters/secondary/ids/uuid';
import { createDb, type Db, type DbHandle } from '../../adapters/secondary/postgres/client';
import type { ClockPort } from '../../core/ports/outbound/clock.port';
import type { EmailSenderPort } from '../../core/ports/outbound/email-sender.port';
import type { IdPort } from '../../core/ports/outbound/id.port';
import type { LoggerPort } from '../../core/ports/outbound/logger.port';
import type { Config } from '../config/schema';
import { lazy } from './lazy';

export type InfrastructureContainer = {
  getLogger: () => LoggerPort;
  getDb: () => Db;
  getSqsClient: () => SQSClient;
  getClock: () => ClockPort;
  getIds: () => IdPort;
  getEmailSender: () => EmailSenderPort;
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

  const getSqsClient = lazy(
    () =>
      new SQSClient({
        region: config.sqs.region,
        ...(config.sqs.endpoint !== undefined ? { endpoint: config.sqs.endpoint } : {}),
      })
  );

  const getClock = lazy((): ClockPort => ({ now: () => new Date() }));
  const getIds = lazy(() => uuidIdPort());

  const getEmailSender = lazy((): EmailSenderPort => {
    if (config.email.transport === 'ses') {
      return createEmailSender({
        transport: 'ses',
        from: config.email.from,
        ses: { region: config.email.ses!.region },
      });
    }
    return createEmailSender({
      transport: 'smtp',
      from: config.email.from,
      smtp: { host: config.email.smtp!.host, port: config.email.smtp!.port },
    });
  });

  return {
    getLogger,
    getDb,
    getSqsClient,
    getClock,
    getIds,
    getEmailSender,
    shutdown: async () => {
      if (getDbHandle.created()) await getDbHandle().close();
      await tracing.shutdown();
    },
  };
};
