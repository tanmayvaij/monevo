import { NextResponse } from 'next/server';
import { query, queryOne, toIstTimestamp } from '@/lib/server/db';
import { getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';

export async function POST(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const body = await request.json();
  const fromId = Number(body.from_account_id);
  const toId = Number(body.to_account_id);

  const [fromAcc, toAcc] = await Promise.all([
    queryOne<{ id: number; name: string }>(
      `SELECT id, name FROM accounts WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [fromId, user.id]
    ),
    queryOne<{ id: number; name: string }>(
      `SELECT id, name FROM accounts WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [toId, user.id]
    ),
  ]);

  if (!fromAcc || !toAcc) {
    return NextResponse.json({ detail: 'One or both accounts not found' }, { status: 404 });
  }

  const dateToUse = toIstTimestamp(body.date || new Date());
  await query(
    `INSERT INTO transactions (
      amount, type, category, description, date, user_id, account_id, to_account_id, split_group_id
    ) VALUES ($1, 'transfer', $2, $3, $4, $5, $6, $7, $8)`,
    [
      Number(body.amount),
      body.category || 'Internal Transfer',
      body.description || `Transfer from ${fromAcc.name} to ${toAcc.name}`,
      dateToUse,
      user.id,
      fromAcc.id,
      toAcc.id,
      body.split_group_id ?? null,
    ]
  );

  return NextResponse.json({ message: 'Transfer successful' });
}
