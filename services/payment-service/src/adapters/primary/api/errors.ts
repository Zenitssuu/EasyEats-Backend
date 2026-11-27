import { httpStatusFor, type StatusTable } from '@easyeats/kit/errors';

export const statusTable = {
  NOT_FOUND: 404,
  CONFLICT: 409,
  FORBIDDEN: 403,
  VALIDATION: 400,
  UNAUTHENTICATED: 401,
  INVALID_REQUEST: 400,
  INVALID_PAYMENT_TRANSITION: 409,
  WEBHOOK_SIGNATURE_INVALID: 400,
  PAYMENT_NOT_REFUNDABLE: 409,
  DEPENDENCY_UNAVAILABLE: 503,
  INTERNAL: 500,
} as const satisfies StatusTable;

export const statusForCode = (code: string): number => httpStatusFor(code, statusTable);
