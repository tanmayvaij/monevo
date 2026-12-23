import { NextResponse } from 'next/server';
import { getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';

export async function GET(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();
  return NextResponse.json(user);
}
