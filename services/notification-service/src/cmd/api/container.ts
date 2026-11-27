import { httpApi } from '../../adapters/primary/api';
import type { Config } from '../config/schema';
import { createInfrastructureContainer } from '../containers/infrastructure.container';

export const createApiContainer = (config: Config) => {
  const infra = createInfrastructureContainer(config);
  const app = httpApi({ logger: infra.getLogger() });

  return {
    app,
    shutdown: infra.shutdown,
  };
};
