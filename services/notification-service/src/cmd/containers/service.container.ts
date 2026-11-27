import { notificationsService } from '../../core/services/notifications.service';
import type { NotificationsServicePort } from '../../core/ports/inbound/notifications.port';
import type { InfrastructureContainer } from './infrastructure.container';
import { lazy } from './lazy';
import type { RepositoryContainer } from './repository.container';

export type ServiceContainer = {
  getNotificationsService: () => NotificationsServicePort;
};

export const createServiceContainer = ({
  infra,
  repos,
}: {
  infra: InfrastructureContainer;
  repos: RepositoryContainer;
}): ServiceContainer => {
  const getNotificationsService = lazy(() =>
    notificationsService({
      logger: infra.getLogger(),
      inbox: repos.getInboxRepository(),
      deliveries: repos.getDeliveriesRepository(),
      contacts: repos.getOrderContactsRepository(),
      sender: infra.getEmailSender(),
      renderer: repos.getTemplateRenderer(),
      tx: repos.getTransaction(),
      clock: infra.getClock(),
      ids: infra.getIds(),
    })
  );

  return { getNotificationsService };
};
