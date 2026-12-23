import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/server/db';
import {
  createAccessToken,
  createRefreshToken,
  DbUser,
  verifyPassword,
} from '@/lib/server/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!username || !password) {
      return NextResponse.json(
        { detail: 'Invalid username or password' },
        { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } }
      );
    }

    const user = await queryOne<DbUser>(
      `SELECT id, username, email, full_name, hashed_password, currency, email_notifications_enabled
       FROM users
       WHERE LOWER(username) = $1 OR LOWER(email) = $1
       LIMIT 1`,
      [username]
    );

    if (!user || !user.hashed_password || !(await verifyPassword(password, user.hashed_password))) {
      return NextResponse.json(
        { detail: 'Invalid username or password' },
        { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } }
      );
    }

    const [access_token, refresh_token] = await Promise.all([
      createAccessToken(user.email),
      createRefreshToken(user.email),
    ]);

    return NextResponse.json({
      access_token,
      token_type: 'bearer',
      refresh_token,
    });
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ detail: 'Internal server error' }, { status: 500 });
  }
}
