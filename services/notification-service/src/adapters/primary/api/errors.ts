import { httpStatusFor, type StatusTable } from '@easyeats/kit/errors';

export const statusTable = {
  NOT_FOUND: 404,
  VALIDATION: 400,
  INVALID_REQUEST: 400,
  EMAIL_DELIVERY_FAILED: 502,
  INTERNAL: 500,
} as const satisfies StatusTable;

export const statusForCode = (code: string): number => httpStatusFor(code, statusTable);
