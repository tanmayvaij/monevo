import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/server/db';
import { DbUser, getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';

export async function PATCH(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const body = await request.json();
  const updates: string[] = [];
  const params: unknown[] = [];

  if (typeof body?.currency === 'string') {
    params.push(body.currency);
    updates.push(`currency = $${params.length}`);
  }
  if (typeof body?.email_notifications_enabled === 'boolean') {
    params.push(body.email_notifications_enabled);
    updates.push(`email_notifications_enabled = $${params.length}`);
  }

  if (updates.length === 0) {
    return NextResponse.json(user);
  }

  params.push(user.id);
  const updated = await queryOne<DbUser>(
    `UPDATE users SET ${updates.join(', ')}
     WHERE id = $${params.length}
     RETURNING id, username, email, full_name, currency, email_notifications_enabled`,
    params
  );

  return NextResponse.json(updated ?? user);
}
