import { NextResponse } from 'next/server';
import {
  corsOptionsResponse,
  getRequestOrigin,
  MCP_CORS_HEADERS,
} from '@/lib/server/oauth';

export async function GET(request: Request) {
  const origin = getRequestOrigin(request);
  return NextResponse.json(
    {
      issuer: origin,
      authorization_endpoint: `${origin}/api/oauth/authorize`,
      token_endpoint: `${origin}/api/oauth/token`,
      registration_endpoint: `${origin}/api/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      scopes_supported: ['mcp:tools'],
      token_endpoint_auth_methods_supported: [
        'none',
        'client_secret_post',
        'client_secret_basic',
      ],
    },
    { headers: MCP_CORS_HEADERS }
  );
}

export async function OPTIONS() {
  return corsOptionsResponse();
}
