import { parseArgs } from 'node:util';
import { init as initApi } from './src/cmd/api/index';
import { loadConfig } from './src/cmd/config/load';
import { init as initConsumer } from './src/cmd/consumer/index';
import { init as initExpiry } from './src/cmd/expiry/index';
import { init as initRelay } from './src/cmd/relay/index';

const usage = `usage: bun run entrypoint.ts --program=api|relay|consumer|expiry [--config=config.yaml]
  --program=api       start the HTTP API
  --program=relay     start the outbox relay
  --program=consumer  start the payment-events SQS consumer
  --program=expiry    start the awaiting-payment expiry loop
  --config=<file>     YAML config file (default: config.yaml)`;

const main = async (): Promise<void> => {
  const { values } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      program: { type: 'string' },
      config: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
    strict: true,
  });

  if (values.help) {
    console.info(usage);
    return;
  }

  const config = await loadConfig(values.config ?? 'config.yaml');

  switch (values.program) {
    case 'api':
      await initApi({ config });
      return;
    case 'relay':
      await initRelay({ config });
      return;
    case 'consumer':
      await initConsumer({ config });
      return;
    case 'expiry':
      await initExpiry({ config });
      return;
    default:
      console.error(usage);
      process.exit(1);
  }
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
