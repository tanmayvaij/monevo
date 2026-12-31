import crypto from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(process.env.SECRET_KEY || 'secret');
}

export const MCP_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers':
    'Authorization, Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version',
  'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
};

export function corsOptionsResponse(): Response {
  return new Response(null, { status: 204, headers: MCP_CORS_HEADERS });
}

export function getRequestOrigin(request: Request): string {
  const fwdHost = request.headers.get('x-forwarded-host');
  const fwdProto = request.headers.get('x-forwarded-proto') || 'https';
  if (fwdHost) {
    return `${fwdProto}://${fwdHost}`.replace(/\/$/, '');
  }
  const url = new URL(request.url);
  return url.origin;
}

export interface RegisteredOAuthClient {
  client_id: string;
  client_name: string;
  redirect_uris: string[];
}

export async function createOAuthClientId(
  clientName: string,
  redirectUris: string[]
): Promise<string> {
  return new SignJWT({
    type: 'oauth_client',
    client_name: clientName,
    redirect_uris: redirectUris,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .sign(getSecretKey());
}

export async function verifyOAuthClientId(
  clientId: string
): Promise<RegisteredOAuthClient | null> {
  try {
    const { payload } = await jwtVerify(clientId, getSecretKey(), {
      algorithms: ['HS256'],
    });
    if (
      payload.type !== 'oauth_client' ||
      !Array.isArray(payload.redirect_uris)
    ) {
      return null;
    }
    return {
      client_id: clientId,
      client_name:
        typeof payload.client_name === 'string'
          ? payload.client_name
          : 'MCP Client',
      redirect_uris: payload.redirect_uris.filter(
        (u): u is string => typeof u === 'string'
      ),
    };
  } catch {
    return null;
  }
}

export async function createAuthorizationCode(params: {
  email: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  codeChallengeMethod: string;
}): Promise<string> {
  return new SignJWT({
    sub: params.email,
    type: 'oauth_code',
    client_id: params.clientId,
    redirect_uri: params.redirectUri,
    code_challenge: params.codeChallenge,
    code_challenge_method: params.codeChallengeMethod,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(getSecretKey());
}

export interface VerifiedAuthorizationCode {
  email: string;
  client_id: string;
  redirect_uri: string;
  code_challenge: string;
  code_challenge_method: string;
}

export async function verifyAuthorizationCode(
  code: string
): Promise<VerifiedAuthorizationCode | null> {
  try {
    const { payload } = await jwtVerify(code, getSecretKey(), {
      algorithms: ['HS256'],
    });
    if (
      payload.type !== 'oauth_code' ||
      typeof payload.sub !== 'string' ||
      typeof payload.client_id !== 'string' ||
      typeof payload.redirect_uri !== 'string' ||
      typeof payload.code_challenge !== 'string'
    ) {
      return null;
    }
    return {
      email: payload.sub,
      client_id: payload.client_id,
      redirect_uri: payload.redirect_uri,
      code_challenge: payload.code_challenge,
      code_challenge_method:
        typeof payload.code_challenge_method === 'string'
          ? payload.code_challenge_method
          : 'S256',
    };
  } catch {
    return null;
  }
}

export function verifyPkceS256(
  codeVerifier: string,
  expectedChallenge: string
): boolean {
  const hash = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');
  return hash === expectedChallenge;
}

export function isAllowedRedirectUri(uri: string): boolean {
  try {
    const parsed = new URL(uri);
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
