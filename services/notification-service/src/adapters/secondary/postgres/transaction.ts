import { AsyncLocalStorage } from 'node:async_hooks';
import type { TransactionPort } from '../../../core/ports/outbound/transaction.port';
import type { Db } from './client';
import { mapPgError } from './errors';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type Querier = Db | Tx;

const active = new AsyncLocalStorage<Tx>();

export const querier = (db: Db): Querier => active.getStore() ?? db;

export const transaction = ({ db }: { db: Db }): TransactionPort => ({
  run: async (fn) => {
    if (active.getStore()) return fn();
    try {
      return await db.transaction((tx) => active.run(tx, fn));
    } catch (err) {
      throw mapPgError('postgres.transaction.run', err);
    }
  },
});
