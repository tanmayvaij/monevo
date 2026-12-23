import { NextResponse } from 'next/server';
import { query } from '@/lib/server/db';
import { getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';

export async function GET(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const sessions = await query<{ id: number; title: string; updated_at: Date | string }>(
    `SELECT id, title, updated_at
     FROM chat_sessions
     WHERE user_id = $1
     ORDER BY updated_at DESC`,
    [user.id]
  );

  return NextResponse.json(
    sessions.map((s) => ({
      id: s.id,
      title: s.title,
      updated_at:
        s.updated_at instanceof Date ? s.updated_at.toISOString() : String(s.updated_at),
    }))
  );
}
