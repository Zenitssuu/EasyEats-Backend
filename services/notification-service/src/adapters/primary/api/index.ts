import { codeOf, errorBody, messageOf } from '@easyeats/kit/errors';
import { Elysia } from 'elysia';
import { AppError } from '../../../core/domains/errors';
import type { LoggerPort } from '../../../core/ports/outbound/logger.port';
import { statusForCode } from './errors';
import { ok } from './response';

export const httpApi = ({ logger }: { logger: LoggerPort }) =>
  new Elysia()
    .get('/healthz', () => ok({ ok: true }))
    .onError(({ error, set }) => {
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
            VALIDATION: 1,
            NOT_FOUND: 1,
            EMAIL_DELIVERY_FAILED: 1,
          }
      ) {
        set.status = statusForCode(domainCode);
        return errorBody(domainCode, messageOf(error));
      }

      set.status = 500;
      logger.error('unhandled error', { error, code: domainCode });
      return errorBody('INTERNAL', 'Unexpected error');
    });
