"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

export default function DashboardPage() {
  const { data: summary, isLoading: loadingSummary } = useSWR('/finance/summary', fetcher);
  const { data: transactions = [], isLoading: loadingTx } = useSWR('/transactions', fetcher);
  const { data: user, isLoading: loadingUser } = useSWR('/users/me', fetcher);
  const { data: accounts = [], isLoading: loadingAccounts } = useSWR('/accounts', fetcher);
  const { data: recurring = [], isLoading: loadingRecurring } = useSWR('/recurring', fetcher);
  const { data: tasks = [], isLoading: loadingTasks } = useSWR('/tasks', fetcher);

  const loading = loadingSummary || loadingTx || loadingUser || loadingAccounts || loadingRecurring || loadingTasks;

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

  const todayTasks = tasks.filter((t: any) => t.due_date && isSameDay(new Date(t.due_date), new Date()) && !t.is_completed);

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

      {/* Today's Tasks & Accounts Row */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
        
        {/* Today's Tasks Card */}
        <Card className="col-span-1 lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle>Today's Tasks</CardTitle>
              <CardDescription>What needs your attention today</CardDescription>
            </div>
            <Calendar className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {todayTasks.length > 0 ? (
              <div className="space-y-3 mt-4">
                {todayTasks.slice(0, 4).map((task: any) => (
                  <div key={task.id} className="flex items-center gap-2 p-2 bg-muted/30 rounded border">
                    <CheckSquare className="w-4 h-4 text-blue-500" />
                    <span className="text-sm font-medium flex-1 truncate">{task.title}</span>
                  </div>
                ))}
                {todayTasks.length > 4 && (
                  <div className="text-xs text-muted-foreground text-center pt-2">
                    +{todayTasks.length - 4} more tasks
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-6 text-muted-foreground">
                <CheckSquare className="w-8 h-8 opacity-20 mb-2" />
                <span className="text-sm">No tasks due today!</span>
              </div>
            )}
          </CardContent>
        </Card>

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
        <Card className="col-span-1 lg:col-span-4">
          <CardHeader>
            <CardTitle>Monthly Overview</CardTitle>
            <CardDescription>Income, Expenses & Investments per month</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px] w-full flex items-center justify-center">
            {summary.monthly && summary.monthly.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.monthly} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => formatCurrency(value)} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                    itemStyle={{ color: 'hsl(var(--foreground))' }}
                    formatter={(value: any) => formatCurrency(Number(value))}
                  />
                  <Legend />
                  <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expense" name="Expense" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="investment" name="Invested" fill="#3b82f6" radius={[4, 4, 0, 0]} />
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

        <Card className="col-span-1 lg:col-span-3">
          <CardHeader>
            <CardTitle>Daily Trend</CardTitle>
            <CardDescription>Income vs Expenses day by day</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px] w-full flex items-center justify-center">
            {summary.daily && summary.daily.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={summary.daily} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="day" 
                    stroke="hsl(var(--muted-foreground))" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false}
                    tickFormatter={(val) => {
                      try { return format(new Date(val), 'MMM d'); } catch(e) { return val; }
                    }}
                  />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => formatCurrency(value)} />
                  <Tooltip 
                    labelFormatter={(val) => {
                      try { return format(new Date(val), 'MMM d, yyyy'); } catch(e) { return val; }
                    }}
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                    formatter={(value: any) => formatCurrency(Number(value))}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="income" name="Income" stroke="#10b981" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                  <Line type="monotone" dataKey="expense" name="Expense" stroke="#ef4444" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-muted-foreground flex flex-col items-center justify-center space-y-2">
                <LineChartIcon className="h-8 w-8 opacity-20" />
                <span>No daily data available yet.</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-2 mb-8">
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
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Recent Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          {transactions.filter((tx: any) => tx.category !== 'Initial Balance').length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">No transactions found. Add some to get started!</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.filter((tx: any) => tx.category !== 'Initial Balance').map((tx: any) => {
                  const style = getTransactionStyle(tx.type);
                  return (
                    <TableRow key={tx.id}>
                      <TableCell className="font-medium">
                        {format(new Date(tx.date), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {tx.type === 'transfer' && tx.to_account_id ? (
                          <span className="flex items-center gap-1">
                            {accounts.find((a: any) => a.id === tx.account_id)?.name || "Unknown"}
                            <ArrowRight className="h-3 w-3" />
                            {accounts.find((a: any) => a.id === tx.to_account_id)?.name || "Unknown"}
                          </span>
                        ) : (
                          accounts.find((a: any) => a.id === tx.account_id)?.name || "-"
                        )}
                      </TableCell>
                      <TableCell>{tx.category}</TableCell>
                      <TableCell className="capitalize text-muted-foreground">
                        {tx.category === 'Initial Balance' ? 'Initial Balance' : tx.type.replace('_', ' ')}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{tx.description || "-"}</TableCell>
                      <TableCell className={`text-right font-medium ${style.color}`}>
                        {style.sign}{formatCurrency(tx.amount)}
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
