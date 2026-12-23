import { NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/server/db';
import { getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ recurringId: string }> }
) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const { recurringId: idStr } = await params;
  const recurringId = Number(idStr);
  if (!Number.isFinite(recurringId)) {
    return NextResponse.json({ detail: 'Invalid recurring ID' }, { status: 400 });
  }

  const existing = await queryOne<{ id: number }>(
    `SELECT id FROM recurring_transactions WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [recurringId, user.id]
  );
  if (!existing) {
    return NextResponse.json({ detail: 'Recurring transaction not found' }, { status: 404 });
  }

  await query(
    `DELETE FROM recurring_transactions WHERE id = $1 AND user_id = $2`,
    [recurringId, user.id]
  );
  return NextResponse.json({ message: 'Recurring transaction deleted successfully' });
}
