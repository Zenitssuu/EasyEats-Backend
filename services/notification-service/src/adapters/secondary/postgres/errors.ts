import { DatabaseError as PgDatabaseError } from 'pg';
import { AppError, ValidationError } from '../../../core/domains/errors';

const UNIQUE_VIOLATION = '23505';

export const isUniqueViolation = (err: unknown): boolean =>
  err instanceof PgDatabaseError && err.code === UNIQUE_VIOLATION;

export const mapPgError = (op: string, err: unknown): Error => {
  if (err instanceof AppError) return err;
  if (isUniqueViolation(err)) {
    return new ValidationError(`${op}: unique constraint violated`);
  }
  return new Error(`${op} failed`, { cause: err });
};
