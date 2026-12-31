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

const ALLOWED_TX_FIELDS = [
  'amount',
  'type',
  'category',
  'description',
  'date',
  'account_id',
  'to_account_id',
  'split_group_id',
] as const;

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ transactionId: string }> }
) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const { transactionId: txIdStr } = await params;
  const transactionId = Number(txIdStr);
  if (!Number.isFinite(transactionId)) {
    return NextResponse.json({ detail: 'Invalid transaction ID' }, { status: 400 });
  }

  const existing = await queryOne<DbTransaction>(
    `SELECT * FROM transactions WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [transactionId, user.id]
  );
  if (!existing) {
    return NextResponse.json({ detail: 'Transaction not found' }, { status: 404 });
  }

  const body = await request.json();

  if (Object.prototype.hasOwnProperty.call(body, 'account_id')) {
    if (!(await verifyAccountOwnership(body.account_id, user.id))) {
      return NextResponse.json({ detail: 'Account not found' }, { status: 404 });
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'to_account_id')) {
    if (!(await verifyAccountOwnership(body.to_account_id, user.id))) {
      return NextResponse.json({ detail: 'Destination account not found' }, { status: 404 });
    }
  }

  const updates: string[] = [];
  const values: unknown[] = [];

  for (const field of ALLOWED_TX_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      let val = body[field];
      if (field === 'date' && val) val = toIstTimestamp(val);
      if (field === 'amount' && val !== null && val !== undefined) val = Number(val);
      values.push(val);
      updates.push(`${field} = $${values.length}`);
    }
  }

  if (updates.length === 0) {
    return NextResponse.json(existing);
  }

  values.push(transactionId, user.id);
  const updated = await queryOne<DbTransaction>(
    `UPDATE transactions SET ${updates.join(', ')}
     WHERE id = $${values.length - 1} AND user_id = $${values.length}
     RETURNING id, amount, type, category, date, description, user_id, account_id, to_account_id, split_group_id`,
    values
  );

  return NextResponse.json(updated ?? existing);
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ transactionId: string }> }
) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const { transactionId: txIdStr } = await params;
  const transactionId = Number(txIdStr);
  if (!Number.isFinite(transactionId)) {
    return NextResponse.json({ detail: 'Invalid transaction ID' }, { status: 400 });
  }

  const tx = await queryOne<{ id: number; split_group_id: string | null }>(
    `SELECT id, split_group_id FROM transactions WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [transactionId, user.id]
  );
  if (!tx) {
    return NextResponse.json({ detail: 'Transaction not found' }, { status: 404 });
  }

  if (tx.split_group_id) {
    await query(
      `DELETE FROM transactions WHERE split_group_id = $1 AND user_id = $2`,
      [tx.split_group_id, user.id]
    );
  } else {
    await query(
      `DELETE FROM transactions WHERE id = $1 AND user_id = $2`,
      [transactionId, user.id]
    );
  }

  return NextResponse.json({ message: 'Transaction deleted successfully' });
}
