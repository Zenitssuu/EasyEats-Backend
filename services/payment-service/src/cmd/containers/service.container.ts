import { orderEventsService } from '../../core/services/order-events.service';
import { outboxService } from '../../core/services/outbox.service';
import { paymentsService } from '../../core/services/payments.service';
import { webhooksService } from '../../core/services/webhooks.service';
import type { OrderEventsPort } from '../../core/ports/inbound/order-events.port';
import type { OutboxServicePort } from '../../core/ports/inbound/outbox.port';
import type { PaymentsServicePort } from '../../core/ports/inbound/payments.port';
import type { WebhookPort } from '../../core/ports/inbound/webhooks.port';
import type { Config } from '../config/schema';
import type { InfrastructureContainer } from './infrastructure.container';
import { lazy } from './lazy';
import type { RepositoryContainer } from './repository.container';

export type ServiceContainer = {
  getPaymentsService: () => PaymentsServicePort;
  getWebhooksService: () => WebhookPort;
  getOrderEventsService: () => OrderEventsPort;
  getOutboxService: () => OutboxServicePort;
};

export const createServiceContainer = ({
  config,
  infra,
  repos,
}: {
  config: Config;
  infra: InfrastructureContainer;
  repos: RepositoryContainer;
}): ServiceContainer => {
  const defaultProvider = config.providers.activeProviders[0]!;

  const getPaymentsService = lazy(() =>
    paymentsService({
      logger: infra.getLogger(),
      payments: repos.getPaymentsRepository(),
      gateways: repos.getPaymentGateways(),
      clock: infra.getClock(),
      ids: infra.getIds(),
      tx: repos.getTransaction(),
      config: {
        successUrl: config.checkout.successUrl,
        cancelUrl: config.checkout.cancelUrl,
      },
    })
  );

  const getWebhooksService = lazy(() =>
    webhooksService({
      logger: infra.getLogger(),
      payments: repos.getPaymentsRepository(),
      webhookInbox: repos.getWebhookInboxRepository(),
      gateways: repos.getPaymentGateways(),
      tx: repos.getTransaction(),
      outbox: repos.getOutboxRepository(),
      clock: infra.getClock(),
      ids: infra.getIds(),
    })
  );

  const getOrderEventsService = lazy(() =>
    orderEventsService({
      logger: infra.getLogger(),
      payments: repos.getPaymentsRepository(),
      inbox: repos.getInboxRepository(),
      tx: repos.getTransaction(),
      outbox: repos.getOutboxRepository(),
      gateways: repos.getPaymentGateways(),
      clock: infra.getClock(),
      ids: infra.getIds(),
      defaultProvider,
    })
  );

  const getOutboxService = lazy(() =>
    outboxService({
      logger: infra.getLogger(),
      outbox: repos.getOutboxRepository(),
      publisher: repos.getEventPublisher(),
      clock: infra.getClock(),
      batchSize: config.outbox.batchSize,
      leaseSeconds: config.outbox.leaseSeconds,
      maxAttempts: config.outbox.maxAttempts,
    })
  );

  return {
    getPaymentsService,
    getWebhooksService,
    getOrderEventsService,
    getOutboxService,
  };
};
