import type { HashPort } from '../../../core/ports/outbound/hash.port';

const canonicalize = (value: unknown): unknown => {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(canonicalize);
  const obj = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort()) {
    sorted[key] = canonicalize(obj[key]);
  }
  return sorted;
};

export const requestHashPort = (): HashPort => ({
  hash: (value) => {
    const canonical = JSON.stringify(canonicalize(value));
    const hasher = new Bun.CryptoHasher('sha256');
    hasher.update(canonical);
    return hasher.digest('hex');
  },
});
