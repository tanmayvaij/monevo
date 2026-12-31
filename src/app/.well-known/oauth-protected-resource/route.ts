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
      resource: `${origin}/api/mcp`,
      authorization_servers: [origin],
      bearer_methods_supported: ['header'],
      scopes_supported: ['mcp:tools'],
      resource_name: 'VittOS MCP Server',
    },
    { headers: MCP_CORS_HEADERS }
  );
}

export async function OPTIONS() {
  return corsOptionsResponse();
}
