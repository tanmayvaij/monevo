import { NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/server/db';
import { getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const { sessionId: sessionIdStr } = await params;
  const sessionId = Number(sessionIdStr);
  if (!Number.isFinite(sessionId)) {
    return NextResponse.json({ detail: 'Invalid session ID' }, { status: 400 });
  }

  const session = await queryOne<{ id: number }>(
    `SELECT id FROM chat_sessions WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [sessionId, user.id]
  );
  if (!session) {
    return NextResponse.json({ detail: 'Session not found' }, { status: 404 });
  }

  const messages = await query<{ role: string; content: string }>(
    `SELECT role, content
     FROM chat_messages
     WHERE session_id = $1
     ORDER BY timestamp ASC`,
    [sessionId]
  );

  return NextResponse.json(messages);
}
