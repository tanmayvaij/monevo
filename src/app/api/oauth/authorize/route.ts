import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/server/db';
import { DbUser, verifyPassword } from '@/lib/server/auth';
import {
  createAuthorizationCode,
  isAllowedRedirectUri,
  verifyOAuthClientId,
} from '@/lib/server/oauth';

function escapeHtml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderAuthorizePage(params: {
  clientName: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  state: string;
  error?: string;
}): NextResponse {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Authorize MCP Access — VittOS</title>
  <style>
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #f8faf9; color: #111827; padding: 20px; }
    .card { width: 100%; max-width: 400px; background: #ffffff; border: 1px solid #e4ebe7; border-radius: 16px; padding: 28px; box-shadow: 0 8px 30px rgba(15, 23, 42, 0.06); }
    .badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; background: #e3f6eb; color: #109958; font-size: 12px; font-weight: 600; margin-bottom: 14px; }
    h1 { font-size: 20px; font-weight: 600; margin: 0 0 6px; }
    p { font-size: 13px; color: #64748b; margin: 0 0 20px; line-height: 1.5; }
    label { display: block; font-size: 12px; font-weight: 600; color: #334155; margin-bottom: 6px; }
    input[type="text"], input[type="password"] { width: 100%; padding: 10px 12px; border: 1px solid #dbe4df; border-radius: 10px; font-size: 14px; margin-bottom: 14px; outline: none; }
    input:focus { border-color: #109958; box-shadow: 0 0 0 3px rgba(16, 153, 88, 0.12); }
    button { width: 100%; padding: 11px; border: 0; border-radius: 10px; background: #109958; color: #ffffff; font-size: 14px; font-weight: 600; cursor: pointer; }
    button:hover { background: #0d854b; }
    .error { background: #fef2f2; border: 1px solid #fecaca; color: #b91c1c; font-size: 13px; padding: 10px 12px; border-radius: 10px; margin-bottom: 14px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">VittOS OAuth 2.0</div>
    <h1>Authorize ${escapeHtml(params.clientName)}</h1>
    <p>Sign in with your VittOS account to grant MCP access to your accounts, transactions, transfers, and financial summary.</p>
    ${params.error ? `<div class="error">${escapeHtml(params.error)}</div>` : ''}
    <form method="POST" action="/api/oauth/authorize">
      <input type="hidden" name="client_id" value="${escapeHtml(params.clientId)}" />
      <input type="hidden" name="redirect_uri" value="${escapeHtml(params.redirectUri)}" />
      <input type="hidden" name="code_challenge" value="${escapeHtml(params.codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="${escapeHtml(params.codeChallengeMethod)}" />
      <input type="hidden" name="state" value="${escapeHtml(params.state)}" />
      <label for="username">Username or Email</label>
      <input id="username" name="username" type="text" required autocomplete="username" />
      <label for="password">Password</label>
      <input id="password" name="password" type="password" required autocomplete="current-password" />
      <button type="submit">Authorize &amp; Connect</button>
    </form>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    status: params.error ? 401 : 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

async function validateAuthorizeParams(params: {
  responseType: string | null;
  clientId: string | null;
  redirectUri: string | null;
  codeChallenge: string | null;
  codeChallengeMethod: string | null;
}) {
  if (params.responseType && params.responseType !== 'code') {
    return { error: 'Unsupported response_type. Expected "code".' };
  }
  if (!params.clientId || !params.redirectUri) {
    return { error: 'Missing client_id or redirect_uri.' };
  }
  if (!isAllowedRedirectUri(params.redirectUri)) {
    return { error: 'Invalid redirect_uri.' };
  }
  if (!params.codeChallenge || params.codeChallengeMethod !== 'S256') {
    return { error: 'PKCE with code_challenge_method=S256 is required.' };
  }

  const registered = await verifyOAuthClientId(params.clientId);
  if (registered && !registered.redirect_uris.includes(params.redirectUri)) {
    return { error: 'redirect_uri does not match registered client.' };
  }

  return {
    clientName: registered?.client_name || 'MCP Client',
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const responseType = searchParams.get('response_type');
  const clientId = searchParams.get('client_id');
  const redirectUri = searchParams.get('redirect_uri');
  const codeChallenge = searchParams.get('code_challenge');
  const codeChallengeMethod = searchParams.get('code_challenge_method');
  const state = searchParams.get('state') || '';

  const check = await validateAuthorizeParams({
    responseType,
    clientId,
    redirectUri,
    codeChallenge,
    codeChallengeMethod,
  });

  if ('error' in check) {
    return NextResponse.json(
      { error: 'invalid_request', error_description: check.error },
      { status: 400 }
    );
  }

  return renderAuthorizePage({
    clientName: check.clientName,
    clientId: clientId!,
    redirectUri: redirectUri!,
    codeChallenge: codeChallenge!,
    codeChallengeMethod: codeChallengeMethod!,
    state,
  });
}

export async function POST(request: Request) {
  const form = await request.formData();
  const clientId = String(form.get('client_id') || '');
  const redirectUri = String(form.get('redirect_uri') || '');
  const codeChallenge = String(form.get('code_challenge') || '');
  const codeChallengeMethod = String(form.get('code_challenge_method') || '');
  const state = String(form.get('state') || '');
  const username = String(form.get('username') || '').trim().toLowerCase();
  const password = String(form.get('password') || '');

  const check = await validateAuthorizeParams({
    responseType: 'code',
    clientId,
    redirectUri,
    codeChallenge,
    codeChallengeMethod,
  });

  if ('error' in check) {
    return NextResponse.json(
      { error: 'invalid_request', error_description: check.error },
      { status: 400 }
    );
  }

  const user = await queryOne<DbUser>(
    `SELECT id, username, email, full_name, hashed_password, currency
     FROM users
     WHERE LOWER(username) = $1 OR LOWER(email) = $1
     LIMIT 1`,
    [username]
  );

  if (
    !user ||
    !user.hashed_password ||
    !(await verifyPassword(password, user.hashed_password))
  ) {
    return renderAuthorizePage({
      clientName: check.clientName,
      clientId,
      redirectUri,
      codeChallenge,
      codeChallengeMethod,
      state,
      error: 'Invalid username or password.',
    });
  }

  const code = await createAuthorizationCode({
    email: user.email,
    clientId,
    redirectUri,
    codeChallenge,
    codeChallengeMethod,
  });

  const redirectTarget = new URL(redirectUri);
  redirectTarget.searchParams.set('code', code);
  if (state) {
    redirectTarget.searchParams.set('state', state);
  }

  return NextResponse.redirect(redirectTarget.toString(), { status: 302 });
}
