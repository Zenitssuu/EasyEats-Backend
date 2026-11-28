import { loadYamlConfig } from '@easyeats/kit/config';
import { configSchema, type Config } from './schema';

export const loadConfig = (file = 'config.yaml'): Promise<Config> => loadYamlConfig(configSchema, file);
