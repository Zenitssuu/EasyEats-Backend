import { catalogService } from '../../core/services/catalog.service';
import { managementService } from '../../core/services/management.service';
import type { CatalogServicePort } from '../../core/ports/inbound/catalog.port';
import type { ManagementServicePort } from '../../core/ports/inbound/management.port';
import type { Config } from '../config/schema';
import type { InfrastructureContainer } from './infrastructure.container';
import { lazy } from './lazy';
import type { RepositoryContainer } from './repository.container';

export type ServiceContainer = {
  getCatalogService: () => CatalogServicePort;
  getManagementService: () => ManagementServicePort;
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
  const getCatalogService = lazy(() =>
    catalogService({
      logger: infra.getLogger(),
      restaurants: repos.getRestaurantRepository(),
      menus: repos.getMenuRepository(),
      cache: repos.getCache(),
      clock: infra.getClock(),
      pricing: {
        taxBps: config.pricing.taxBps,
        avgSpeedKmh: config.pricing.avgSpeedKmh,
      },
      cacheTtl: {
        menuTtlSeconds: config.cache.menuTtlSeconds,
        searchTtlSeconds: config.cache.searchTtlSeconds,
      },
    })
  );

  const getManagementService = lazy(() =>
    managementService({
      logger: infra.getLogger(),
      restaurants: repos.getRestaurantRepository(),
      menus: repos.getMenuRepository(),
      tx: repos.getTransaction(),
      cache: repos.getCache(),
      media: repos.getMediaStorage(),
      clock: infra.getClock(),
      ids: infra.getIds(),
    })
  );

  return { getCatalogService, getManagementService };
};
