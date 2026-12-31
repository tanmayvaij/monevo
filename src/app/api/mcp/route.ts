import { NextResponse } from 'next/server';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { getCurrentUser } from '@/lib/server/auth';
import { createVittosMcpServer } from '@/lib/server/mcp';
import {
  corsOptionsResponse,
  getRequestOrigin,
  MCP_CORS_HEADERS,
} from '@/lib/server/oauth';

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(MCP_CORS_HEADERS)) {
    if (!headers.has(k)) headers.set(k, v);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function handleMcpRequest(request: Request): Promise<Response> {
  const user = await getCurrentUser(request);
  if (!user) {
    const origin = getRequestOrigin(request);
    return NextResponse.json(
      { detail: 'Authentication required' },
      {
        status: 401,
        headers: {
          ...MCP_CORS_HEADERS,
          'WWW-Authenticate': `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`,
        },
      }
    );
  }

  const server = createVittosMcpServer(user);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  await server.connect(transport);

  try {
    const res = await transport.handleRequest(request);
    return withCors(res);
  } finally {
    await server.close();
  }
}

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function POST(request: Request) {
  return handleMcpRequest(request);
}

export async function GET(request: Request) {
  return handleMcpRequest(request);
}

export async function DELETE(request: Request) {
  return handleMcpRequest(request);
}
