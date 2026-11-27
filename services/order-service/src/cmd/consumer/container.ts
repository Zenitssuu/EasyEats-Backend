import { startOrderPaymentEventsConsumer } from '../../adapters/primary/consumers/order-payment-events.consumer';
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
      startOrderPaymentEventsConsumer({
        client: infra.getSqsClient(),
        queueUrl: config.sqs.paymentEventsQueueUrl,
        payments: services.getOrderPaymentEventsService(),
        logger: infra.getLogger(),
        signal,
      }),
    shutdown: infra.shutdown,
  };
};
