import { httpStatusFor, type StatusTable } from '@easyeats/kit/errors';

export const statusTable = {
  NOT_FOUND: 404,
  CONFLICT: 409,
  FORBIDDEN: 403,
  VALIDATION: 400,
  UNAUTHENTICATED: 401,
  INVALID_REQUEST: 400,
  INTERNAL: 500,
  RESTAURANT_CLOSED: 409,
  OUTSIDE_DELIVERY_AREA: 422,
  ITEM_UNAVAILABLE: 409,
  INVALID_VARIANT: 422,
  BELOW_MINIMUM_ORDER: 422,
} as const satisfies StatusTable;

export const statusForCode = (code: string): number => httpStatusFor(code, statusTable);
