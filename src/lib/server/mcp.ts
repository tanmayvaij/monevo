import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { DbUser } from './auth';
import { getPool, query, queryOne, toIstMonthStr, toIstTimestamp } from './db';
import { computeFinanceSummary, DbAccount, DbTransaction } from './finance';

function jsonResult(data: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
  };
}

function errorResult(message: string) {
  return {
    isError: true,
    content: [{ type: 'text' as const, text: JSON.stringify({ error: message }) }],
  };
}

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

export function createVittosMcpServer(user: DbUser): McpServer {
  const server = new McpServer({
    name: 'vittos-mcp',
    version: '1.0.0',
  });

  // 1. Finance Summary
  server.registerTool(
    'get_finance_summary',
    {
      title: 'Get Finance Summary',
      description:
        'Get the complete financial summary including net worth, liquid balance, total invested, total lent/owed, credit debt, per-account balances, monthly/daily trends, and balance history.',
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      const summary = await computeFinanceSummary(user.id);
      return jsonResult(summary);
    }
  );

  // 2. User Profile & Preferences
  server.registerTool(
    'get_current_user',
    {
      title: 'Get Current User',
      description: 'Get the authenticated user profile and currency preference.',
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => jsonResult(user)
  );

  server.registerTool(
    'update_user_preferences',
    {
      title: 'Update User Preferences',
      description: 'Update user preferences such as display currency (e.g. INR, USD, EUR).',
      inputSchema: {
        currency: z.string().min(1).describe('Currency code, e.g. INR, USD, EUR, GBP'),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ currency }) => {
      const updated = await queryOne<DbUser>(
        `UPDATE users SET currency = $1 WHERE id = $2
         RETURNING id, username, email, full_name, currency`,
        [currency, user.id]
      );
      return jsonResult(updated ?? { ...user, currency });
    }
  );

  // 3. Accounts
  server.registerTool(
    'list_accounts',
    {
      title: 'List Accounts',
      description:
        'List all user accounts with their computed current balances and metadata (savings, cash, credit, loan, investment, borrower, company).',
      inputSchema: {
        type: z
          .string()
          .optional()
          .describe('Optional filter by account type (savings, cash, credit, loan, investment, borrower, company)'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ type }) => {
      const summary = await computeFinanceSummary(user.id);
      const accounts = type
        ? summary.accounts.filter((a) => a.type === type)
        : summary.accounts;
      return jsonResult(accounts);
    }
  );

  server.registerTool(
    'create_account',
    {
      title: 'Create Account',
      description: 'Create a new bank account, cash wallet, credit card, loan, investment, borrower, or company account.',
      inputSchema: {
        name: z.string().min(1).describe('Account name'),
        type: z
          .string()
          .default('savings')
          .describe('Account type: savings, cash, credit, loan, investment, borrower, or company'),
        asset_class: z.string().optional().describe('Optional asset class, e.g. Credit Card, Equity, Debt'),
        asset_subclass: z.string().optional().describe('Optional asset subclass, e.g. Mutual Fund, FD, Gold'),
        credit_limit: z.number().optional().describe('Credit limit for credit cards'),
        billing_date: z.number().int().optional().describe('Billing day of month (1-31)'),
        due_date: z.number().int().optional().describe('Payment due day of month (1-31)'),
        salary_amount: z.number().optional().describe('Monthly salary amount for company accounts'),
        salary_account_id: z.number().int().optional().describe('Target savings account ID for salary'),
        interest_rate: z.number().optional().describe('Interest rate percentage (e.g. for FDs or loans)'),
        compounding_frequency: z.string().optional().describe('Compounding frequency, e.g. quarterly, monthly'),
        maturity_date: z.string().optional().describe('Maturity date in ISO format or YYYY-MM-DDTHH:mm:ss'),
      },
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async (args) => {
      if (!(await verifyAccountOwnership(args.salary_account_id, user.id))) {
        return errorResult('Salary account not found');
      }
      const created = await queryOne<DbAccount>(
        `INSERT INTO accounts (
          name, type, asset_class, asset_subclass, credit_limit, billing_date, due_date,
          salary_amount, salary_account_id, interest_rate, compounding_frequency, maturity_date, user_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        RETURNING id, name, type, asset_class, asset_subclass, credit_limit, billing_date, due_date,
                  salary_amount, salary_account_id, interest_rate, compounding_frequency, maturity_date, user_id`,
        [
          args.name,
          args.type,
          args.asset_class ?? null,
          args.asset_subclass ?? null,
          args.credit_limit ?? null,
          args.billing_date ?? null,
          args.due_date ?? null,
          args.salary_amount ?? null,
          args.salary_account_id ?? null,
          args.interest_rate ?? null,
          args.compounding_frequency ?? null,
          args.maturity_date ? toIstTimestamp(args.maturity_date) : null,
          user.id,
        ]
      );
      return jsonResult(created);
    }
  );

  server.registerTool(
    'update_account',
    {
      title: 'Update Account',
      description: 'Update an existing account metadata or adjust its opening balance.',
      inputSchema: {
        account_id: z.number().int().describe('ID of the account to update'),
        name: z.string().optional(),
        type: z.string().optional(),
        asset_class: z.string().optional(),
        asset_subclass: z.string().optional(),
        balance: z.number().optional().describe('Target current balance to reconcile via initial transaction'),
        balance_date: z.string().optional().describe('Optional date for the initial balance transaction'),
        from_account_id: z.number().int().optional(),
        credit_limit: z.number().optional(),
        billing_date: z.number().int().optional(),
        due_date: z.number().int().optional(),
        salary_amount: z.number().optional(),
        salary_account_id: z.number().int().optional(),
        interest_rate: z.number().optional(),
        compounding_frequency: z.string().optional(),
        maturity_date: z.string().optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (args) => {
      const account = await queryOne<DbAccount>(
        `SELECT * FROM accounts WHERE id = $1 AND user_id = $2 LIMIT 1`,
        [args.account_id, user.id]
      );
      if (!account) return errorResult('Account not found');

      if (args.balance !== undefined) {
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

        const difference = args.balance - (accInflows - accOutflows);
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
          const nextAmount =
            Math.abs(difference) > 0.001 ? initialTx.amount + difference : initialTx.amount;
          const nextDate = args.balance_date
            ? toIstTimestamp(args.balance_date)
            : toIstTimestamp(initialTx.date);
          let nextType = initialTx.type;
          let nextAccountId = initialTx.account_id;
          let nextToAccountId = initialTx.to_account_id;

          if (args.from_account_id !== undefined) {
            if (args.from_account_id) {
              nextType = 'transfer';
              nextAccountId = args.from_account_id;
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

      const fields = [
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

      const updates: string[] = [];
      const values: unknown[] = [];

      for (const field of fields) {
        if (args[field] !== undefined) {
          const val =
            field === 'maturity_date' && args[field]
              ? toIstTimestamp(args[field])
              : args[field];
          values.push(val);
          updates.push(`${field} = $${values.length}`);
        }
      }

      if (updates.length === 0) {
        const refreshed = await queryOne<DbAccount>(
          `SELECT * FROM accounts WHERE id = $1 LIMIT 1`,
          [account.id]
        );
        return jsonResult(refreshed ?? account);
      }

      values.push(account.id, user.id);
      const updated = await queryOne<DbAccount>(
        `UPDATE accounts SET ${updates.join(', ')}
         WHERE id = $${values.length - 1} AND user_id = $${values.length}
         RETURNING id, name, type, asset_class, asset_subclass, credit_limit, billing_date, due_date,
                   salary_amount, salary_account_id, interest_rate, compounding_frequency, maturity_date, user_id`,
        values
      );
      return jsonResult(updated ?? account);
    }
  );

  server.registerTool(
    'delete_account',
    {
      title: 'Delete Account',
      description: 'Delete an account and all associated transactions and recurring transactions.',
      inputSchema: {
        account_id: z.number().int().describe('ID of the account to delete'),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async ({ account_id }) => {
      const account = await queryOne<{ id: number }>(
        `SELECT id FROM accounts WHERE id = $1 AND user_id = $2 LIMIT 1`,
        [account_id, user.id]
      );
      if (!account) return errorResult('Account not found');

      const client = await getPool().connect();
      try {
        await client.query('BEGIN');
        await client.query(
          `UPDATE accounts SET salary_account_id = NULL WHERE salary_account_id = $1 AND user_id = $2`,
          [account_id, user.id]
        );
        await client.query(
          `DELETE FROM transactions WHERE account_id = $1 OR to_account_id = $1`,
          [account_id]
        );
        await client.query(
          `DELETE FROM recurring_transactions WHERE account_id = $1 OR to_account_id = $1`,
          [account_id]
        );
        await client.query(
          `DELETE FROM accounts WHERE id = $1 AND user_id = $2`,
          [account_id, user.id]
        );
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }

      return jsonResult({ message: 'Account deleted successfully', account_id });
    }
  );

  // 4. Transactions
  server.registerTool(
    'list_transactions',
    {
      title: 'List Transactions',
      description:
        'List transactions ordered newest-first, with optional filters for account_id, type, category, month (YYYY-MM in IST), skip, and limit.',
      inputSchema: {
        limit: z.number().int().min(1).max(10000).default(50),
        skip: z.number().int().min(0).default(0),
        account_id: z.number().int().optional(),
        type: z.string().optional(),
        category: z.string().optional(),
        month: z.string().regex(/^\d{4}-\d{2}$/).optional().describe('Filter by IST month YYYY-MM'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ limit, skip, account_id, type, category, month }) => {
      const rows = await query<DbTransaction>(
        `SELECT id, amount, type, category, date, description, user_id, account_id, to_account_id, split_group_id
         FROM transactions
         WHERE user_id = $1
         ORDER BY date DESC`,
        [user.id]
      );

      let filtered = rows;
      if (account_id !== undefined) {
        filtered = filtered.filter(
          (t) => t.account_id === account_id || t.to_account_id === account_id
        );
      }
      if (type) {
        filtered = filtered.filter((t) => t.type === type);
      }
      if (category) {
        const catLower = category.toLowerCase();
        filtered = filtered.filter((t) => t.category.toLowerCase() === catLower);
      }
      if (month) {
        filtered = filtered.filter((t) => toIstMonthStr(t.date) === month);
      }

      return jsonResult(filtered.slice(skip, skip + limit));
    }
  );

  server.registerTool(
    'create_transaction',
    {
      title: 'Create Transaction',
      description:
        'Log a financial transaction (income, expense, investment, investment_withdrawn, loan_given, loan_repaid, reimbursable_expense, reimbursement_received, opening_balance, etc.).',
      inputSchema: {
        amount: z.number().describe('Transaction amount'),
        type: z.string().describe('Transaction type, e.g. expense, income, investment, loan_given, etc.'),
        category: z.string().describe('Category name, e.g. Food, Salary, Groceries, Transport'),
        description: z.string().optional(),
        date: z.string().optional().describe('ISO timestamp or IST local datetime (defaults to now)'),
        account_id: z.number().int().optional(),
        to_account_id: z.number().int().optional(),
        split_group_id: z.string().optional(),
      },
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async (args) => {
      if (!(await verifyAccountOwnership(args.account_id, user.id))) {
        return errorResult('Account not found');
      }
      if (!(await verifyAccountOwnership(args.to_account_id, user.id))) {
        return errorResult('Destination account not found');
      }

      const created = await queryOne<DbTransaction>(
        `INSERT INTO transactions (
          amount, type, category, description, date, user_id, account_id, to_account_id, split_group_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id, amount, type, category, date, description, user_id, account_id, to_account_id, split_group_id`,
        [
          args.amount,
          args.type,
          args.category,
          args.description ?? null,
          toIstTimestamp(args.date || new Date()),
          user.id,
          args.account_id ?? null,
          args.to_account_id ?? null,
          args.split_group_id ?? null,
        ]
      );
      return jsonResult(created);
    }
  );

  server.registerTool(
    'update_transaction',
    {
      title: 'Update Transaction',
      description: 'Update an existing transaction by ID.',
      inputSchema: {
        transaction_id: z.number().int().describe('ID of the transaction to update'),
        amount: z.number().optional(),
        type: z.string().optional(),
        category: z.string().optional(),
        description: z.string().optional(),
        date: z.string().optional(),
        account_id: z.number().int().optional(),
        to_account_id: z.number().int().optional(),
        split_group_id: z.string().optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (args) => {
      const existing = await queryOne<DbTransaction>(
        `SELECT * FROM transactions WHERE id = $1 AND user_id = $2 LIMIT 1`,
        [args.transaction_id, user.id]
      );
      if (!existing) return errorResult('Transaction not found');

      if (!(await verifyAccountOwnership(args.account_id, user.id))) {
        return errorResult('Account not found');
      }
      if (!(await verifyAccountOwnership(args.to_account_id, user.id))) {
        return errorResult('Destination account not found');
      }

      const fields = [
        'amount',
        'type',
        'category',
        'description',
        'date',
        'account_id',
        'to_account_id',
        'split_group_id',
      ] as const;

      const updates: string[] = [];
      const values: unknown[] = [];

      for (const field of fields) {
        if (args[field] !== undefined) {
          const val =
            field === 'date' && args[field]
              ? toIstTimestamp(args[field])
              : args[field];
          values.push(val);
          updates.push(`${field} = $${values.length}`);
        }
      }

      if (updates.length === 0) return jsonResult(existing);

      values.push(args.transaction_id, user.id);
      const updated = await queryOne<DbTransaction>(
        `UPDATE transactions SET ${updates.join(', ')}
         WHERE id = $${values.length - 1} AND user_id = $${values.length}
         RETURNING id, amount, type, category, date, description, user_id, account_id, to_account_id, split_group_id`,
        values
      );
      return jsonResult(updated ?? existing);
    }
  );

  server.registerTool(
    'delete_transaction',
    {
      title: 'Delete Transaction',
      description: 'Delete a transaction by ID (also deletes linked split_group_id transactions if present).',
      inputSchema: {
        transaction_id: z.number().int().describe('ID of the transaction to delete'),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async ({ transaction_id }) => {
      const tx = await queryOne<{ id: number; split_group_id: string | null }>(
        `SELECT id, split_group_id FROM transactions WHERE id = $1 AND user_id = $2 LIMIT 1`,
        [transaction_id, user.id]
      );
      if (!tx) return errorResult('Transaction not found');

      if (tx.split_group_id) {
        await query(
          `DELETE FROM transactions WHERE split_group_id = $1 AND user_id = $2`,
          [tx.split_group_id, user.id]
        );
      } else {
        await query(
          `DELETE FROM transactions WHERE id = $1 AND user_id = $2`,
          [transaction_id, user.id]
        );
      }
      return jsonResult({ message: 'Transaction deleted successfully', transaction_id });
    }
  );

  // 5. Transfers
  server.registerTool(
    'create_transfer',
    {
      title: 'Create Transfer',
      description: 'Transfer funds between two user accounts (e.g. bank to bank, bank to credit card, or split expense share).',
      inputSchema: {
        from_account_id: z.number().int().describe('Source account ID'),
        to_account_id: z.number().int().describe('Destination account ID'),
        amount: z.number().describe('Transfer amount'),
        category: z.string().optional().describe('Category (defaults to Internal Transfer)'),
        description: z.string().optional(),
        date: z.string().optional(),
        split_group_id: z.string().optional(),
      },
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async (args) => {
      const [fromAcc, toAcc] = await Promise.all([
        queryOne<{ id: number; name: string }>(
          `SELECT id, name FROM accounts WHERE id = $1 AND user_id = $2 LIMIT 1`,
          [args.from_account_id, user.id]
        ),
        queryOne<{ id: number; name: string }>(
          `SELECT id, name FROM accounts WHERE id = $1 AND user_id = $2 LIMIT 1`,
          [args.to_account_id, user.id]
        ),
      ]);
      if (!fromAcc || !toAcc) return errorResult('One or both accounts not found');

      await query(
        `INSERT INTO transactions (
          amount, type, category, description, date, user_id, account_id, to_account_id, split_group_id
        ) VALUES ($1, 'transfer', $2, $3, $4, $5, $6, $7, $8)`,
        [
          args.amount,
          args.category || 'Internal Transfer',
          args.description || `Transfer from ${fromAcc.name} to ${toAcc.name}`,
          toIstTimestamp(args.date || new Date()),
          user.id,
          fromAcc.id,
          toAcc.id,
          args.split_group_id ?? null,
        ]
      );
      return jsonResult({ message: 'Transfer successful' });
    }
  );

  // 6. Recurring Transactions / SIPs
  server.registerTool(
    'list_recurring_transactions',
    {
      title: 'List Recurring Transactions',
      description: 'List all recurring transactions and SIP schedules.',
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      const rows = await query(
        `SELECT id, amount, type, category, description, frequency, start_date, next_run_date, is_active,
                user_id, account_id, to_account_id
         FROM recurring_transactions
         WHERE user_id = $1`,
        [user.id]
      );
      return jsonResult(rows);
    }
  );

  server.registerTool(
    'create_recurring_transaction',
    {
      title: 'Create Recurring Transaction',
      description: 'Create a recurring transaction or SIP schedule.',
      inputSchema: {
        amount: z.number(),
        type: z.string().describe('expense, income, or transfer'),
        category: z.string(),
        description: z.string().optional(),
        frequency: z.string().describe('monthly, weekly, daily, or yearly'),
        next_run_date: z.string().describe('Next scheduled run date (ISO or YYYY-MM-DDTHH:mm:ss)'),
        account_id: z.number().int().optional(),
        to_account_id: z.number().int().optional(),
      },
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async (args) => {
      if (!(await verifyAccountOwnership(args.account_id, user.id))) {
        return errorResult('Account not found');
      }
      if (!(await verifyAccountOwnership(args.to_account_id, user.id))) {
        return errorResult('Destination account not found');
      }

      const created = await queryOne(
        `INSERT INTO recurring_transactions (
          amount, type, category, description, frequency, start_date, next_run_date, is_active,
          user_id, account_id, to_account_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, $8, $9, $10)
        RETURNING id, amount, type, category, description, frequency, start_date, next_run_date, is_active,
                  user_id, account_id, to_account_id`,
        [
          args.amount,
          args.type,
          args.category,
          args.description ?? null,
          args.frequency,
          toIstTimestamp(new Date()),
          toIstTimestamp(args.next_run_date),
          user.id,
          args.account_id ?? null,
          args.to_account_id ?? null,
        ]
      );
      return jsonResult(created);
    }
  );

  server.registerTool(
    'delete_recurring_transaction',
    {
      title: 'Delete Recurring Transaction',
      description: 'Delete a recurring transaction / SIP schedule by ID.',
      inputSchema: {
        recurring_id: z.number().int().describe('ID of the recurring transaction to delete'),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async ({ recurring_id }) => {
      const existing = await queryOne<{ id: number }>(
        `SELECT id FROM recurring_transactions WHERE id = $1 AND user_id = $2 LIMIT 1`,
        [recurring_id, user.id]
      );
      if (!existing) return errorResult('Recurring transaction not found');

      await query(
        `DELETE FROM recurring_transactions WHERE id = $1 AND user_id = $2`,
        [recurring_id, user.id]
      );
      return jsonResult({ message: 'Recurring transaction deleted successfully', recurring_id });
    }
  );

  return server;
}
