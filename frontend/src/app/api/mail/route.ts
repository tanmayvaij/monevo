import { NextResponse } from 'next/server';
import { query } from '@/lib/server/db';
import { getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';

export async function GET(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const emails = await query(
    `SELECT id, to_email, subject, body, sent_at, resend_id, user_id
     FROM sent_emails
     WHERE user_id = $1
     ORDER BY sent_at DESC`,
    [user.id]
  );

  return NextResponse.json(emails);
}
