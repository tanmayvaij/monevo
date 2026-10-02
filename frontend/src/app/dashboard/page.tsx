"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AddTransactionDialog } from "@/components/AddTransactionDialog";
import { EditTransactionDialog } from "@/components/EditTransactionDialog";
import { TransferDialog } from "@/components/TransferDialog";
import { InitialBalanceModal } from "@/components/InitialBalanceModal";
import { RepayLoanDialog } from "@/components/RepayLoanDialog";
import { AddSalaryDialog } from "@/components/AddSalaryDialog";
import { PayCreditBillDialog } from "@/components/PayCreditBillDialog";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";
import { AccountDialog } from "@/components/AccountDialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowDownRight, ArrowUpRight, ArrowRight, DollarSign, Trash2, Wallet, BarChart2, LineChart as LineChartIcon, CheckSquare, Calendar, TrendingUp, Download, Landmark, CreditCard, Users, Briefcase } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format, isSameDay } from "date-fns";
import api from "@/lib/api";
import useSWR, { mutate } from "swr";
import fetcher from "@/lib/fetcher";
import { BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, LabelList } from "recharts";

export default function DashboardPage() {
  const { data: summary, isLoading: loadingSummary } = useSWR('/finance/summary', fetcher);
  const { data: transactions = [], isLoading: loadingTx } = useSWR('/transactions', fetcher);
  const { data: user, isLoading: loadingUser } = useSWR('/users/me', fetcher);
  const { data: accounts = [], isLoading: loadingAccounts } = useSWR('/accounts', fetcher);
  const { data: recurring = [], isLoading: loadingRecurring } = useSWR('/recurring', fetcher);
  
  const [selectedAccount, setSelectedAccount] = useState<string>("");
  const [selectedMonth, setSelectedMonth] = useState<string>(`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`);
  const [activeTab, setActiveTab] = useState("expense");
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  const availableMonths = useMemo<string[]>(() => {
    const current = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    if (!summary?.monthly) return [current];
    const months = new Set<string>(summary.monthly.map((m: any) => m.month));
    months.add(current); // Always include current month even if it has no data
    return Array.from(months).sort().reverse();
  }, [summary]);

  const monthlyOverviewData = useMemo(() => {
    if (!summary?.monthly) return [];
    const existing = summary.monthly.find((sm: any) => sm.month === selectedMonth);
    return [existing || { month: selectedMonth, income: 0, expense: 0, investment: 0, savings: 0 }];
  }, [summary, selectedMonth]);

  const historicalMonthlyData = useMemo(() => {
    if (!summary?.monthly) return [];
    const recentMonths = availableMonths.slice(0, 6).reverse();
    return recentMonths.map((m: string) => {
      const existing = summary.monthly.find((sm: any) => sm.month === m);
      return existing || { month: m, income: 0, expense: 0, investment: 0, savings: 0 };
    });
  }, [summary, availableMonths]);

  useEffect(() => {
    if (accounts.length > 0 && selectedAccount === "") {
      const nonInvestment = accounts.filter((a: any) => a.type !== 'investment');
      if (nonInvestment.length > 0) {
        setSelectedAccount(nonInvestment[0].id.toString());
      }
    }
  }, [accounts, selectedAccount]);

  const loading = loadingSummary || loadingTx || loadingUser || loadingAccounts || loadingRecurring;

  const handleDeleteConfirm = async () => {
    if (deleteConfirmId === null) return;
    try {
      await api.delete(`/transactions/${deleteConfirmId}`);
      mutate('/transactions');
      mutate('/finance/summary');
      mutate('/accounts');
    } catch (error) {
      console.error("Failed to delete transaction", error);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: user?.currency || "USD",
    }).format(amount);
  };

  const getTransactionStyle = (type: string) => {
    switch (type) {
      case 'income':
      case 'opening_balance':
      case 'loan_repaid':
      case 'reimbursement_received':
        return { color: 'text-emerald-500', sign: '+' };
      case 'expense':
        return { color: 'text-destructive', sign: '-' };
      case 'investment':
      case 'initial_investment':
        return { color: 'text-blue-500', sign: type === 'investment' ? '-' : '+' };
      case 'loan_given':
      case 'initial_loan_given':
      case 'reimbursable_expense':
      case 'initial_receivable':
        return { color: 'text-orange-500', sign: (type === 'loan_given' || type === 'reimbursable_expense') ? '-' : '+' };
      case 'transfer':
        return { color: 'text-muted-foreground', sign: '' };
      default:
        return { color: 'text-foreground', sign: '' };
    }
  };

  const displayTransactions = useMemo(() => {
    if (!transactions) return [];
    
    // Sort ascending for balance calculation
    const sorted = [...transactions].sort((a, b) => {
      const dateDiff = new Date(a.date).getTime() - new Date(b.date).getTime();
      if (dateDiff !== 0) return dateDiff;
      return a.id - b.id; // Fallback to ID for same-day transactions
    });
      
    const balances: Record<number, number> = {};
    const companyCumulative: Record<number, number> = {};
    
    const withBalances = sorted.map(tx => {
      if (tx.account_id && balances[tx.account_id] === undefined) balances[tx.account_id] = 0;
      if (tx.to_account_id && balances[tx.to_account_id] === undefined) balances[tx.to_account_id] = 0;
      if (tx.to_account_id && companyCumulative[tx.to_account_id] === undefined) companyCumulative[tx.to_account_id] = 0;

      if (['income', 'opening_balance', 'investment_withdrawn', 'loan_repaid', 'initial_investment', 'initial_loan_given', 'reimbursement_received', 'initial_receivable'].includes(tx.type)) {
        if (tx.account_id) balances[tx.account_id] += tx.amount;
      } else if (['expense', 'investment', 'loan_given', 'reimbursable_expense'].includes(tx.type)) {
        if (tx.account_id) balances[tx.account_id] -= tx.amount;
      } else if (tx.type === 'transfer') {
        if (tx.account_id) balances[tx.account_id] -= tx.amount;
      }

      // Handle destination account balances to match backend
      if (['transfer', 'investment'].includes(tx.type)) {
        if (tx.to_account_id) balances[tx.to_account_id] += tx.amount;
      }
      if (['loan_given', 'reimbursable_expense', 'initial_receivable', 'initial_loan_given'].includes(tx.type)) {
        if (tx.to_account_id) balances[tx.to_account_id] += tx.amount;
      }
      if (['loan_repaid', 'reimbursement_received', 'investment_withdrawn'].includes(tx.type)) {
        if (tx.to_account_id) balances[tx.to_account_id] -= tx.amount;
      }
      
      // Calculate true cumulative ledger for companies/borrowers
      if (tx.to_account_id) {
        if (['income', 'reimbursement_received', 'loan_repaid', 'opening_balance', 'transfer'].includes(tx.type)) {
          companyCumulative[tx.to_account_id] += tx.amount;
        } else if (['reimbursable_expense', 'loan_given', 'initial_loan_given'].includes(tx.type)) {
          companyCumulative[tx.to_account_id] -= tx.amount;
        }
      }
      
      return { 
        ...tx, 
        running_balance: tx.account_id ? balances[tx.account_id] : null,
        running_balance_dest: tx.to_account_id ? balances[tx.to_account_id] : null,
        running_company_cumulative: tx.to_account_id ? companyCumulative[tx.to_account_id] : null
      };
    });
    
    // Sort descending for display
    const displayList = withBalances
      .sort((a, b) => {
        const dateDiff = new Date(b.date).getTime() - new Date(a.date).getTime();
        if (dateDiff !== 0) return dateDiff;
        return b.id - a.id; // Fallback to ID for same-day transactions
      });
    
    if (!selectedAccount) return [];
    return displayList.filter(tx => {
      const isAccountMatch = tx.account_id === parseInt(selectedAccount) || tx.to_account_id === parseInt(selectedAccount);
      const isMonthMatch = tx.date.startsWith(selectedMonth);
      return isAccountMatch && isMonthMatch;
    });
  }, [transactions, selectedAccount, selectedMonth]);

  const allExpensesForMonth = useMemo(() => {
    if (!transactions) return [];
    
    const expenses = transactions.filter((tx: any) => 
      tx.type === 'expense' && tx.date.startsWith(selectedMonth)
    );
    
    return expenses.sort((a: any, b: any) => {
      const dateDiff = new Date(b.date).getTime() - new Date(a.date).getTime();
      if (dateDiff !== 0) return dateDiff;
      return b.id - a.id;
    });
  }, [transactions, selectedMonth]);

  if (loading) return <div className="p-8">Loading dashboard...</div>;

  const PIE_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];

  const monthlyAllocationsMap = new Map<string, number>();
  if (recurring.length > 0 && accounts.length > 0) {
    recurring.filter((r: any) => r.is_active && r.type === 'transfer').forEach((r: any) => {
      const targetAccount = accounts.find((a: any) => a.id === r.to_account_id);
      if (targetAccount && targetAccount.type === 'investment') {
        const current = monthlyAllocationsMap.get(targetAccount.name) || 0;
        monthlyAllocationsMap.set(targetAccount.name, current + r.amount);
      }
    });
  }
  const monthlyAllocations = Array.from(monthlyAllocationsMap.entries()).map(([name, amount]) => ({ name, amount }));

  const categoryExpensesMap = new Map<string, number>();
  const categoryIncomeMap = new Map<string, number>();
  
  let expenseTxCount = 0;
  let largestExpense = { amount: 0, description: '', category: '' };
  const categoryTxCountMap = new Map<string, number>();

  if (transactions && transactions.length > 0) {
    const [selYear, selMonth] = selectedMonth.split('-');
    const targetMonth = parseInt(selMonth) - 1;
    const targetYear = parseInt(selYear);
    transactions.forEach((tx: any) => {
      const txDate = new Date(tx.date);
      if (txDate.getMonth() === targetMonth && txDate.getFullYear() === targetYear) {
        if (tx.category !== 'Initial Balance' && tx.category !== 'Balance Adjustment') {
          if (tx.type === 'expense') {
            const current = categoryExpensesMap.get(tx.category) || 0;
            categoryExpensesMap.set(tx.category, current + tx.amount);
            
            expenseTxCount++;
            if (tx.amount > largestExpense.amount) {
              largestExpense = { amount: tx.amount, description: tx.description || 'Unnamed', category: tx.category };
            }
            categoryTxCountMap.set(tx.category, (categoryTxCountMap.get(tx.category) || 0) + 1);
          } else if (tx.type === 'income' || (tx.type === 'transfer' && tx.category === 'Split Clear')) {
            const current = categoryIncomeMap.get(tx.category) || 0;
            categoryIncomeMap.set(tx.category, current + tx.amount);
          }
        }
      }
    });
  }
  const categoryExpenses = Array.from(categoryExpensesMap.entries())
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount);
  const categoryIncome = Array.from(categoryIncomeMap.entries())
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount);

  const currentMonthData = summary.monthly?.find((m: any) => m.month === selectedMonth) || { income: 0, expense: 0, investment: 0, savings: 0 };
  const currentMonthSavingsNum = currentMonthData.income - currentMonthData.expense;
  const savingsRateNum = currentMonthData.income > 0 ? ((currentMonthSavingsNum / currentMonthData.income) * 100).toFixed(1) : 0;

  const mostFreqCategory = Array.from(categoryTxCountMap.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'None';
  
  const [selYear, selMonth] = selectedMonth.split('-');
  const isCurrentMonth = new Date().getMonth() === parseInt(selMonth) - 1 && new Date().getFullYear() === parseInt(selYear);
  const daysInSelectedMonth = isCurrentMonth ? new Date().getDate() : new Date(parseInt(selYear), parseInt(selMonth), 0).getDate();
  
  const avgDailySpending = daysInSelectedMonth > 0 ? currentMonthData.expense / daysInSelectedMonth : 0;
  const avgTxSize = expenseTxCount > 0 ? currentMonthData.expense / expenseTxCount : 0;
  
  const exportToCSV = () => {
    const accountName = accounts.find((a: any) => a.id.toString() === selectedAccount)?.name || 'All';
    const headers = ['Date', 'Type', 'Category', 'Description', 'Amount', 'Running Balance'];
    const rows = displayTransactions.map((tx: any) => [
      format(new Date(tx.date), 'yyyy-MM-dd HH:mm:ss'),
      tx.type,
      tx.category,
      tx.description || '',
      tx.type === 'expense' || tx.type === 'transfer' ? `-${tx.amount}` : tx.amount,
      tx.running_balance ?? '',
    ]);
    const csv = [headers, ...rows].map(r => r.map((v: any) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monevo_transactions_${accountName}_${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Overview</h1>
        <div className="flex items-center gap-2">
          <Select value={selectedMonth} onValueChange={(val) => { if (val) setSelectedMonth(val); }}>
            <SelectTrigger className="w-[180px] h-10 border-emerald-900/50 bg-emerald-950/20 text-emerald-400">
              <SelectValue placeholder="Select Month">
                {selectedMonth ? format(new Date(parseInt(selectedMonth.split('-')[0]), parseInt(selectedMonth.split('-')[1]) - 1), 'MMMM yyyy') : "Select Month"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {availableMonths.map((m: string) => (
                <SelectItem key={m} value={m}>
                  {format(new Date(parseInt(m.split('-')[0]), parseInt(m.split('-')[1]) - 1), 'MMMM yyyy')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <TransferDialog onTransfer={() => {
                mutate('/transactions');
                mutate('/finance/summary');
                mutate('/accounts');
              }} />
          <AddTransactionDialog onAdd={() => {
                mutate('/transactions');
                mutate('/finance/summary');
                mutate('/accounts');
              }} />
          <AccountDialog mode="add" onSuccess={() => {
            mutate('/accounts');
            mutate('/finance/summary');
            mutate('/recurring');
          }} accounts={summary?.accounts || []} />
        </div>
      </div>
      
      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Net Worth</CardTitle>
            <DollarSign className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(summary.net_worth)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Liquid Balance</CardTitle>
            <ArrowUpRight className="w-4 h-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(summary.liquid_balance)}</div>
            {summary.credit_debt < 0 && (
              <p className="text-xs text-muted-foreground mt-1">
                Safe to spend: <span className="font-medium text-foreground">{formatCurrency(summary.liquid_balance + summary.credit_debt)}</span> (after CC bills)
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Invested</CardTitle>
            <ArrowUpRight className="w-4 h-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-500">{formatCurrency(summary.total_invested)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Owed to you</CardTitle>
            <ArrowUpRight className="w-4 h-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-500">{formatCurrency(summary.total_owed_to_me)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">You owe</CardTitle>
            <ArrowDownRight className="w-4 h-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-500">{formatCurrency(summary.total_i_owe)}</div>
          </CardContent>
        </Card>
      </div>

      {/* Accounts Row */}
      {summary.accounts && summary.accounts.length > 0 && (
        <div className="mb-8 space-y-6">
          {summary.accounts.some((a: any) => ['bank', 'cash'].includes(a.type)) && (
            <div>
              <h2 className="text-lg font-semibold tracking-tight mb-3 flex items-center gap-2">
                <Landmark className="h-5 w-5 text-emerald-500" /> Bank & Wallets
              </h2>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {summary.accounts.filter((a: any) => ['bank', 'cash'].includes(a.type)).map((acc: any) => (
                  <Card key={acc.id} className="bg-secondary/20 hover:border-primary/30 transition-colors">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium truncate pr-2" title={acc.name}>
                        {acc.name}
                      </CardTitle>
                      <div className="flex items-center gap-1">
                        <AccountDialog mode="edit" account={acc} accounts={summary.accounts} onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }} />
                        {acc.type === 'bank' && <Landmark className="h-4 w-4 text-emerald-500 shrink-0" />}
                        {acc.type === 'cash' && <Wallet className="h-4 w-4 text-emerald-500 shrink-0" />}
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">{formatCurrency(acc.balance)}</div>
                      <p className="text-xs text-muted-foreground capitalize mt-1">
                        {acc.type} Balance
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {summary.accounts.some((a: any) => a.type === 'credit') && (
            <div>
              <h2 className="text-lg font-semibold tracking-tight mb-3 flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-orange-500" /> Credit Cards & Pay Later
              </h2>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {summary.accounts.filter((a: any) => a.type === 'credit').map((acc: any) => (
                  <Card key={acc.id} className="bg-secondary/20 hover:border-orange-500/30 transition-colors">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium truncate pr-2" title={acc.name}>
                        {acc.name}
                      </CardTitle>
                      <div className="flex items-center gap-1">
                        <AccountDialog mode="edit" account={acc} accounts={summary.accounts} onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }} />
                        <CreditCard className="h-4 w-4 text-orange-500 shrink-0" />
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-orange-500">{formatCurrency(acc.balance)}</div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Outstanding Balance
                      </p>
                      {acc.credit_limit ? (
                        <div className="mt-3 text-xs text-muted-foreground bg-secondary/30 p-2 rounded-md">
                          <div className="flex justify-between mb-1">
                            <span>Available:</span>
                            <span className="font-semibold text-foreground">{formatCurrency(acc.credit_limit + acc.balance)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Limit:</span>
                            <span>{formatCurrency(acc.credit_limit)}</span>
                          </div>
                        </div>
                      ) : null}
                      
                      {acc.balance < 0 && (
                        <PayCreditBillDialog 
                          creditAccount={acc} 
                          onPay={() => {
                            mutate('/accounts');
                            mutate('/finance/summary');
                            mutate('/transactions');
                          }} 
                        />
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
          
          {summary.accounts.some((a: any) => a.type === 'investment') && (
            <div>
              <h2 className="text-lg font-semibold tracking-tight mb-3 flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-blue-500" /> Investments
              </h2>
              {Array.from(new Set(summary.accounts.filter((a: any) => a.type === 'investment').map((a: any) => a.asset_class || 'Other Investments'))).map((assetClass: any) => (
                <div key={assetClass} className="mb-6 last:mb-0">
                  <h3 className="text-sm font-medium text-muted-foreground mb-3 border-b border-border/40 pb-1">{assetClass}</h3>
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    {summary.accounts.filter((a: any) => a.type === 'investment' && (a.asset_class || 'Other Investments') === assetClass).map((acc: any) => (
                      <Card key={acc.id} className="bg-secondary/20 hover:border-blue-500/30 transition-colors">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                          <CardTitle className="text-sm font-medium truncate pr-2" title={acc.name}>
                            {acc.name}
                          </CardTitle>
                          <div className="flex items-center gap-1">
                            <AccountDialog mode="edit" account={acc} accounts={summary.accounts} onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }} />
                            <TrendingUp className="h-4 w-4 text-blue-500 shrink-0" />
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="text-2xl font-bold text-blue-500">{formatCurrency(acc.balance)}</div>
                          <p className="text-xs text-muted-foreground capitalize mt-1">
                            {acc.asset_subclass || 'Balance'}
                          </p>
                          
                          {acc.asset_subclass === 'FD' && (acc.interest_rate || acc.maturity_date) && (
                            <div className="mt-3 text-xs text-muted-foreground bg-secondary/30 p-2 rounded-md">
                              {acc.interest_rate && (
                                <div className="flex justify-between mb-1">
                                  <span>Interest Rate:</span>
                                  <span className="font-semibold text-emerald-500">{acc.interest_rate}% p.a.</span>
                                </div>
                              )}
                              {acc.maturity_date && (
                                <div className="flex justify-between">
                                  <span>Maturity:</span>
                                  <span className="font-medium text-foreground">{format(new Date(acc.maturity_date), 'MMM d, yyyy')}</span>
                                </div>
                              )}
                            </div>
                          )}
                          
                          {(() => {
                            const sip = recurring.find((r: any) => r.to_account_id === acc.id && r.is_active && r.type === 'investment');
                            if (!sip) return null;
                            
                            const sipDay = new Date(sip.next_run_date).getDate();
                            const suffix = (sipDay % 10 == 1 && sipDay % 100 != 11) ? "st" : (sipDay % 10 == 2 && sipDay % 100 != 12) ? "nd" : (sipDay % 10 == 3 && sipDay % 100 != 13) ? "rd" : "th";
                            
                            return (
                              <div className="mt-3 inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold bg-secondary text-secondary-foreground">
                                SIP: {formatCurrency(sip.amount)} / mo 
                                <span className="ml-1 text-muted-foreground font-normal">
                                  (on {sipDay}{suffix})
                                </span>
                              </div>
                            );
                          })()}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {summary.accounts.some((a: any) => a.type === 'borrower') && (
            <div>
              <h2 className="text-lg font-semibold tracking-tight mb-3 flex items-center gap-2">
                <Users className="h-5 w-5 text-orange-500" /> Friends
              </h2>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {summary.accounts.filter((a: any) => a.type === 'borrower').map((acc: any) => (
                  <Card key={acc.id} className="bg-secondary/20 hover:border-orange-500/30 transition-colors">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium truncate pr-2" title={acc.name}>
                        {acc.name}
                      </CardTitle>
                      <div className="flex items-center gap-1">
                        <AccountDialog mode="edit" account={acc} accounts={summary.accounts} onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }} />
                        <Users className="h-4 w-4 text-orange-500 shrink-0" />
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-orange-500">{formatCurrency(acc.balance)}</div>
                      <p className="text-xs text-muted-foreground capitalize mt-1">
                        Settlement Balance
                      </p>
                      <div className="mt-2">
                        {acc.balance !== 0 && (
                          <RepayLoanDialog 
                            borrowerAccount={acc} 
                            onRepay={() => {
                              mutate('/finance/summary');
                              mutate('/transactions');
                            }} 
                          />
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {summary.accounts.some((a: any) => a.type === 'company') && (
            <div>
              <h2 className="text-lg font-semibold tracking-tight mb-3 flex items-center gap-2">
                <Briefcase className="h-5 w-5 text-emerald-500" /> Companies
              </h2>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {summary.accounts.filter((a: any) => a.type === 'company').map((acc: any) => (
                  <Card key={acc.id} className="bg-secondary/20 hover:border-emerald-500/30 transition-colors">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium truncate pr-2" title={acc.name}>
                        {acc.name}
                      </CardTitle>
                      <div className="flex items-center gap-1">
                        <AccountDialog mode="edit" account={acc} accounts={summary.accounts} onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }} />
                        <Briefcase className="h-4 w-4 text-emerald-500 shrink-0" />
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-emerald-500">{formatCurrency(acc.total_income_given || 0)}</div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Total Received
                      </p>
                      <div className="mt-2">
                        <AddSalaryDialog 
                          companyAccount={acc} 
                          accounts={summary.accounts} 
                          onAdd={() => {
                            mutate('/finance/summary');
                            mutate('/transactions');
                          }} 
                        />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      )}


      {/* Balance & Net Worth Trends */}
      <div className="grid gap-4 md:grid-cols-1 mb-8">
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Liquid Balance Trend</CardTitle>
            <CardDescription>Your net liquid balance over time</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px] w-full flex items-center justify-center">
            {summary.balance_history && summary.balance_history.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary.balance_history} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="date" 
                    stroke="hsl(var(--border))" 
                    tick={{ fill: '#888888' }}
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false}
                    tickFormatter={(val) => {
                      try { return format(new Date(val), 'MMM d'); } catch(e) { return val; }
                    }}
                  />
                  <YAxis 
                    stroke="hsl(var(--border))" 
                    tick={{ fill: '#888888' }}
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false} 
                    tickFormatter={(value) => formatCurrency(value)} 
                  />
                  <Tooltip 
                    labelFormatter={(val) => {
                      try { return format(new Date(val), 'MMM d, yyyy'); } catch(e) { return val; }
                    }}
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                    formatter={(value: any) => [formatCurrency(Number(value)), 'Liquid Balance']}
                  />
                  <Area type="monotone" dataKey="balance" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorBalance)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-muted-foreground flex flex-col items-center justify-center space-y-2">
                <LineChartIcon className="h-8 w-8 opacity-20" />
                <span>No balance history available yet.</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Net Worth Trend</CardTitle>
            <CardDescription>Your total wealth over time</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px] w-full flex items-center justify-center">
            {summary.balance_history && summary.balance_history.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary.balance_history} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorNetworth" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="date" 
                    stroke="hsl(var(--border))" 
                    tick={{ fill: '#888888' }}
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false}
                    tickFormatter={(val) => {
                      try { return format(new Date(val), 'MMM d'); } catch(e) { return val; }
                    }}
                  />
                  <YAxis 
                    stroke="hsl(var(--border))" 
                    tick={{ fill: '#888888' }}
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false} 
                    tickFormatter={(value) => formatCurrency(value)} 
                  />
                  <Tooltip 
                    content={({ active, payload, label }: any) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        let dateLabel = label;
                        try { dateLabel = format(new Date(label), 'MMM d, yyyy'); } catch(e) {}
                        return (
                          <div className="bg-card text-card-foreground border border-border rounded-lg p-3 shadow-md min-w-[200px]">
                            <p className="text-muted-foreground mb-3 text-sm border-b border-border/50 pb-2">{dateLabel}</p>
                            <p className="font-bold text-emerald-500 mb-2 text-sm flex justify-between"><span>Net Worth:</span> <span>{formatCurrency(data.networth || 0)}</span></p>
                            <div className="text-xs space-y-1.5 text-muted-foreground">
                              <p className="flex justify-between"><span>Liquid:</span> <span className="text-foreground">{formatCurrency(data.balance || 0)}</span></p>
                              <p className="flex justify-between"><span>Invested:</span> <span className="text-foreground">{formatCurrency(data.invested || 0)}</span></p>
                              <p className="flex justify-between"><span>Owed to me:</span> <span className="text-foreground">{formatCurrency(data.owed_to_me || 0)}</span></p>
                              <p className="flex justify-between"><span>Owed by me:</span> <span className="text-destructive font-medium">{formatCurrency(data.owed_by_me || 0)}</span></p>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area type="monotone" dataKey="networth" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorNetworth)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-muted-foreground flex flex-col items-center justify-center space-y-2">
                <LineChartIcon className="h-8 w-8 opacity-20" />
                <span>No net worth history available yet.</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7 mb-8">
        <Card className="col-span-1 lg:col-span-2">
          <CardHeader>
            <CardTitle>Monthly Overview</CardTitle>
            <CardDescription>Income, Expenses & Investments per month</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px] w-full flex items-center justify-center">
            {monthlyOverviewData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyOverviewData} margin={{ top: 20, right: 10, left: 20, bottom: 0 }} maxBarSize={40}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" stroke="hsl(var(--border))" tick={{ fill: '#888888' }} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--border))" tick={{ fill: '#888888' }} fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => formatCurrency(value)} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                    itemStyle={{ color: 'hsl(var(--foreground))' }}
                    formatter={(value: any) => formatCurrency(Number(value))}
                  />
                  <Legend />
                  <Bar dataKey="expense" name="Expense" fill="#ef4444" radius={[4, 4, 0, 0]}>
                    <LabelList dataKey="expense" position="top" formatter={(value: any) => formatCurrency(Number(value))} fill="#ffffff" fontSize={11} />
                  </Bar>
                  <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]}>
                    <LabelList dataKey="income" position="top" formatter={(value: any) => formatCurrency(Number(value))} fill="#ffffff" fontSize={11} />
                  </Bar>
                  <Bar dataKey="investment" name="Invested" fill="#3b82f6" radius={[4, 4, 0, 0]}>
                    <LabelList dataKey="investment" position="top" formatter={(value: any) => formatCurrency(Number(value))} fill="#ffffff" fontSize={11} />
                  </Bar>
                  <Bar dataKey="savings" name="Savings" fill="#facc15" radius={[4, 4, 0, 0]}>
                    <LabelList dataKey="savings" position="top" formatter={(value: any) => formatCurrency(Number(value))} fill="#ffffff" fontSize={11} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-muted-foreground flex flex-col items-center justify-center space-y-2">
                <BarChart2 className="h-8 w-8 opacity-20" />
                <span>No monthly data available yet.</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Insights This Month */}
        <Card className="col-span-1 lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-500" />
              Insights ({format(new Date(parseInt(selectedMonth.split('-')[0]), parseInt(selectedMonth.split('-')[1]) - 1), 'MMMM yyyy')})
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[300px] w-full flex flex-col justify-center gap-6 py-2">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 w-full">
              <div className="flex flex-col items-center justify-center text-center">
                <p className="text-sm text-muted-foreground mb-1">Income</p>
                <p className="text-2xl font-semibold text-emerald-500">{formatCurrency(currentMonthData.income)}</p>
              </div>
              <div className="flex flex-col items-center justify-center text-center">
                <p className="text-sm text-muted-foreground mb-1">Expenses</p>
                <p className="text-2xl font-semibold text-red-500">{formatCurrency(currentMonthData.expense)}</p>
              </div>
              <div className="flex flex-col items-center justify-center text-center md:border-l border-border">
                <p className="text-sm text-muted-foreground mb-1">Net Savings</p>
                <p className="text-3xl font-bold text-emerald-500">{formatCurrency(currentMonthSavingsNum)}</p>
              </div>
              <div className="flex flex-col items-center justify-center text-center md:border-l border-border">
                <p className="text-sm text-muted-foreground mb-1">Savings Rate</p>
                <p className="text-3xl font-bold text-emerald-500">{savingsRateNum}%</p>
              </div>
            </div>
            
            <div className="h-px w-full bg-border/50" />

            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 w-full">
              <div className="flex flex-col items-center justify-center text-center">
                <p className="text-sm text-muted-foreground mb-1">Avg Daily Spending</p>
                <p className="text-2xl font-semibold">{formatCurrency(avgDailySpending)}</p>
                <p className="text-xs text-muted-foreground mt-1">Over {daysInSelectedMonth} days</p>
              </div>
              <div className="flex flex-col items-center justify-center text-center md:border-l border-border">
                <p className="text-sm text-muted-foreground mb-1">Avg Transaction Size</p>
                <p className="text-2xl font-semibold">{formatCurrency(avgTxSize)}</p>
                <p className="text-xs text-muted-foreground mt-1">Across {expenseTxCount} txs</p>
              </div>
              <div className="flex flex-col items-center justify-center text-center md:border-l border-border">
                <p className="text-sm text-muted-foreground mb-1">Largest Expense</p>
                <p className="text-2xl font-semibold text-red-500">{formatCurrency(largestExpense.amount)}</p>
                <p className="text-xs text-muted-foreground mt-1 truncate max-w-[150px]" title={largestExpense.description}>
                  {largestExpense.description ? largestExpense.description : 'N/A'} {largestExpense.category ? `(${largestExpense.category})` : ''}
                </p>
              </div>
              <div className="flex flex-col items-center justify-center text-center md:border-l border-border">
                <p className="text-sm text-muted-foreground mb-1">Most Frequent</p>
                <p className="text-2xl font-semibold">{mostFreqCategory}</p>
                <p className="text-xs text-muted-foreground mt-1">{categoryTxCountMap.get(mostFreqCategory) || 0} txs</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Historical Trends</CardTitle>
          <CardDescription>Compare your performance over the last 6 months</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={(val: any) => setActiveTab(val)} className="w-full">
            <TabsList className="mb-4">
              <TabsTrigger value="expense">Expenses</TabsTrigger>
              <TabsTrigger value="income">Income</TabsTrigger>
              <TabsTrigger value="savings">Savings</TabsTrigger>
              <TabsTrigger value="investment">Investments</TabsTrigger>
            </TabsList>
          </Tabs>
          
          <div className="h-[300px] w-full mt-2">
            {historicalMonthlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={historicalMonthlyData} margin={{ top: 20, right: 10, left: 20, bottom: 0 }} maxBarSize={50}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" stroke="hsl(var(--border))" tick={{ fill: '#888888' }} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--border))" tick={{ fill: '#888888' }} fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => formatCurrency(value)} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                    itemStyle={{ color: 'hsl(var(--foreground))' }}
                    formatter={(value: any) => formatCurrency(Number(value))}
                    labelFormatter={(label) => `Month: ${label}`}
                  />
                  <Bar 
                    dataKey={activeTab} 
                    name={activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} 
                    fill={
                      activeTab === 'expense' ? '#ef4444' : 
                      activeTab === 'income' ? '#10b981' : 
                      activeTab === 'savings' ? '#facc15' : 
                      '#3b82f6'
                    } 
                    radius={[4, 4, 0, 0]}
                  >
                    <LabelList dataKey={activeTab} position="top" formatter={(value: any) => formatCurrency(Number(value))} fill="#ffffff" fontSize={11} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-muted-foreground flex flex-col items-center justify-center space-y-2 h-full">
                <BarChart2 className="h-8 w-8 opacity-20" />
                <span>No historical data available yet.</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 mb-8">
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Investment Allocation</CardTitle>
            <CardDescription>Where your money is invested</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px] w-full flex items-center justify-center">
            {monthlyAllocations.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={monthlyAllocations}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="amount"
                    nameKey="name"
                    label={({ value }) => formatCurrency(Number(value))}
                  >
                    {monthlyAllocations.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                    itemStyle={{ color: 'hsl(var(--foreground))' }}
                    formatter={(value: any) => formatCurrency(Number(value))}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-muted-foreground flex flex-col items-center justify-center space-y-2">
                <BarChart2 className="h-8 w-8 opacity-20" />
                <span>No active monthly SIPs found.</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Expenses by Category</CardTitle>
            <CardDescription>This month's spending breakdown</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px] w-full flex items-center justify-center">
            {categoryExpenses.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart layout="vertical" data={categoryExpenses} margin={{ top: 0, right: 50, left: 0, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" stroke="hsl(var(--border))" tick={{ fill: '#e5e7eb' }} fontSize={12} tickLine={false} axisLine={false} width={90} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                    itemStyle={{ color: 'hsl(var(--foreground))' }}
                    formatter={(value: any) => formatCurrency(Number(value))}
                  />
                  <Bar dataKey="amount" radius={[0, 4, 4, 0]} maxBarSize={20}>
                    {categoryExpenses.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                    <LabelList dataKey="amount" position="right" formatter={(value: any) => formatCurrency(Number(value))} fill="#ffffff" fontSize={11} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-muted-foreground flex flex-col items-center justify-center space-y-2">
                <BarChart2 className="h-8 w-8 opacity-20" />
                <span>No expenses recorded this month.</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Income by Category</CardTitle>
            <CardDescription>This month's income sources</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px] w-full flex items-center justify-center">
            {categoryIncome.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryIncome}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="amount"
                    nameKey="name"
                    label={({ value }) => formatCurrency(Number(value))}
                  >
                    {categoryIncome.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                    itemStyle={{ color: 'hsl(var(--foreground))' }}
                    formatter={(value: any) => formatCurrency(Number(value))}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-muted-foreground flex flex-col items-center justify-center space-y-2">
                <BarChart2 className="h-8 w-8 opacity-20" />
                <span>No income recorded this month.</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="transactions" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="transactions">Account Transactions</TabsTrigger>
          <TabsTrigger value="all_expenses">All Expenses</TabsTrigger>
        </TabsList>

        <TabsContent value="transactions">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-xl">Transactions</CardTitle>
              <div className="flex items-center gap-2">
                <Select value={selectedAccount} onValueChange={(val) => { if (val) setSelectedAccount(val); }}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Select Account">
                  {accounts.find((a: any) => a.id.toString() === selectedAccount)?.name}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {accounts
                  .filter((acc: any) => acc.type !== 'investment')
                  .map((acc: any) => (
                    <SelectItem key={acc.id} value={acc.id.toString()}>{acc.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={exportToCSV} className="gap-1.5" title="Export to CSV">
              <Download className="h-4 w-4" />
              Export
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {displayTransactions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">No transactions found. Add some to get started!</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right text-muted-foreground">Running Balance</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayTransactions.map((tx: any) => {
                  const style = getTransactionStyle(tx.type);
                  
                  // For transfers when filtering, show the direction correctly
                  let displayAmount = tx.amount;
                  let displayStyle = style;
                  let runningBalance = tx.running_balance;
                  
                  if (selectedAccount !== 'all') {
                    if (tx.to_account_id === parseInt(selectedAccount)) {
                      const accountObj = summary.accounts?.find((a: any) => a.id.toString() === selectedAccount);
                      if (accountObj?.type === 'company' || accountObj?.type === 'borrower') {
                        runningBalance = tx.running_company_cumulative;
                      } else {
                        runningBalance = tx.running_balance_dest;
                      }
                      if (tx.type === 'transfer') displayStyle = getTransactionStyle('income');
                    } else if (tx.account_id === parseInt(selectedAccount)) {
                      runningBalance = tx.running_balance;
                      if (tx.type === 'transfer') displayStyle = getTransactionStyle('expense');
                    }
                  } else if (tx.type === 'transfer') {
                    // Default for 'all' accounts view
                    displayStyle = style;
                  }
                  
                  if (displayAmount < 0) {
                    displayStyle = { 
                      ...displayStyle, 
                      sign: displayStyle.sign === '+' ? '-' : (displayStyle.sign === '-' ? '+' : displayStyle.sign) 
                    };
                  }

                  return (
                    <TableRow key={tx.id}>
                      <TableCell className="font-medium">
                        {format(new Date(tx.date), "MMM d, yyyy, h:mm a")}
                      </TableCell>
                      <TableCell>{tx.category}</TableCell>
                      <TableCell className="capitalize text-muted-foreground">
                        {tx.category === 'Balance Adjustment' ? 'Adjustment' : tx.category === 'Credit Card Bill' ? 'Bill Payment' : tx.category.includes('Split') ? 'Split' : tx.type.replace(/_/g, ' ')}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{tx.description || "-"}</TableCell>
                      <TableCell className={`text-right font-medium ${displayStyle.color}`}>
                        {displayStyle.sign}{formatCurrency(Math.abs(displayAmount))}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground font-medium tabular-nums">
                        {runningBalance !== null 
                          ? formatCurrency(runningBalance) 
                          : "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <EditTransactionDialog transaction={tx} onUpdate={() => {
                          mutate('/transactions');
                          mutate('/finance/summary');
                          mutate('/accounts');
                        }} />
                        <Button variant="ghost" size="icon" onClick={() => setDeleteConfirmId(tx.id)} className="h-8 w-8 text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      </TabsContent>

      <TabsContent value="all_expenses">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xl">All Expenses ({format(new Date(`${selectedMonth}-01`), "MMMM yyyy")})</CardTitle>
            <div className="text-2xl font-bold text-destructive">
              -{formatCurrency(allExpensesForMonth.reduce((sum: number, tx: any) => sum + tx.amount, 0))}
            </div>
          </CardHeader>
          <CardContent>
            {allExpensesForMonth.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">No expenses found for this month.</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Account</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allExpensesForMonth.map((tx: any) => (
                    <TableRow key={`expense-${tx.id}`}>
                      <TableCell className="font-medium">
                        {format(new Date(tx.date), "MMM d, yyyy, h:mm a")}
                      </TableCell>
                      <TableCell>
                        {accounts?.find((a: any) => a.id === tx.account_id)?.name || 
                         accounts?.find((a: any) => a.id === tx.to_account_id)?.name || "-"}
                      </TableCell>
                      <TableCell>{tx.category}</TableCell>
                      <TableCell className="text-muted-foreground">{tx.description || "-"}</TableCell>
                      <TableCell className="text-right font-medium text-destructive">
                        -{formatCurrency(tx.amount)}
                      </TableCell>
                      <TableCell className="text-right">
                        <EditTransactionDialog transaction={tx} onUpdate={() => {
                          mutate('/transactions');
                          mutate('/finance/summary');
                          mutate('/accounts');
                        }} />
                        <Button variant="ghost" size="icon" onClick={() => setDeleteConfirmId(tx.id)} className="h-8 w-8 text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>

      <ConfirmDeleteDialog 
        isOpen={deleteConfirmId !== null} 
        onOpenChange={(open) => !open && setDeleteConfirmId(null)}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
