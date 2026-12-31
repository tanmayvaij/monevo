import { NextResponse } from 'next/server';
import { query, queryOne, toIstTimestamp } from '@/lib/server/db';
import { getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';
import { DbAccount } from '@/lib/server/finance';

async function verifyAccountOwnership(
  accountId: number | null | undefined,
  userId: number
): Promise<boolean> {
  if (accountId === null || accountId === undefined) return true;
  const row = await queryOne<{ id: number }>(
    `SELECT id FROM accounts WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [accountId, userId]
  );
  return Boolean(row);
}

export async function GET(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const accounts = await query<DbAccount>(
    `SELECT id, name, type, asset_class, asset_subclass, credit_limit, billing_date, due_date,
            salary_amount, salary_account_id, interest_rate, compounding_frequency, maturity_date, user_id
     FROM accounts
     WHERE user_id = $1`,
    [user.id]
  );

  return NextResponse.json(accounts);
}

export async function POST(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const body = await request.json();
  const salaryAccountId = body.salary_account_id ?? null;

  if (!(await verifyAccountOwnership(salaryAccountId, user.id))) {
    return NextResponse.json({ detail: 'Salary account not found' }, { status: 404 });
  }

  const created = await queryOne<DbAccount>(
    `INSERT INTO accounts (
      name, type, asset_class, asset_subclass, credit_limit, billing_date, due_date,
      salary_amount, salary_account_id, interest_rate, compounding_frequency, maturity_date, user_id
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
    RETURNING id, name, type, asset_class, asset_subclass, credit_limit, billing_date, due_date,
              salary_amount, salary_account_id, interest_rate, compounding_frequency, maturity_date, user_id`,
    [
      body.name,
      body.type ?? 'bank',
      body.asset_class ?? null,
      body.asset_subclass ?? null,
      body.credit_limit ?? null,
      body.billing_date ?? null,
      body.due_date ?? null,
      body.salary_amount ?? null,
      salaryAccountId,
      body.interest_rate ?? null,
      body.compounding_frequency ?? null,
      body.maturity_date ? toIstTimestamp(body.maturity_date) : null,
      user.id,
    ]
  );

  return NextResponse.json(created);
}
