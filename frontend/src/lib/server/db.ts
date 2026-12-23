import dns from 'node:dns';
import { Pool, QueryResultRow, types } from 'pg';

dns.setDefaultResultOrder('ipv4first');

// Ensure NUMERIC (1700) and FLOAT8 (701) are returned as JS numbers
types.setTypeParser(types.builtins.NUMERIC, (val) => parseFloat(val));
types.setTypeParser(types.builtins.FLOAT8, (val) => parseFloat(val));
// Treat naive PostgreSQL TIMESTAMP (1114) as UTC to match Python datetime.now(timezone.utc)
types.setTypeParser(1114, (val) => new Date(val.endsWith('Z') ? val : `${val}Z`));

declare global {
  var __monevoPgPool: Pool | undefined;
}

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is not set');
  }

  const requiresSsl =
    connectionString.includes('sslmode=require') ||
    connectionString.includes('neon.tech');

  return new Pool({
    connectionString,
    ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
    max: 10,
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: 30000,
  });
}

export function getPool(): Pool {
  if (!globalThis.__monevoPgPool) {
    globalThis.__monevoPgPool = createPool();
  }
  return globalThis.__monevoPgPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const result = await getPool().query<T>(text, params);
  return result.rows;
}

export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}
