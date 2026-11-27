import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export type Db = NodePgDatabase<typeof schema> & { $client: Pool };

export type DbHandle = {
  db: Db;
  close: () => Promise<void>;
};

export const createDb = (url: string): DbHandle => {
  const pool = new Pool({ connectionString: url });
  const db = drizzle({ client: pool, schema }) as Db;
  return {
    db,
    close: async () => {
      await pool.end();
    },
  };
};
