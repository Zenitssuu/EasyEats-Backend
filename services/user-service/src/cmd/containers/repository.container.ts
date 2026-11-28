import { addressesRepository } from '../../adapters/secondary/postgres/addresses.repository';
import { outboxRepository } from '../../adapters/secondary/postgres/outbox.repository';
import { transaction } from '../../adapters/secondary/postgres/transaction';
import { usersRepository } from '../../adapters/secondary/postgres/users.repository';
import { snsEventPublisher } from '../../adapters/secondary/sns/event-publisher';
import type { AddressesRepositoryPort } from '../../core/ports/outbound/addresses.repository.port';
import type { EventPublisherPort } from '../../core/ports/outbound/event-publisher.port';
import type { OutboxRepositoryPort } from '../../core/ports/outbound/outbox.repository.port';
import type { TransactionPort } from '../../core/ports/outbound/transaction.port';
import type { UsersRepositoryPort } from '../../core/ports/outbound/users.repository.port';
import type { Config } from '../config/schema';
import type { InfrastructureContainer } from './infrastructure.container';
import { lazy } from './lazy';

export type RepositoryContainer = {
  getUsersRepository: () => UsersRepositoryPort;
  getAddressesRepository: () => AddressesRepositoryPort;
  getOutboxRepository: () => OutboxRepositoryPort;
  getTransaction: () => TransactionPort;
  getEventPublisher: () => EventPublisherPort;
};

export const createRepositoryContainer = ({
  config,
  infra,
}: {
  config: Config;
  infra: InfrastructureContainer;
}): RepositoryContainer => {
  const getUsersRepository = lazy(() => usersRepository({ db: infra.getDb() }));
  const getAddressesRepository = lazy(() => addressesRepository({ db: infra.getDb() }));
  const getOutboxRepository = lazy(() => outboxRepository({ db: infra.getDb() }));
  const getTransaction = lazy(() => transaction({ db: infra.getDb() }));
  const getEventPublisher = lazy(() =>
    snsEventPublisher({
      client: infra.getSnsClient(),
      accountId: config.sns.accountId,
      region: config.sns.region,
      source: config.service.name,
    })
  );

  return {
    getUsersRepository,
    getAddressesRepository,
    getOutboxRepository,
    getTransaction,
    getEventPublisher,
  };
};
