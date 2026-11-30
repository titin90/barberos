import 'server-only';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

const globalForDb = globalThis as unknown as { sql?: ReturnType<typeof postgres> };

function connection() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Falta DATABASE_URL');
  // En desarrollo el hot reload recrearía el pool en cada cambio.
  globalForDb.sql ??= postgres(url, { max: 10, onnotice: () => {} });
  return globalForDb.sql;
}

export const db = drizzle(connection(), { schema });
export type Db = typeof db;
