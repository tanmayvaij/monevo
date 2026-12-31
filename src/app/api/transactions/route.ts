import { NextResponse } from 'next/server';
import { query, queryOne, toIstTimestamp } from '@/lib/server/db';
import { getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';
import { DbTransaction } from '@/lib/server/finance';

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

  const { searchParams } = new URL(request.url);
  const skip = Number(searchParams.get('skip') ?? '0');
  const limit = Number(searchParams.get('limit') ?? '10000');

  const transactions = await query<DbTransaction>(
    `SELECT id, amount, type, category, date, description, user_id, account_id, to_account_id, split_group_id
     FROM transactions
     WHERE user_id = $1
     ORDER BY date DESC
     OFFSET $2 LIMIT $3`,
    [user.id, Number.isFinite(skip) ? skip : 0, Number.isFinite(limit) ? limit : 10000]
  );

  return NextResponse.json(transactions);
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

  const created = await queryOne<DbTransaction>(
    `INSERT INTO transactions (
      amount, type, category, description, date, user_id, account_id, to_account_id, split_group_id
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING id, amount, type, category, date, description, user_id, account_id, to_account_id, split_group_id`,
    [
      Number(body.amount),
      body.type,
      body.category,
      body.description ?? null,
      toIstTimestamp(body.date || new Date()),
      user.id,
      accountId,
      toAccountId,
      body.split_group_id ?? null,
    ]
  );

  return NextResponse.json(created);
}
