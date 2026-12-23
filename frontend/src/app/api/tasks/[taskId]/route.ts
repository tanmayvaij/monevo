import { NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/server/db';
import { getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const { taskId: taskIdStr } = await params;
  const taskId = Number(taskIdStr);
  if (!Number.isFinite(taskId)) {
    return NextResponse.json({ detail: 'Invalid task ID' }, { status: 400 });
  }

  const existing = await queryOne(
    `SELECT id, title, description, due_date, is_completed, user_id
     FROM tasks WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [taskId, user.id]
  );
  if (!existing) {
    return NextResponse.json({ detail: 'Task not found' }, { status: 404 });
  }

  const body = await request.json();
  const updates: string[] = [];
  const values: unknown[] = [];

  for (const field of ['title', 'description', 'due_date', 'is_completed'] as const) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      let val = body[field];
      if (field === 'due_date') val = val ? new Date(val) : null;
      values.push(val);
      updates.push(`${field} = $${values.length}`);
    }
  }

  if (updates.length === 0) {
    return NextResponse.json(existing);
  }

  values.push(taskId, user.id);
  const updated = await queryOne(
    `UPDATE tasks SET ${updates.join(', ')}
     WHERE id = $${values.length - 1} AND user_id = $${values.length}
     RETURNING id, title, description, due_date, is_completed, user_id`,
    values
  );

  return NextResponse.json(updated ?? existing);
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const { taskId: taskIdStr } = await params;
  const taskId = Number(taskIdStr);
  if (!Number.isFinite(taskId)) {
    return NextResponse.json({ detail: 'Invalid task ID' }, { status: 400 });
  }

  const existing = await queryOne<{ id: number }>(
    `SELECT id FROM tasks WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [taskId, user.id]
  );
  if (!existing) {
    return NextResponse.json({ detail: 'Task not found' }, { status: 404 });
  }

  await query(`DELETE FROM tasks WHERE id = $1 AND user_id = $2`, [taskId, user.id]);
  return new NextResponse(null, { status: 204 });
}
