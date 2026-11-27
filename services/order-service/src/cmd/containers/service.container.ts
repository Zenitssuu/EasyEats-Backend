import { orderExpiryService } from '../../core/services/expiry.service';
import { orderPaymentEventsService } from '../../core/services/order-payment-events.service';
import { ordersService } from '../../core/services/orders.service';
import { outboxService } from '../../core/services/outbox.service';
import type { OrderExpiryServicePort } from '../../core/ports/inbound/expiry.port';
import type { OrderPaymentEventsPort } from '../../core/ports/inbound/order-payment-events.port';
import type { OrdersServicePort } from '../../core/ports/inbound/orders.port';
import type { OutboxServicePort } from '../../core/ports/inbound/outbox.port';
import type { Config } from '../config/schema';
import type { InfrastructureContainer } from './infrastructure.container';
import { lazy } from './lazy';
import type { RepositoryContainer } from './repository.container';

export type ServiceContainer = {
  getOrdersService: () => OrdersServicePort;
  getOrderPaymentEventsService: () => OrderPaymentEventsPort;
  getOutboxService: () => OutboxServicePort;
  getExpiryService: () => OrderExpiryServicePort;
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
  const getOrdersService = lazy(() =>
    ordersService({
      logger: infra.getLogger(),
      orders: repos.getOrdersRepository(),
      catalog: repos.getCatalogGateway(),
      tx: repos.getTransaction(),
      outbox: repos.getOutboxRepository(),
      clock: infra.getClock(),
      ids: infra.getIds(),
      hash: infra.getHash(),
    })
  );

  const getOrderPaymentEventsService = lazy(() =>
    orderPaymentEventsService({
      logger: infra.getLogger(),
      orders: repos.getOrdersRepository(),
      tx: repos.getTransaction(),
      outbox: repos.getOutboxRepository(),
      inbox: repos.getInboxRepository(),
      clock: infra.getClock(),
      ids: infra.getIds(),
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

  const getExpiryService = lazy(() =>
    orderExpiryService({
      logger: infra.getLogger(),
      orders: repos.getOrdersRepository(),
      tx: repos.getTransaction(),
      clock: infra.getClock(),
      ids: infra.getIds(),
      ttlMinutes: config.expiry.ttlMinutes,
    })
  );

  return {
    getOrdersService,
    getOrderPaymentEventsService,
    getOutboxService,
    getExpiryService,
  };
};
