import { restaurantCatalogGateway } from '../../adapters/secondary/catalog/restaurant-catalog.gateway';
import { inboxRepository } from '../../adapters/secondary/postgres/inbox.repository';
import { ordersRepository } from '../../adapters/secondary/postgres/orders.repository';
import { outboxRepository } from '../../adapters/secondary/postgres/outbox.repository';
import { transaction } from '../../adapters/secondary/postgres/transaction';
import { snsEventPublisher } from '../../adapters/secondary/sns/event-publisher';
import type { CatalogGatewayPort } from '../../core/ports/outbound/catalog.gateway.port';
import type { EventPublisherPort } from '../../core/ports/outbound/event-publisher.port';
import type { InboxRepositoryPort } from '../../core/ports/outbound/inbox.repository.port';
import type { OrdersRepositoryPort } from '../../core/ports/outbound/orders.repository.port';
import type { OutboxRepositoryPort } from '../../core/ports/outbound/outbox.repository.port';
import type { TransactionPort } from '../../core/ports/outbound/transaction.port';
import type { Config } from '../config/schema';
import type { InfrastructureContainer } from './infrastructure.container';
import { lazy } from './lazy';

export type RepositoryContainer = {
  getOrdersRepository: () => OrdersRepositoryPort;
  getOutboxRepository: () => OutboxRepositoryPort;
  getInboxRepository: () => InboxRepositoryPort;
  getTransaction: () => TransactionPort;
  getEventPublisher: () => EventPublisherPort;
  getCatalogGateway: () => CatalogGatewayPort;
};

export const createRepositoryContainer = ({
  config,
  infra,
}: {
  config: Config;
  infra: InfrastructureContainer;
}): RepositoryContainer => {
  const getOrdersRepository = lazy(() => ordersRepository({ db: infra.getDb() }));
  const getOutboxRepository = lazy(() => outboxRepository({ db: infra.getDb() }));
  const getInboxRepository = lazy(() => inboxRepository({ db: infra.getDb() }));
  const getTransaction = lazy(() => transaction({ db: infra.getDb() }));
  const getEventPublisher = lazy(() =>
    snsEventPublisher({
      client: infra.getSnsClient(),
      accountId: config.sns.accountId,
      region: config.sns.region,
      source: config.service.name,
    })
  );
  const getCatalogGateway = lazy(() => restaurantCatalogGateway({ transport: infra.getCatalogTransport() }));

  return {
    getOrdersRepository,
    getOutboxRepository,
    getInboxRepository,
    getTransaction,
    getEventPublisher,
    getCatalogGateway,
  };
};
