import { NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/server/db';
import { getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';

export async function GET(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const tasks = await query(
    `SELECT id, title, description, due_date, is_completed, user_id
     FROM tasks
     WHERE user_id = $1
     ORDER BY due_date ASC NULLS LAST, id DESC`,
    [user.id]
  );

  return NextResponse.json(tasks);
}

export async function POST(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const body = await request.json();
  const created = await queryOne(
    `INSERT INTO tasks (title, description, due_date, is_completed, user_id)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, title, description, due_date, is_completed, user_id`,
    [
      body.title,
      body.description ?? null,
      body.due_date ? new Date(body.due_date) : null,
      Boolean(body.is_completed ?? false),
      user.id,
    ]
  );

  return NextResponse.json(created, { status: 201 });
}
