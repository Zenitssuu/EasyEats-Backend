import { createAuthenticator } from '../../adapters/primary/api/auth';
import { httpApi } from '../../adapters/primary/api';
import type { Config } from '../config/schema';
import { createInfrastructureContainer } from '../containers/infrastructure.container';
import { createRepositoryContainer } from '../containers/repository.container';
import { createServiceContainer } from '../containers/service.container';

export const createApiContainer = async (config: Config) => {
  const infra = createInfrastructureContainer(config);
  await infra.ensureConnected();
  const repos = createRepositoryContainer({ config, infra });
  const services = createServiceContainer({ config, infra, repos });

  const authenticate = createAuthenticator(infra.getVerifyJwt());
  const app = httpApi({
    catalog: services.getCatalogService(),
    management: services.getManagementService(),
    authenticate,
    logger: infra.getLogger(),
  });

  return {
    app,
    shutdown: infra.shutdown,
  };
};
