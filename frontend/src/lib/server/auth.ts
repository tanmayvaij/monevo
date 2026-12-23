import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { NextResponse } from 'next/server';
import { queryOne } from './db';

export interface DbUser {
  id: number;
  username: string | null;
  email: string;
  full_name: string | null;
  hashed_password?: string | null;
  currency: string | null;
  email_notifications_enabled: boolean;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.SECRET_KEY || 'secret';
  return new TextEncoder().encode(secret);
}

const ACCESS_TOKEN_EXPIRE_MINUTES = Number(
  process.env.ACCESS_TOKEN_EXPIRE_MINUTES || '1440'
);
const REFRESH_TOKEN_EXPIRE_MINUTES = Number(
  process.env.REFRESH_TOKEN_EXPIRE_MINUTES || '43200'
);

export async function verifyPassword(
  plainPassword: string,
  hashedPassword: string
): Promise<boolean> {
  return bcrypt.compare(plainPassword, hashedPassword);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function createAccessToken(email: string): Promise<string> {
  return new SignJWT({ sub: email, type: 'access' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_EXPIRE_MINUTES}m`)
    .sign(getSecretKey());
}

export async function createRefreshToken(email: string): Promise<string> {
  return new SignJWT({ sub: email, type: 'refresh' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${REFRESH_TOKEN_EXPIRE_MINUTES}m`)
    .sign(getSecretKey());
}

export async function verifyToken(
  token: string,
  expectedType: 'access' | 'refresh'
): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ['HS256'],
    });
    if (
      typeof payload.sub !== 'string' ||
      payload.type !== expectedType
    ) {
      return null;
    }
    return payload.sub;
  } catch {
    return null;
  }
}

export async function getCurrentUser(request: Request): Promise<DbUser | null> {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return null;
  }

  const email = await verifyToken(token, 'access');
  if (!email) {
    return null;
  }

  return queryOne<DbUser>(
    `SELECT id, username, email, full_name, currency, email_notifications_enabled
     FROM users
     WHERE email = $1
     LIMIT 1`,
    [email]
  );
}

export function unauthorizedResponse(
  detail = 'Could not validate credentials'
): NextResponse {
  return NextResponse.json(
    { detail },
    {
      status: 401,
      headers: { 'WWW-Authenticate': 'Bearer' },
    }
  );
}
