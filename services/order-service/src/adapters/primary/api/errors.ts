import { httpStatusFor, type StatusTable } from '@easyeats/kit/errors';

export const statusTable = {
  NOT_FOUND: 404,
  CONFLICT: 409,
  FORBIDDEN: 403,
  VALIDATION: 400,
  UNAUTHENTICATED: 401,
  INVALID_REQUEST: 400,
  INVALID_ORDER_TRANSITION: 409,
  IDEMPOTENCY_KEY_REUSED: 409,
  ORDER_NOT_CANCELLABLE: 409,
  DEPENDENCY_UNAVAILABLE: 503,
  INTERNAL: 500,
} as const satisfies StatusTable;

export const statusForCode = (code: string): number => httpStatusFor(code, statusTable);
