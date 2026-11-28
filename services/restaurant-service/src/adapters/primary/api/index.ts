import { InvalidTokenError } from '@easyeats/kit/authn';
import { codeOf, errorBody, messageOf } from '@easyeats/kit/errors';
import { Elysia } from 'elysia';
import { AppError } from '../../../core/domains/errors';
import type { CatalogServicePort } from '../../../core/ports/inbound/catalog.port';
import type { ManagementServicePort } from '../../../core/ports/inbound/management.port';
import type { LoggerPort } from '../../../core/ports/outbound/logger.port';
import type { Authenticator } from './auth';
import { MissingTokenError } from './auth';
import { statusForCode } from './errors';
import { catalogHandler } from './handlers/v1/catalog.handler';
import { ownerHandler } from './handlers/v1/owner.handler';
import { ok } from './response';

export const httpApi = ({
  catalog,
  management,
  authenticate,
  logger,
}: {
  catalog: CatalogServicePort;
  management: ManagementServicePort;
  authenticate: Authenticator;
  logger: LoggerPort;
}) =>
  new Elysia()
    .get('/healthz', () => ok({ ok: true }))
    .use(catalogHandler({ catalog }))
    .use(ownerHandler({ management, authenticate }))
    .onError(({ error, set }) => {
      if (error instanceof MissingTokenError || error instanceof InvalidTokenError) {
        set.status = 401;
        return errorBody('UNAUTHENTICATED', messageOf(error));
      }

      if (error instanceof AppError) {
        set.status = statusForCode(error.code);
        return errorBody(error.code, error.message);
      }

      const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
      if (code === 'VALIDATION' || code === 'INVALID_COOKIE_SIGNATURE' || code === 'PARSE') {
        set.status = 400;
        return errorBody('INVALID_REQUEST', messageOf(error));
      }

      if (code === 'NOT_FOUND') {
        set.status = 404;
        return errorBody('NOT_FOUND', messageOf(error));
      }

      const domainCode = codeOf(error);
      if (
        domainCode !== 'INTERNAL' &&
        domainCode in
          {
            UNAUTHENTICATED: 1,
            VALIDATION: 1,
            FORBIDDEN: 1,
            CONFLICT: 1,
            NOT_FOUND: 1,
            RESTAURANT_CLOSED: 1,
            OUTSIDE_DELIVERY_AREA: 1,
            ITEM_UNAVAILABLE: 1,
            INVALID_VARIANT: 1,
            BELOW_MINIMUM_ORDER: 1,
          }
      ) {
        set.status = statusForCode(domainCode);
        return errorBody(domainCode, messageOf(error));
      }

      set.status = 500;
      logger.error('unhandled error', { error, code: domainCode });
      return errorBody('INTERNAL', 'Unexpected error');
    });
