export const restaurantCacheKey = (id: string): string => `restaurant:v1:${id}`;
export const menuCacheKey = (id: string): string => `restaurant:v1:${id}:menu`;
export const searchCacheKey = (hash: string): string => `search:v1:${hash}`;

export const hashSearchQuery = (parts: Record<string, string | number | undefined>): string => {
  const canonical = Object.keys(parts)
    .sort()
    .map((k) => `${k}=${parts[k] ?? ''}`)
    .join('&');
  return Buffer.from(canonical).toString('base64url');
};

export const encodeSearchCursor = (distanceKm: number, id: string): string =>
  Buffer.from(JSON.stringify({ d: distanceKm, id }), 'utf8').toString('base64url');

export const decodeSearchCursor = (cursor: string): { distanceKm: number; id: string } | null => {
  try {
    const raw = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as { d?: unknown; id?: unknown };
    if (typeof raw.d !== 'number' || typeof raw.id !== 'string') return null;
    return { distanceKm: raw.d, id: raw.id };
  } catch {
    return null;
  }
};
