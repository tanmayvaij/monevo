import { NextResponse } from 'next/server';
import { query, queryOne, toIstTimestamp } from '@/lib/server/db';
import { getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';

async function verifyAccountOwnership(
  accountId: number | null | undefined,
  userId: number
): Promise<boolean> {
  if (accountId === null || accountId === undefined) return true;
  const row = await queryOne<{ id: number }>(
    `SELECT id FROM accounts WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [accountId, userId]
  );
  return Boolean(row);
}

export async function GET(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const rows = await query(
    `SELECT id, amount, type, category, description, frequency, start_date, next_run_date, is_active,
            user_id, account_id, to_account_id
     FROM recurring_transactions
     WHERE user_id = $1`,
    [user.id]
  );
  return NextResponse.json(rows);
}

export async function POST(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const body = await request.json();
  const accountId = body.account_id ?? null;
  const toAccountId = body.to_account_id ?? null;

  if (!(await verifyAccountOwnership(accountId, user.id))) {
    return NextResponse.json({ detail: 'Account not found' }, { status: 404 });
  }
  if (!(await verifyAccountOwnership(toAccountId, user.id))) {
    return NextResponse.json({ detail: 'Destination account not found' }, { status: 404 });
  }

  const created = await queryOne(
    `INSERT INTO recurring_transactions (
      amount, type, category, description, frequency, start_date, next_run_date, is_active,
      user_id, account_id, to_account_id
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, $8, $9, $10)
    RETURNING id, amount, type, category, description, frequency, start_date, next_run_date, is_active,
              user_id, account_id, to_account_id`,
    [
      Number(body.amount),
      body.type,
      body.category,
      body.description ?? null,
      body.frequency,
      toIstTimestamp(new Date()),
      toIstTimestamp(body.next_run_date),
      user.id,
      accountId,
      toAccountId,
    ]
  );

  return NextResponse.json(created);
}
