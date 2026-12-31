import { NextResponse } from 'next/server';
import {
  corsOptionsResponse,
  createOAuthClientId,
  isAllowedRedirectUri,
  MCP_CORS_HEADERS,
} from '@/lib/server/oauth';

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const clientName =
      typeof body?.client_name === 'string' && body.client_name.trim()
        ? body.client_name.trim()
        : 'MCP Client';

    const redirectUris = Array.isArray(body?.redirect_uris)
      ? body.redirect_uris.filter(
          (u: unknown): u is string => typeof u === 'string' && isAllowedRedirectUri(u)
        )
      : [];

    if (redirectUris.length === 0) {
      return NextResponse.json(
        {
          error: 'invalid_redirect_uri',
          error_description:
            'At least one valid redirect_uri (https:// or http://localhost / 127.0.0.1) is required.',
        },
        { status: 400 }
      );
    }

    const client_id = await createOAuthClientId(clientName, redirectUris);

    return NextResponse.json(
      {
        client_id,
        client_name: clientName,
        redirect_uris: redirectUris,
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
      },
      { status: 201, headers: MCP_CORS_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: 'invalid_client_metadata' },
      { status: 400 }
    );
  }
}
