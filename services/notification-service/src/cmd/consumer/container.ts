import { startNotificationsConsumer } from '../../adapters/primary/consumers/notifications.consumer';
import type { Config } from '../config/schema';
import { createInfrastructureContainer } from '../containers/infrastructure.container';
import { createRepositoryContainer } from '../containers/repository.container';
import { createServiceContainer } from '../containers/service.container';

export const createConsumerContainer = (config: Config) => {
  const infra = createInfrastructureContainer(config);
  const repos = createRepositoryContainer({ infra });
  const services = createServiceContainer({ infra, repos });

  return {
    start: (signal: AbortSignal) =>
      startNotificationsConsumer({
        client: infra.getSqsClient(),
        queueUrl: config.sqs.queueUrl,
        notifications: services.getNotificationsService(),
        logger: infra.getLogger(),
        signal,
      }),
    shutdown: infra.shutdown,
  };
};
