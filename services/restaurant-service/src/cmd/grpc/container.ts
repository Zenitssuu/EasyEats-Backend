import { catalogRoutes } from '../../adapters/primary/grpc/catalog.grpc';
import type { Config } from '../config/schema';
import { createInfrastructureContainer } from '../containers/infrastructure.container';
import { createRepositoryContainer } from '../containers/repository.container';
import { createServiceContainer } from '../containers/service.container';

export const createGrpcContainer = async (config: Config) => {
  const infra = createInfrastructureContainer(config);
  await infra.ensureConnected();
  const repos = createRepositoryContainer({ config, infra });
  const services = createServiceContainer({ config, infra, repos });

  return {
    routes: catalogRoutes(services.getCatalogService()),
    shutdown: infra.shutdown,
  };
};
