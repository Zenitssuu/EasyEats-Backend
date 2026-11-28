import { startOutboxRelay } from '../../adapters/primary/relays/outbox';
import type { Config } from '../config/schema';
import { createInfrastructureContainer } from '../containers/infrastructure.container';
import { createRepositoryContainer } from '../containers/repository.container';
import { createServiceContainer } from '../containers/service.container';

export const createRelayContainer = (config: Config) => {
  const infra = createInfrastructureContainer(config);
  const repos = createRepositoryContainer({ config, infra });
  const services = createServiceContainer({ config, infra, repos });

  return {
    start: (signal: AbortSignal) =>
      startOutboxRelay({
        outbox: services.getOutboxService(),
        logger: infra.getLogger(),
        signal,
        idleMs: config.outbox.idleMs,
      }),
    shutdown: infra.shutdown,
  };
};
