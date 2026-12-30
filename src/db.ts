import { Pool } from 'pg';
import { createDatabaseConnector } from '@aws-amplifygen3/db-js';
import 'dotenv/config';

let poolPromise: Promise<Pool> | undefined;

async function getPool(): Promise<Pool> {
  if (!poolPromise) {
    poolPromise = (async () => {
      if (process.env.AMPLIFY_BACKEND_BRANCH_ARN && process.env.AMPLIFY_DATABASE_HOST) {
        const db = createDatabaseConnector();
        const config = await db.pgConfig();
        return new Pool(config);
      }

      if (!process.env.DATABASE_URL) {
        throw new Error('DATABASE_URL is not configured and no Amplify backend database is attached');
      }
      return new Pool({ connectionString: process.env.DATABASE_URL });
    })();
  }
  return poolPromise;
}

export const query = async (text: string, params?: any[]) => {
  const pool = await getPool();
  return pool.query(text, params);
};
