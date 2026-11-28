import { createAuthenticator } from '../../adapters/primary/api/auth';
import { httpApi } from '../../adapters/primary/api';
import type { Config } from '../config/schema';
import { createInfrastructureContainer } from '../containers/infrastructure.container';
import { createRepositoryContainer } from '../containers/repository.container';
import { createServiceContainer } from '../containers/service.container';

export const createApiContainer = (config: Config) => {
  const infra = createInfrastructureContainer(config);
  const repos = createRepositoryContainer({ config, infra });
  const services = createServiceContainer({ config, infra, repos });

  const authenticate = createAuthenticator(infra.getVerifyJwt());
  const app = httpApi({
    payments: services.getPaymentsService(),
    webhooks: services.getWebhooksService(),
    authenticate,
    logger: infra.getLogger(),
  });

  return {
    app,
    shutdown: infra.shutdown,
  };
};
