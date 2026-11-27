import type { ZodType } from 'zod';

/** Replaces ${VAR} placeholders with environment values; a missing variable fails startup, not a request. */
export const interpolateEnv = (raw: string, env: Record<string, string | undefined> = process.env): string =>
  raw.replace(/\$\{([A-Z0-9_]+)\}/g, (_match, name: string) => {
    const value = env[name];
    if (value === undefined) throw new Error(`config references \${${name}} but it is not set`);
    return value;
  });

/**
 * Loads a YAML config file (config.yaml per service), interpolates secrets from the environment, and validates it
 * against the service's Zod schema. Secrets never live in the file itself.
 */
export const loadYamlConfig = async <T>(
  schema: ZodType<T>,
  file: string,
  env: Record<string, string | undefined> = process.env
): Promise<T> => {
  const raw = await Bun.file(file).text();
  const parsed: unknown = Bun.YAML.parse(interpolateEnv(raw, env));
  const result = schema.safeParse(parsed);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
    throw new Error(`invalid config ${file}: ${issues}`);
  }
  return result.data;
};
