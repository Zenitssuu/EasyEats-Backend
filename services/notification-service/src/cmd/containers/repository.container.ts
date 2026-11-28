import { deliveriesRepository } from '../../adapters/secondary/postgres/deliveries.repository';
import { inboxRepository } from '../../adapters/secondary/postgres/inbox.repository';
import { orderContactsRepository } from '../../adapters/secondary/postgres/order-contacts.repository';
import { transaction } from '../../adapters/secondary/postgres/transaction';
import { templateRenderer } from '../../adapters/secondary/templates/renderer';
import type { DeliveriesRepositoryPort } from '../../core/ports/outbound/deliveries.repository.port';
import type { InboxRepositoryPort } from '../../core/ports/outbound/inbox.repository.port';
import type { OrderContactsRepositoryPort } from '../../core/ports/outbound/order-contacts.repository.port';
import type { TemplateRendererPort } from '../../core/ports/outbound/template-renderer.port';
import type { TransactionPort } from '../../core/ports/outbound/transaction.port';
import type { InfrastructureContainer } from './infrastructure.container';
import { lazy } from './lazy';

export type RepositoryContainer = {
  getInboxRepository: () => InboxRepositoryPort;
  getDeliveriesRepository: () => DeliveriesRepositoryPort;
  getOrderContactsRepository: () => OrderContactsRepositoryPort;
  getTransaction: () => TransactionPort;
  getTemplateRenderer: () => TemplateRendererPort;
};

export const createRepositoryContainer = ({ infra }: { infra: InfrastructureContainer }): RepositoryContainer => {
  const getInboxRepository = lazy(() => inboxRepository({ db: infra.getDb() }));
  const getDeliveriesRepository = lazy(() => deliveriesRepository({ db: infra.getDb() }));
  const getOrderContactsRepository = lazy(() => orderContactsRepository({ db: infra.getDb() }));
  const getTransaction = lazy(() => transaction({ db: infra.getDb() }));
  const getTemplateRenderer = lazy(() => templateRenderer());

  return {
    getInboxRepository,
    getDeliveriesRepository,
    getOrderContactsRepository,
    getTransaction,
    getTemplateRenderer,
  };
};
