import type { OrderCursor } from '../ports/outbound/orders.repository.port';
import { ValidationError } from '../domains/errors';

type Encoded = { p: string; i: string };

export const encodeCursor = (cursor: OrderCursor): string =>
  Buffer.from(JSON.stringify({ p: cursor.placedAt.toISOString(), i: cursor.id } satisfies Encoded)).toString(
    'base64url'
  );

export const decodeCursor = (raw: string): OrderCursor => {
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Encoded;
    if (typeof parsed.p !== 'string' || typeof parsed.i !== 'string') throw new Error('shape');
    const placedAt = new Date(parsed.p);
    if (Number.isNaN(placedAt.getTime())) throw new Error('date');
    return { placedAt, id: parsed.i };
  } catch {
    throw new ValidationError('invalid cursor');
  }
};

export const clampLimit = (limit: number | undefined, fallback = 20, max = 50): number => {
  if (limit === undefined) return fallback;
  if (!Number.isInteger(limit) || limit < 1) throw new ValidationError('limit must be a positive integer');
  return Math.min(limit, max);
};
