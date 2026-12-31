import dns from 'node:dns';
import { Pool, QueryResultRow, types } from 'pg';

dns.setDefaultResultOrder('ipv4first');

// Ensure NUMERIC (1700) and FLOAT8 (701) are returned as JS numbers
types.setTypeParser(types.builtins.NUMERIC, (val) => parseFloat(val));
types.setTypeParser(types.builtins.FLOAT8, (val) => parseFloat(val));
// PostgreSQL TIMESTAMP WITHOUT TIME ZONE (1114) stores IST (+05:30) wall-clock timestamps
types.setTypeParser(1114, (val) => new Date(`${val.replace(' ', 'T')}+05:30`));

const IST_OFFSET_MS = 330 * 60 * 1000;

export function parseDateInIst(input: string | Date): Date {
  if (input instanceof Date) return input;
  const trimmed = input.trim();
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  if (hasTz) return new Date(trimmed);
  const isoLike = trimmed.includes('T') ? trimmed : trimmed.replace(' ', 'T');
  return new Date(`${isoLike}+05:30`);
}

/**
 * Formats a Date or date string as an IST wall-clock string ('YYYY-MM-DD HH:mm:ss')
 * so `pg` writes consistent IST timestamps to TIMESTAMP WITHOUT TIME ZONE columns
 * regardless of the Node process timezone.
 */
export function toIstTimestamp(input?: string | Date | null): string | null {
  if (input === null || input === undefined) return null;
  const date = parseDateInIst(input);
  if (Number.isNaN(date.getTime())) return null;
  const istShifted = new Date(date.getTime() + IST_OFFSET_MS);
  return istShifted.toISOString().slice(0, 19).replace('T', ' ');
}

export function toIstDateStr(input: string | Date): string {
  const date = parseDateInIst(input);
  const istShifted = new Date(date.getTime() + IST_OFFSET_MS);
  return istShifted.toISOString().slice(0, 10);
}

export function toIstMonthStr(input: string | Date): string {
  return toIstDateStr(input).slice(0, 7);
}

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
