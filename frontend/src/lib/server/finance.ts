import { query } from './db';

export interface DbAccount {
  id: number;
  name: string;
  type: string;
  asset_class: string | null;
  asset_subclass: string | null;
  credit_limit: number | null;
  billing_date: number | null;
  due_date: number | null;
  salary_amount: number | null;
  salary_account_id: number | null;
  interest_rate: number | null;
  compounding_frequency: string | null;
  maturity_date: Date | string | null;
  user_id: number;
}

export interface DbTransaction {
  id: number;
  amount: number;
  type: string;
  category: string;
  date: Date | string;
  description: string | null;
  user_id: number;
  account_id: number | null;
  to_account_id: number | null;
  split_group_id: string | null;
}

function toDate(val: Date | string): Date {
  return val instanceof Date ? val : new Date(val);
}

function toDateStr(val: Date | string): string {
  return toDate(val).toISOString().slice(0, 10);
}

function toMonthStr(val: Date | string): string {
  return toDate(val).toISOString().slice(0, 7);
}

export async function computeFinanceSummary(userId: number) {
  const transactions = await query<DbTransaction>(
    `SELECT id, amount, type, category, date, description, user_id, account_id, to_account_id, split_group_id
     FROM transactions
     WHERE user_id = $1`,
    [userId]
  );
  const accounts = await query<DbAccount>(
    `SELECT id, name, type, asset_class, asset_subclass, credit_limit, billing_date, due_date,
            salary_amount, salary_account_id, interest_rate, compounding_frequency, maturity_date, user_id
     FROM accounts
     WHERE user_id = $1`,
    [userId]
  );

  let totalIncome = 0;
  let totalExpense = 0;
  for (const t of transactions) {
    if (t.type === 'income') totalIncome += t.amount;
    else if (t.type === 'expense') totalExpense += t.amount;
  }

  const liquidAccIds = new Set(
    accounts.filter((a) => a.type === 'savings' || a.type === 'cash').map((a) => a.id)
  );

  const balanceHistoryMap = new Map<string, number>();
  const networthHistoryMap = new Map<string, number>();
  const investedHistoryMap = new Map<string, number>();
  const owedToMeHistoryMap = new Map<string, number>();
  const owedByMeHistoryMap = new Map<string, number>();

  let currentRunBalance = 0;
  let currentRunNetworth = 0;

  const accBalances = new Map<number, number>();
  const accTypes = new Map<number, string>();
  for (const a of accounts) {
    accBalances.set(a.id, 0);
    accTypes.set(a.id, a.type);
  }

  let legacyInvestedHistory = 0;
  let legacyLentHistory = 0;

  const sortedTxs = [...transactions].sort((a, b) => {
    const diff = toDate(a.date).getTime() - toDate(b.date).getTime();
    return diff !== 0 ? diff : a.id - b.id;
  });

  for (const t of sortedTxs) {
    let amountChange = 0;

    if (
      t.type === 'income' ||
      t.type === 'opening_balance' ||
      t.type === 'initial_investment' ||
      t.type === 'initial_loan_given' ||
      t.type === 'initial_receivable'
    ) {
      if (t.account_id !== null && accBalances.has(t.account_id)) {
        accBalances.set(t.account_id, (accBalances.get(t.account_id) ?? 0) + t.amount);
      }
      if (t.account_id !== null && liquidAccIds.has(t.account_id)) {
        amountChange += t.amount;
      }
    } else if (t.type === 'expense') {
      if (t.account_id !== null && accBalances.has(t.account_id)) {
        accBalances.set(t.account_id, (accBalances.get(t.account_id) ?? 0) - t.amount);
      }
      if (t.account_id !== null && liquidAccIds.has(t.account_id)) {
        amountChange -= t.amount;
      }
    } else if (
      t.type === 'transfer' ||
      t.type === 'investment' ||
      t.type === 'loan_given' ||
      t.type === 'reimbursable_expense'
    ) {
      if (t.account_id !== null && accBalances.has(t.account_id)) {
        accBalances.set(t.account_id, (accBalances.get(t.account_id) ?? 0) - t.amount);
      }
      if (t.account_id !== null && liquidAccIds.has(t.account_id)) {
        amountChange -= t.amount;
      }

      if (t.to_account_id !== null) {
        if (accBalances.has(t.to_account_id)) {
          accBalances.set(t.to_account_id, (accBalances.get(t.to_account_id) ?? 0) + t.amount);
        }
        if (liquidAccIds.has(t.to_account_id)) {
          amountChange += t.amount;
        }
      } else {
        if (t.type === 'investment') {
          legacyInvestedHistory += t.amount;
        } else if (t.type === 'loan_given' || t.type === 'reimbursable_expense') {
          legacyLentHistory += t.amount;
        }
      }
    } else if (
      t.type === 'investment_withdrawn' ||
      t.type === 'loan_repaid' ||
      t.type === 'reimbursement_received'
    ) {
      if (t.account_id !== null && accBalances.has(t.account_id)) {
        accBalances.set(t.account_id, (accBalances.get(t.account_id) ?? 0) + t.amount);
      }
      if (t.account_id !== null && liquidAccIds.has(t.account_id)) {
        amountChange += t.amount;
      }

      if (t.to_account_id !== null) {
        if (accBalances.has(t.to_account_id)) {
          accBalances.set(t.to_account_id, (accBalances.get(t.to_account_id) ?? 0) - t.amount);
        }
        if (liquidAccIds.has(t.to_account_id)) {
          amountChange -= t.amount;
        }
      } else {
        if (t.type === 'investment_withdrawn') {
          legacyInvestedHistory -= t.amount;
        } else if (t.type === 'loan_repaid' || t.type === 'reimbursement_received') {
          legacyLentHistory -= t.amount;
        }
      }
    }

    let nwChange = 0;
    if (
      t.type === 'income' ||
      t.type === 'opening_balance' ||
      t.type === 'initial_investment' ||
      t.type === 'initial_loan_given' ||
      t.type === 'initial_receivable'
    ) {
      nwChange += t.amount;
    } else if (t.type === 'expense') {
      nwChange -= t.amount;
    }

    currentRunBalance += amountChange;
    currentRunNetworth += nwChange;

    const dayStr = toDateStr(t.date);
    balanceHistoryMap.set(dayStr, currentRunBalance);
    networthHistoryMap.set(dayStr, currentRunNetworth);

    let investedSum = legacyInvestedHistory;
    let owedToMeSum = legacyLentHistory;
    let owedByMeSum = 0;

    for (const [aid, bal] of accBalances.entries()) {
      const aType = accTypes.get(aid);
      if (aType === 'investment') {
        investedSum += bal;
      } else if ((aType === 'borrower' || aType === 'company') && bal > 0) {
        owedToMeSum += bal;
      } else if ((aType === 'borrower' || aType === 'company') && bal < 0) {
        owedByMeSum += Math.abs(bal);
      } else if ((aType === 'credit' || aType === 'loan') && bal < 0) {
        owedByMeSum += Math.abs(bal);
      }
    }

    investedHistoryMap.set(dayStr, investedSum);
    owedToMeHistoryMap.set(dayStr, owedToMeSum);
    owedByMeHistoryMap.set(dayStr, owedByMeSum);
  }

  const balanceHistory: Array<{
    date: string;
    balance: number;
    networth: number;
    invested: number;
    owed_to_me: number;
    owed_by_me: number;
  }> = [];

  if (balanceHistoryMap.size > 0 || networthHistoryMap.size > 0) {
    const allDates = [
      ...Array.from(balanceHistoryMap.keys()),
      ...Array.from(networthHistoryMap.keys()),
    ].sort();
    const firstDateStr = allDates[0];
    const currentDate = new Date(`${firstDateStr}T00:00:00.000Z`);
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayDate = new Date(`${todayStr}T00:00:00.000Z`);

    let lastBalance = 0;
    let lastNetworth = 0;
    let lastInvested = 0;
    let lastOwedToMe = 0;
    let lastOwedByMe = 0;

    while (currentDate <= todayDate) {
      const dateStr = currentDate.toISOString().slice(0, 10);
      if (balanceHistoryMap.has(dateStr)) {
        lastBalance = balanceHistoryMap.get(dateStr)!;
      }
      if (networthHistoryMap.has(dateStr)) {
        lastNetworth = networthHistoryMap.get(dateStr)!;
        lastInvested = investedHistoryMap.get(dateStr) ?? 0;
        lastOwedToMe = owedToMeHistoryMap.get(dateStr) ?? 0;
        lastOwedByMe = owedByMeHistoryMap.get(dateStr) ?? 0;
      }
      balanceHistory.push({
        date: dateStr,
        balance: lastBalance,
        networth: lastNetworth,
        invested: lastInvested,
        owed_to_me: lastOwedToMe,
        owed_by_me: lastOwedByMe,
      });
      currentDate.setUTCDate(currentDate.getUTCDate() + 1);
    }
  }

  const baseInflowTypes = new Set([
    'income',
    'investment_withdrawn',
    'loan_repaid',
    'initial_investment',
    'initial_loan_given',
    'reimbursement_received',
    'initial_receivable',
  ]);
  const baseOutflowTypes = new Set([
    'expense',
    'investment',
    'loan_given',
    'transfer',
    'reimbursable_expense',
  ]);
  const toAccInflowTypes = new Set([
    'transfer',
    'investment',
    'loan_given',
    'initial_loan_given',
    'reimbursable_expense',
    'initial_receivable',
  ]);
  const toAccOutflowTypes = new Set([
    'loan_repaid',
    'reimbursement_received',
    'investment_withdrawn',
  ]);

  const accountBalances = accounts.map((acc) => {
    const isDebtAccount = acc.type === 'loan' || acc.type === 'credit';
    let accInflows = 0;
    let accOutflows = 0;
    let totalIncomeGiven = 0;

    for (const t of transactions) {
      if (t.account_id === acc.id) {
        if (
          baseInflowTypes.has(t.type) ||
          (!isDebtAccount && t.type === 'opening_balance')
        ) {
          accInflows += t.amount;
        }
        if (
          baseOutflowTypes.has(t.type) ||
          (isDebtAccount && t.type === 'opening_balance')
        ) {
          accOutflows += t.amount;
        }
      }
      if (t.to_account_id === acc.id) {
        if (toAccInflowTypes.has(t.type)) {
          accInflows += t.amount;
        }
        if (toAccOutflowTypes.has(t.type)) {
          accOutflows += t.amount;
        }
        if (t.type === 'income') {
          totalIncomeGiven += t.amount;
        }
      }
    }

    return {
      id: acc.id,
      name: acc.name,
      type: acc.type,
      asset_class: acc.asset_class,
      asset_subclass: acc.asset_subclass,
      credit_limit: acc.credit_limit,
      billing_date: acc.billing_date,
      due_date: acc.due_date,
      salary_amount: acc.salary_amount,
      salary_account_id: acc.salary_account_id,
      interest_rate: acc.interest_rate,
      compounding_frequency: acc.compounding_frequency,
      maturity_date: acc.maturity_date,
      balance: accInflows - accOutflows,
      total_income_given: totalIncomeGiven,
    };
  });

  const liquidBalance = accountBalances
    .filter((acc) => acc.type === 'savings' || acc.type === 'cash')
    .reduce((sum, acc) => sum + acc.balance, 0);

  const creditDebt = accountBalances
    .filter(
      (acc) =>
        acc.type === 'credit' ||
        (acc.type === 'loan' && acc.asset_class === 'Credit Card')
    )
    .reduce((sum, acc) => sum + acc.balance, 0);

  const loanDebt = accountBalances
    .filter((acc) => acc.type === 'loan' && acc.asset_class !== 'Credit Card')
    .reduce((sum, acc) => sum + acc.balance, 0);

  const investedAccountsBalance = accountBalances
    .filter((acc) => acc.type === 'investment')
    .reduce((sum, acc) => sum + acc.balance, 0);

  const legacyInvested =
    transactions
      .filter((t) => t.type === 'investment' && t.to_account_id === null)
      .reduce((sum, t) => sum + t.amount, 0) -
    transactions
      .filter((t) => t.type === 'investment_withdrawn' && t.to_account_id === null)
      .reduce((sum, t) => sum + t.amount, 0);

  const totalInvested = investedAccountsBalance + legacyInvested;

  const legacyTotalLent =
    transactions
      .filter((t) =>
        ['loan_given', 'initial_loan_given', 'reimbursable_expense', 'initial_receivable'].includes(
          t.type
        )
      )
      .reduce((sum, t) => sum + t.amount, 0) -
    transactions
      .filter((t) => ['loan_repaid', 'reimbursement_received'].includes(t.type))
      .reduce((sum, t) => sum + t.amount, 0);

  const activeOwedToMe = accountBalances
    .filter((acc) => (acc.type === 'borrower' || acc.type === 'company') && acc.balance > 0)
    .reduce((sum, acc) => sum + acc.balance, 0);

  const activeIOwe = accountBalances
    .filter((acc) => (acc.type === 'borrower' || acc.type === 'company') && acc.balance < 0)
    .reduce((sum, acc) => sum + Math.abs(acc.balance), 0);

  const totalOwedToMe = legacyTotalLent + activeOwedToMe;
  const totalIOwe = activeIOwe;
  const totalLent = totalOwedToMe - totalIOwe;

  const netWorth = liquidBalance + totalInvested + totalLent + creditDebt + loanDebt;

  const monthlyMap = new Map<
    string,
    { month: string; income: number; expense: number; investment: number; savings?: number }
  >();
  const dailyMap = new Map<
    string,
    { day: string; income: number; expense: number; investment: number }
  >();
  const invAccIds = new Set(
    accounts.filter((a) => a.type === 'investment').map((a) => a.id)
  );

  for (const t of transactions) {
    if (t.category === 'Initial Balance' && t.type !== 'initial_investment') {
      continue;
    }

    const month = toMonthStr(t.date);
    const day = toDateStr(t.date);

    if (!monthlyMap.has(month)) {
      monthlyMap.set(month, { month, income: 0, expense: 0, investment: 0 });
    }
    if (!dailyMap.has(day)) {
      dailyMap.set(day, { day, income: 0, expense: 0, investment: 0 });
    }

    const mEntry = monthlyMap.get(month)!;
    const dEntry = dailyMap.get(day)!;

    if (t.type === 'income') {
      mEntry.income += t.amount;
      dEntry.income += t.amount;
    } else if (t.type === 'expense') {
      mEntry.expense += t.amount;
      dEntry.expense += t.amount;
    } else if (
      (t.type === 'transfer' && t.to_account_id !== null && invAccIds.has(t.to_account_id)) ||
      t.type === 'investment' ||
      t.type === 'initial_investment'
    ) {
      mEntry.investment += t.amount;
      dEntry.investment += t.amount;
    }
  }

  for (const data of monthlyMap.values()) {
    data.savings = data.income - data.expense;
  }

  const monthlyList = Array.from(monthlyMap.values()).sort((a, b) =>
    a.month.localeCompare(b.month)
  );
  const dailyList = Array.from(dailyMap.values()).sort((a, b) =>
    a.day.localeCompare(b.day)
  );

  return {
    total_income: totalIncome,
    total_expense: totalExpense,
    liquid_balance: liquidBalance,
    net_worth: netWorth,
    total_invested: totalInvested,
    total_lent: totalLent,
    total_owed_to_me: totalOwedToMe,
    total_i_owe: totalIOwe,
    credit_debt: creditDebt,
    accounts: accountBalances,
    monthly: monthlyList,
    daily: dailyList,
    balance_history: balanceHistory,
  };
}
