import { addressesService } from '../../core/services/addresses.service';
import { outboxService } from '../../core/services/outbox.service';
import { usersService } from '../../core/services/users.service';
import type { AddressesServicePort } from '../../core/ports/inbound/addresses.port';
import type { OutboxServicePort } from '../../core/ports/inbound/outbox.port';
import type { UsersServicePort } from '../../core/ports/inbound/users.port';
import type { Config } from '../config/schema';
import type { InfrastructureContainer } from './infrastructure.container';
import { lazy } from './lazy';
import type { RepositoryContainer } from './repository.container';

export type ServiceContainer = {
  getUsersService: () => UsersServicePort;
  getAddressesService: () => AddressesServicePort;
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
  const getUsersService = lazy(() =>
    usersService({
      logger: infra.getLogger(),
      users: repos.getUsersRepository(),
      tx: repos.getTransaction(),
      outbox: repos.getOutboxRepository(),
      clock: infra.getClock(),
      ids: infra.getIds(),
    })
  );

  const getAddressesService = lazy(() =>
    addressesService({
      logger: infra.getLogger(),
      users: repos.getUsersRepository(),
      addresses: repos.getAddressesRepository(),
      tx: repos.getTransaction(),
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

  return { getUsersService, getAddressesService, getOutboxService };
};
