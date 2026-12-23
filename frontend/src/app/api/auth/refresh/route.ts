import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/server/db';
import {
  createAccessToken,
  createRefreshToken,
  DbUser,
  unauthorizedResponse,
  verifyToken,
} from '@/lib/server/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const refreshToken = typeof body?.refresh_token === 'string' ? body.refresh_token : '';

    if (!refreshToken) {
      return unauthorizedResponse();
    }

    const email = await verifyToken(refreshToken, 'refresh');
    if (!email) {
      return unauthorizedResponse();
    }

    const user = await queryOne<DbUser>(
      `SELECT id, email FROM users WHERE email = $1 LIMIT 1`,
      [email]
    );
    if (!user) {
      return unauthorizedResponse();
    }

    const [access_token, new_refresh_token] = await Promise.all([
      createAccessToken(user.email),
      createRefreshToken(user.email),
    ]);

    return NextResponse.json({
      access_token,
      token_type: 'bearer',
      refresh_token: new_refresh_token,
    });
  } catch {
    return unauthorizedResponse();
  }
}
