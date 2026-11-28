import { startOrderEventsConsumer } from '../../adapters/primary/consumers/order-events.consumer';
import type { Config } from '../config/schema';
import { createInfrastructureContainer } from '../containers/infrastructure.container';
import { createRepositoryContainer } from '../containers/repository.container';
import { createServiceContainer } from '../containers/service.container';

export const createConsumerContainer = (config: Config) => {
  const infra = createInfrastructureContainer(config);
  const repos = createRepositoryContainer({ config, infra });
  const services = createServiceContainer({ config, infra, repos });

  return {
    start: (signal: AbortSignal) =>
      startOrderEventsConsumer({
        client: infra.getSqsClient(),
        queueUrl: config.sqs.orderEventsQueueUrl,
        orderEvents: services.getOrderEventsService(),
        logger: infra.getLogger(),
        signal,
      }),
    shutdown: infra.shutdown,
  };
};
