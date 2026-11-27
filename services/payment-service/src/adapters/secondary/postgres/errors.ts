import { DatabaseError as PgDatabaseError } from 'pg';
import { AppError, ConflictError } from '../../../core/domains/errors';

const UNIQUE_VIOLATION = '23505';

export const mapPgError = (op: string, err: unknown): Error => {
  if (err instanceof AppError) return err;
  if (err instanceof PgDatabaseError && err.code === UNIQUE_VIOLATION) {
    return new ConflictError(`${op}: ${err.detail ?? 'unique constraint violated'}`);
  }
  return new Error(`${op} failed`, { cause: err });
};
