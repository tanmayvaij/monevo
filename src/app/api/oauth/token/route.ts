import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/server/db';
import {
  createAccessToken,
  createRefreshToken,
  DbUser,
  verifyToken,
} from '@/lib/server/auth';
import {
  corsOptionsResponse,
  MCP_CORS_HEADERS,
  verifyAuthorizationCode,
  verifyPkceS256,
} from '@/lib/server/oauth';

function extractBasicClientId(request: Request): string {
  const auth = request.headers.get('authorization');
  if (!auth || !auth.startsWith('Basic ')) return '';
  try {
    const decoded = Buffer.from(auth.slice(6).trim(), 'base64').toString('utf8');
    const idx = decoded.indexOf(':');
    return idx >= 0 ? decodeURIComponent(decoded.slice(0, idx)) : decoded;
  } catch {
    return '';
  }
}

export async function OPTIONS() {
  return corsOptionsResponse();
}

async function parseTokenBody(request: Request): Promise<Record<string, string>> {
  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('application/x-www-form-urlencoded')) {
    const text = await request.text();
    const params = new URLSearchParams(text);
    const out: Record<string, string> = {};
    params.forEach((v, k) => {
      out[k] = v;
    });
    return out;
  }
  const json = await request.json();
  const out: Record<string, string> = {};
  if (json && typeof json === 'object') {
    for (const [k, v] of Object.entries(json)) {
      if (typeof v === 'string') out[k] = v;
    }
  }
  return out;
}

export async function POST(request: Request) {
  try {
    const body = await parseTokenBody(request);
    const grantType = body.grant_type;
    const expiresInSeconds =
      Number(process.env.ACCESS_TOKEN_EXPIRE_MINUTES || '1440') * 60;

    if (grantType === 'authorization_code') {
      const code = body.code || '';
      const redirectUri = body.redirect_uri || '';
      const clientId = body.client_id || extractBasicClientId(request);
      const codeVerifier = body.code_verifier || '';

      const verified = await verifyAuthorizationCode(code);
      if (!verified) {
        return NextResponse.json(
          { error: 'invalid_grant', error_description: 'Invalid or expired authorization code.' },
          { status: 400 }
        );
      }

      if (verified.client_id !== clientId || verified.redirect_uri !== redirectUri) {
        return NextResponse.json(
          { error: 'invalid_grant', error_description: 'client_id or redirect_uri mismatch.' },
          { status: 400 }
        );
      }

      if (!codeVerifier || !verifyPkceS256(codeVerifier, verified.code_challenge)) {
        return NextResponse.json(
          { error: 'invalid_grant', error_description: 'Invalid PKCE code_verifier.' },
          { status: 400 }
        );
      }

      const user = await queryOne<DbUser>(
        `SELECT id, email FROM users WHERE email = $1 LIMIT 1`,
        [verified.email]
      );
      if (!user) {
        return NextResponse.json({ error: 'invalid_grant' }, { status: 400 });
      }

      const [access_token, refresh_token] = await Promise.all([
        createAccessToken(user.email),
        createRefreshToken(user.email),
      ]);

      return NextResponse.json(
        {
          access_token,
          token_type: 'Bearer',
          expires_in: expiresInSeconds,
          refresh_token,
        },
        { headers: MCP_CORS_HEADERS }
      );
    }

    if (grantType === 'refresh_token') {
      const refreshToken = body.refresh_token || '';
      const email = await verifyToken(refreshToken, 'refresh');
      if (!email) {
        return NextResponse.json(
          { error: 'invalid_grant', error_description: 'Invalid refresh token.' },
          { status: 400 }
        );
      }

      const user = await queryOne<DbUser>(
        `SELECT id, email FROM users WHERE email = $1 LIMIT 1`,
        [email]
      );
      if (!user) {
        return NextResponse.json({ error: 'invalid_grant' }, { status: 400 });
      }

      const [access_token, new_refresh_token] = await Promise.all([
        createAccessToken(user.email),
        createRefreshToken(user.email),
      ]);

      return NextResponse.json(
        {
          access_token,
          token_type: 'Bearer',
          expires_in: expiresInSeconds,
          refresh_token: new_refresh_token,
        },
        { headers: MCP_CORS_HEADERS }
      );
    }

    return NextResponse.json(
      { error: 'unsupported_grant_type' },
      { status: 400 }
    );
  } catch {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }
}
