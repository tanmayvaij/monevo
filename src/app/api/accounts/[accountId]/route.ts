import { NextResponse } from 'next/server';
import { getPool, query, queryOne, toIstTimestamp } from '@/lib/server/db';
import { getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';
import { DbAccount, DbTransaction } from '@/lib/server/finance';

const ALLOWED_ACCOUNT_FIELDS = [
  'name',
  'type',
  'asset_class',
  'asset_subclass',
  'credit_limit',
  'billing_date',
  'due_date',
  'salary_amount',
  'salary_account_id',
  'interest_rate',
  'compounding_frequency',
  'maturity_date',
] as const;

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ accountId: string }> }
) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const { accountId: accountIdStr } = await params;
  const accountId = Number(accountIdStr);
  if (!Number.isFinite(accountId)) {
    return NextResponse.json({ detail: 'Invalid account ID' }, { status: 400 });
  }

  const account = await queryOne<DbAccount>(
    `SELECT * FROM accounts WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [accountId, user.id]
  );
  if (!account) {
    return NextResponse.json({ detail: 'Account not found' }, { status: 404 });
  }

  const body = await request.json();

  if (Object.prototype.hasOwnProperty.call(body, 'balance') && body.balance !== null && body.balance !== undefined) {
    const targetBalance = Number(body.balance);
    const balanceDate = body.balance_date ? toIstTimestamp(body.balance_date) : null;

    const transactions = await query<DbTransaction>(
      `SELECT id, amount, type, category, date, description, user_id, account_id, to_account_id, split_group_id
       FROM transactions WHERE user_id = $1`,
      [user.id]
    );

    const inflowSet = new Set([
      'income',
      'investment_withdrawn',
      'loan_repaid',
      'initial_investment',
      'initial_loan_given',
      'opening_balance',
      'reimbursement_received',
      'initial_receivable',
    ]);
    const outflowSet = new Set([
      'expense',
      'investment',
      'loan_given',
      'transfer',
      'reimbursable_expense',
    ]);

    let accInflows = 0;
    let accOutflows = 0;
    for (const t of transactions) {
      if (t.account_id === account.id) {
        if (inflowSet.has(t.type)) accInflows += t.amount;
        if (outflowSet.has(t.type)) accOutflows += t.amount;
      }
      if (t.to_account_id === account.id && (t.type === 'transfer' || t.type === 'investment')) {
        accInflows += t.amount;
      }
    }

    const currentBalance = accInflows - accOutflows;
    const difference = targetBalance - currentBalance;

    const initialTx = await queryOne<DbTransaction>(
      `SELECT * FROM transactions
       WHERE (
         (account_id = $1 AND type IN ('opening_balance', 'initial_investment', 'initial_loan_given', 'initial_receivable'))
         OR (to_account_id = $1 AND type = 'transfer')
       )
       ORDER BY date ASC
       LIMIT 1`,
      [account.id]
    );

    if (initialTx) {
      let nextAmount = initialTx.amount;
      let nextDate = initialTx.date;
      let nextType = initialTx.type;
      let nextAccountId = initialTx.account_id;
      let nextToAccountId = initialTx.to_account_id;

      if (Math.abs(difference) > 0.001) {
        nextAmount += difference;
      }
      if (balanceDate) {
        nextDate = balanceDate;
      }
      if (Object.prototype.hasOwnProperty.call(body, 'from_account_id')) {
        const fromAccId = body.from_account_id;
        if (fromAccId) {
          nextType = 'transfer';
          nextAccountId = Number(fromAccId);
          nextToAccountId = account.id;
        } else {
          nextType = 'opening_balance';
          nextAccountId = account.id;
          nextToAccountId = null;
        }
      }

      await query(
        `UPDATE transactions
         SET amount = $1, date = $2, type = $3, account_id = $4, to_account_id = $5
         WHERE id = $6`,
        [nextAmount, nextDate, nextType, nextAccountId, nextToAccountId, initialTx.id]
      );
    }
  }

  const updates: string[] = [];
  const values: unknown[] = [];

  for (const field of ALLOWED_ACCOUNT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      let val = body[field];
      if (field === 'maturity_date' && val) {
        val = toIstTimestamp(val);
      }
      values.push(val);
      updates.push(`${field} = $${values.length}`);
    }
  }

  if (updates.length === 0) {
    const refreshed = await queryOne<DbAccount>(
      `SELECT * FROM accounts WHERE id = $1 LIMIT 1`,
      [account.id]
    );
    return NextResponse.json(refreshed ?? account);
  }

  values.push(account.id, user.id);
  const updated = await queryOne<DbAccount>(
    `UPDATE accounts SET ${updates.join(', ')}
     WHERE id = $${values.length - 1} AND user_id = $${values.length}
     RETURNING id, name, type, asset_class, asset_subclass, credit_limit, billing_date, due_date,
               salary_amount, salary_account_id, interest_rate, compounding_frequency, maturity_date, user_id`,
    values
  );

  return NextResponse.json(updated ?? account);
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ accountId: string }> }
) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const { accountId: accountIdStr } = await params;
  const accountId = Number(accountIdStr);
  if (!Number.isFinite(accountId)) {
    return NextResponse.json({ detail: 'Invalid account ID' }, { status: 400 });
  }

  const account = await queryOne<{ id: number }>(
    `SELECT id FROM accounts WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [accountId, user.id]
  );
  if (!account) {
    return NextResponse.json({ detail: 'Account not found' }, { status: 404 });
  }

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `UPDATE accounts SET salary_account_id = NULL WHERE salary_account_id = $1 AND user_id = $2`,
      [accountId, user.id]
    );
    await client.query(
      `DELETE FROM transactions WHERE account_id = $1 OR to_account_id = $1`,
      [accountId]
    );
    await client.query(
      `DELETE FROM recurring_transactions WHERE account_id = $1 OR to_account_id = $1`,
      [accountId]
    );
    await client.query(
      `DELETE FROM accounts WHERE id = $1 AND user_id = $2`,
      [accountId, user.id]
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return NextResponse.json({ message: 'Account deleted successfully' });
}
