import { NextResponse } from 'next/server';
import { getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';
import { computeFinanceSummary } from '@/lib/server/finance';

export async function GET(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const summary = await computeFinanceSummary(user.id);
  return NextResponse.json(summary);
}
