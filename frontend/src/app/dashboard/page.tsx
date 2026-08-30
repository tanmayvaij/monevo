"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AddTransactionDialog } from "@/components/AddTransactionDialog";
import { EditTransactionDialog } from "@/components/EditTransactionDialog";
import { TransferDialog } from "@/components/TransferDialog";
import { InitialBalanceModal } from "@/components/InitialBalanceModal";
import { ArrowDownRight, ArrowUpRight, ArrowRight, DollarSign, Trash2, Wallet, BarChart2, LineChart as LineChartIcon, CheckSquare, Calendar } from "lucide-react";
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

  useEffect(() => {
    if (accounts.length > 0 && selectedAccount === "") {
      const nonInvestment = accounts.filter((a: any) => a.type !== 'investment');
      if (nonInvestment.length > 0) {
        setSelectedAccount(nonInvestment[0].id.toString());
      }
    }
  }, [accounts, selectedAccount]);

  const loading = loadingSummary || loadingTx || loadingUser || loadingAccounts || loadingRecurring;

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/transactions/${id}`);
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
        return { color: 'text-emerald-500', sign: '+' };
      case 'expense':
        return { color: 'text-destructive', sign: '-' };
      case 'investment':
      case 'initial_investment':
        return { color: 'text-blue-500', sign: type === 'investment' ? '-' : '+' };
      case 'loan_given':
      case 'initial_loan_given':
        return { color: 'text-orange-500', sign: type === 'loan_given' ? '-' : '+' };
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
    
    const withBalances = sorted.map(tx => {
      if (tx.account_id && balances[tx.account_id] === undefined) balances[tx.account_id] = 0;
      if (tx.to_account_id && balances[tx.to_account_id] === undefined) balances[tx.to_account_id] = 0;

      if (['income', 'opening_balance', 'investment_withdrawn', 'loan_repaid', 'initial_investment', 'initial_loan_given'].includes(tx.type)) {
        if (tx.account_id) balances[tx.account_id] += tx.amount;
      } else if (['expense', 'investment', 'loan_given'].includes(tx.type)) {
        if (tx.account_id) balances[tx.account_id] -= tx.amount;
      } else if (tx.type === 'transfer') {
        if (tx.account_id) balances[tx.account_id] -= tx.amount;
        if (tx.to_account_id) balances[tx.to_account_id] += tx.amount;
      }
      
      return { 
        ...tx, 
        running_balance: tx.account_id ? balances[tx.account_id] : null,
        running_balance_dest: tx.to_account_id ? balances[tx.to_account_id] : null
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
    return displayList.filter(tx => tx.account_id === parseInt(selectedAccount) || tx.to_account_id === parseInt(selectedAccount));
  }, [transactions, selectedAccount]);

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
  if (transactions && transactions.length > 0) {
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    transactions.forEach((tx: any) => {
      const txDate = new Date(tx.date);
      if (txDate.getMonth() === currentMonth && txDate.getFullYear() === currentYear) {
        if (tx.category !== 'Initial Balance' && tx.category !== 'Balance Adjustment') {
          if (tx.type === 'expense') {
            const current = categoryExpensesMap.get(tx.category) || 0;
            categoryExpensesMap.set(tx.category, current + tx.amount);
          } else if (tx.type === 'income') {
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
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Overview</h1>
        <div className="flex items-center gap-2">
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
        </div>
      </div>
      
      <div className="grid gap-4 md:grid-cols-4">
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
            <CardTitle className="text-sm font-medium text-muted-foreground">Money Lent (Udhari)</CardTitle>
            <ArrowDownRight className="w-4 h-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-500">{formatCurrency(summary.total_lent)}</div>
          </CardContent>
        </Card>
      </div>

      {/* Accounts Row */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">

        {summary.accounts && summary.accounts.length > 0 && (
          <>
            {summary.accounts.map((acc: any) => (
              <Card key={acc.id || 'main'} className="bg-secondary/20">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    {acc.name}
                  </CardTitle>
                  <Wallet className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{formatCurrency(acc.balance)}</div>
                  <p className="text-xs text-muted-foreground capitalize">
                    {acc.type} Balance
                  </p>
                </CardContent>
              </Card>
            ))}
          </>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7 mb-8">
        <Card className="col-span-1 lg:col-span-2">
          <CardHeader>
            <CardTitle>Monthly Overview</CardTitle>
            <CardDescription>Income, Expenses & Investments per month</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px] w-full flex items-center justify-center">
            {summary.monthly && summary.monthly.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.monthly} margin={{ top: 20, right: 10, left: 20, bottom: 0 }} maxBarSize={40}>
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

        <Card className="col-span-1 lg:col-span-5">
          <CardHeader>
            <CardTitle>Total Balance Trend</CardTitle>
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
                    formatter={(value: any) => [formatCurrency(Number(value)), 'Total Balance']}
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
      </div>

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
                <PieChart>
                  <Pie
                    data={categoryExpenses}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="amount"
                    nameKey="name"
                    label={({ value }) => formatCurrency(Number(value))}
                  >
                    {categoryExpenses.map((entry: any, index: number) => (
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

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-xl">Recent Transactions</CardTitle>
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
                  
                  if (tx.type === 'transfer') {
                    if (tx.account_id === parseInt(selectedAccount)) {
                      displayStyle = getTransactionStyle('expense');
                      runningBalance = tx.running_balance;
                    } else if (tx.to_account_id === parseInt(selectedAccount)) {
                      displayStyle = getTransactionStyle('income');
                      runningBalance = tx.running_balance_dest;
                    }
                  }

                  return (
                    <TableRow key={tx.id}>
                      <TableCell className="font-medium">
                        {format(new Date(tx.date), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell>{tx.category}</TableCell>
                      <TableCell className="capitalize text-muted-foreground">
                        {tx.category === 'Balance Adjustment' ? 'Adjustment' : tx.type.replace('_', ' ')}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{tx.description || "-"}</TableCell>
                      <TableCell className={`text-right font-medium ${displayStyle.color}`}>
                        {displayStyle.sign}{formatCurrency(displayAmount)}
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
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(tx.id)} className="h-8 w-8 text-muted-foreground hover:text-destructive">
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
    </div>
  );
}
