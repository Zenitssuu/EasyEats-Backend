/**
 * HTTP/RPC error envelope helpers. Domain errors live in each service (core/domains/errors.ts) and carry a
 * stable string `code`; adapters translate that code to a status with a per-service table. Core never imports this.
 */
export type ErrorBody = { status: 'Error'; error: { code: string; message: string } };

export type StatusTable = Readonly<Record<string, number>>;

export const errorBody = (code: string, message: string): ErrorBody => ({
  status: 'Error',
  error: { code, message },
});

export const codeOf = (err: unknown): string => {
  if (typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string') {
    return err.code;
  }
  return 'INTERNAL';
};

export const messageOf = (err: unknown): string => (err instanceof Error ? err.message : 'Unexpected error');

/** Unknown codes fall back to 500 so an unmapped domain error never leaks as a 200. */
export const httpStatusFor = (code: string, table: StatusTable, fallback = 500): number => table[code] ?? fallback;
