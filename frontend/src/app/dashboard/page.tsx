"use client";

import React, { useState, useMemo } from "react";
import useSWR, { mutate } from "swr";
import Link from "next/link";
import { format } from "date-fns";
import fetcher from "@/lib/fetcher";
import { 
  TrendingUp, 
  Wallet, 
  CreditCard, 
  Users, 
  LineChart as LineChartIcon,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  LayoutDashboard,
  PieChart as PieChartIcon
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AddTransactionDialog } from "@/components/AddTransactionDialog";
import { TransferDialog } from "@/components/TransferDialog";
import { 
  BarChart, 
  Bar, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  LabelList 
} from "recharts";

interface Account {
  id: number;
  name: string;
  type: string;
  balance: number;
}

interface MonthlyData {
  month: string;
  income: number;
  expense: number;
  investment: number;
  savings: number;
}

interface BalancePoint {
  date: string;
  balance: number;
  networth?: number;
  [key: string]: unknown;
}

interface FinanceSummary {
  net_worth: number;
  liquid_balance: number;
  total_invested: number;
  total_owed_to_me: number;
  accounts: Account[];
  monthly?: MonthlyData[];
  balance_history?: BalancePoint[];
  [key: string]: unknown;
}

interface Transaction {
  id: number;
  date: string;
  amount: number;
  type: string;
  category: string;
  description?: string;
  account_id?: number;
  to_account_id?: number;
}

interface UserProfile {
  name?: string;
  full_name?: string;
  currency?: string;
  [key: string]: unknown;
}

const PIE_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#14b8a6'];

// Custom Standalone Tooltip for Recharts (defined outside to avoid react-hooks/static-components)
function CustomChartTooltip({ 
  active, 
  payload, 
  label, 
  mode = "liquid",
  currency = "USD",
  accounts
}: { 
  active?: boolean; 
  payload?: Array<{ payload: Record<string, unknown> }>; 
  label?: string; 
  mode?: "liquid" | "networth";
  currency?: string;
  accounts?: Array<{ name: string }>;
}) {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    const formatCur = (val: number) => {
      return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(val);
    };

    const formattedDate = (() => {
      try {
        return label ? format(new Date(label), 'MMM d, yyyy') : '';
      } catch {
        return label || '';
      }
    })();

    if (mode === "liquid") {
      const totalLiquid = Number(data.balance ?? data.liquid_balance ?? 0);
      const accountsList: Array<[string, unknown]> = accounts && accounts.length > 0
        ? accounts.map(a => [a.name, data[a.name] ?? 0])
        : Object.entries(data).filter(([k]) => {
            const lowerK = k.toLowerCase();
            return (
              k !== 'date' &&
              k !== 'id' &&
              lowerK !== 'balance' &&
              lowerK !== 'liquid_balance' &&
              lowerK !== 'liquid' &&
              !lowerK.includes('net') &&
              !lowerK.includes('worth') &&
              !lowerK.includes('invest') &&
              !lowerK.includes('owed') &&
              !lowerK.includes('by_me') &&
              !lowerK.includes('to_me')
            );
          });

      return (
        <div className="bg-[#14181c] border border-[#273037] rounded-xl p-3 text-white shadow-xl min-w-[200px]">
          <div className="mb-2 text-[11px] text-[#8d9590] font-semibold">
            {formattedDate}
          </div>
          
          <div className="flex items-center justify-between gap-4 text-xs">
            <span className="text-[#8d9590] font-medium">Liquid Cash</span>
            <span className="font-bold text-[#12b76a]">
              {formatCur(totalLiquid)}
            </span>
          </div>

          {accountsList.length > 0 && (
            <div className="mt-2 pt-2 border-t border-[#232b31] space-y-1.5">
              <span className="text-[10px] text-[#717874] uppercase font-semibold tracking-wider block">
                Savings Accounts
              </span>
              {accountsList.map(([accName, accVal]) => (
                <div key={accName} className="flex items-center justify-between gap-4 text-xs">
                  <span className="text-[#8d9590] truncate max-w-[130px]">{accName}</span>
                  <span className="font-medium text-[#f4f6f2] text-right">
                    {formatCur(Number(accVal) || 0)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    // Net Worth Mode
    const totalNetWorth = Number(data.networth ?? 0);
    const aggregates = [
      { key: 'networth', label: 'Net Worth', val: totalNetWorth, color: '#3985f5', isHero: true },
      { key: 'balance', label: 'Liquid Cash', val: Number(data.balance ?? 0), color: '#12b76a' },
      { key: 'invested', label: 'Invested', val: Number(data.invested ?? 0), color: '#70a7ff' },
      { key: 'owed_to_me', label: 'Owed to you', val: Number(data.owed_to_me ?? 0), color: '#d99516' },
      { key: 'owed_by_me', label: 'Debt', val: Number(data.owed_by_me ?? 0), color: '#f0444f' },
    ].filter(item => item.isHero || item.val !== 0);

    return (
      <div className="bg-[#14181c] border border-[#273037] rounded-xl p-3 text-white shadow-xl min-w-[190px]">
        <div className="mb-2 text-[11px] text-[#8d9590] font-semibold">
          {formattedDate}
        </div>
        <div className="space-y-1.5 text-xs">
          {aggregates.map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-4">
              <span className={item.isHero ? "font-semibold text-white" : "text-[#8d9590]"}>
                {item.label}
              </span>
              <span className="font-semibold text-right" style={{ color: item.color }}>
                {formatCur(item.val)}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return null;
}

export default function DashboardPage() {
  const { data: summary, isLoading: loadingSummary } = useSWR<FinanceSummary>('/finance/summary', fetcher);
  const { data: transactions = [], isLoading: loadingTx } = useSWR<Transaction[]>('/transactions', fetcher);
  const { data: user, isLoading: loadingUser } = useSWR<UserProfile>('/users/me', fetcher);
  const { isLoading: loadingAccounts } = useSWR<Account[]>('/accounts', fetcher);

  const [trendTab, setTrendTab] = useState<"liquid" | "networth">("liquid");
  const [historyTab, setHistoryTab] = useState<"expense" | "income" | "savings" | "investment">("expense");
  const [selectedMonth, setSelectedMonth] = useState<string>(
    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
  );

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: user?.currency || "USD",
    }).format(amount);
  };

  const formatCompactCurrency = (amount: number) => {
    const abs = Math.abs(amount);
    const symbol = user?.currency === "INR" ? "₹" : user?.currency === "EUR" ? "€" : user?.currency === "GBP" ? "£" : "$";
    if (abs >= 10000000) return `${symbol}${(amount / 10000000).toFixed(1)}Cr`;
    if (abs >= 100000) return `${symbol}${(amount / 100000).toFixed(1)}L`;
    if (abs >= 1000) return `${symbol}${(amount / 1000).toFixed(0)}k`;
    return `${symbol}${Math.round(amount)}`;
  };

  const totalDebt = useMemo(() => {
    return summary?.accounts?.reduce((sum: number, acc: Account) => {
      if ((acc.type === 'loan' || acc.type === 'borrower' || acc.type === 'company') && acc.balance < 0) {
        return sum + Math.abs(acc.balance);
      }
      return sum;
    }, 0) || 0;
  }, [summary]);

  const availableMonths = useMemo<string[]>(() => {
    const current = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    if (!summary?.monthly) return [current];
    const months = new Set<string>(summary.monthly.map(m => m.month));
    months.add(current);
    return Array.from(months).sort().reverse();
  }, [summary]);

  const historicalMonthlyData = useMemo(() => {
    if (!summary?.monthly) return [];
    const recentMonths = availableMonths.slice(0, 6).reverse();
    return recentMonths.map(m => {
      const existing = summary.monthly?.find(sm => sm.month === m);
      return existing || { month: m, income: 0, expense: 0, investment: 0, savings: 0 };
    });
  }, [summary, availableMonths]);

  // Compute Liquid Balance chart data
  const liquidBalanceChartData = useMemo(() => {
    if (!summary?.balance_history) return [];
    const savingsAccounts = (summary.accounts || []).filter(a => ['savings', 'cash'].includes(a.type));
    if (!transactions.length) {
      return summary.balance_history.map(day => {
        const dp: Record<string, unknown> = { date: day.date, balance: day.balance };
        savingsAccounts.forEach(acc => {
          dp[acc.name] = acc.balance;
        });
        return dp;
      });
    }

    const sortedTxs = [...transactions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const balances: Record<number, number> = {};

    let txIndex = 0;
    return summary.balance_history.map(day => {
      const dayEnd = new Date(day.date + 'T23:59:59.999Z').getTime();

      while (txIndex < sortedTxs.length && new Date(sortedTxs[txIndex].date).getTime() <= dayEnd) {
        const tx = sortedTxs[txIndex];
        if (['income', 'opening_balance', 'investment_withdrawn', 'loan_repaid', 'initial_investment', 'initial_loan_given', 'reimbursement_received', 'initial_receivable'].includes(tx.type)) {
          if (tx.account_id) balances[tx.account_id] = (balances[tx.account_id] || 0) + tx.amount;
        } else if (['expense', 'investment', 'loan_given', 'reimbursable_expense', 'transfer'].includes(tx.type)) {
          if (tx.account_id) balances[tx.account_id] = (balances[tx.account_id] || 0) - tx.amount;
        }

        if (['transfer', 'investment', 'loan_given', 'reimbursable_expense', 'initial_receivable', 'initial_loan_given'].includes(tx.type)) {
          if (tx.to_account_id) balances[tx.to_account_id] = (balances[tx.to_account_id] || 0) + tx.amount;
        }
        if (['loan_repaid', 'reimbursement_received', 'investment_withdrawn'].includes(tx.type)) {
          if (tx.to_account_id) balances[tx.to_account_id] = (balances[tx.to_account_id] || 0) - tx.amount;
        }
        txIndex++;
      }

      const dataPoint: Record<string, unknown> = { date: day.date, balance: day.balance };
      savingsAccounts.forEach(acc => {
        dataPoint[acc.name] = balances[acc.id] || 0;
      });
      return dataPoint;
    });
  }, [summary, transactions]);

  // Expenses & Income calculation for the selected month
  const { categoryExpenses, currentMonthData, currentMonthSavingsNum, savingsRateNum, avgDailySpending, avgTxSize, largestExpense, mostFreqCategory } = useMemo(() => {
    const categoryExpensesMap = new Map<string, number>();
    const categoryTxCountMap = new Map<string, number>();
    let expenseTxCount = 0;
    let maxExpense = { amount: 0, description: '', category: '' };

    if (transactions && transactions.length > 0) {
      const [selYear, selMonth] = selectedMonth.split('-');
      const targetMonth = parseInt(selMonth) - 1;
      const targetYear = parseInt(selYear);

      transactions.forEach(tx => {
        const txDate = new Date(tx.date);
        if (txDate.getMonth() === targetMonth && txDate.getFullYear() === targetYear) {
          if (tx.category !== 'Initial Balance' && tx.category !== 'Balance Adjustment') {
            if (tx.type === 'expense') {
              const current = categoryExpensesMap.get(tx.category) || 0;
              categoryExpensesMap.set(tx.category, current + tx.amount);
              expenseTxCount++;
              if (tx.amount > maxExpense.amount) {
                maxExpense = { amount: tx.amount, description: tx.description || 'Unnamed', category: tx.category };
              }
              categoryTxCountMap.set(tx.category, (categoryTxCountMap.get(tx.category) || 0) + 1);
            }
          }
        }
      });
    }

    const catExpenses = Array.from(categoryExpensesMap.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);

    const mData = summary?.monthly?.find(m => m.month === selectedMonth) || {
      month: selectedMonth,
      income: 0,
      expense: 0,
      investment: 0,
      savings: 0
    };

    const savings = mData.income - mData.expense;
    const sRate = mData.income > 0 ? ((savings / mData.income) * 100).toFixed(1) : "0";

    const [selYear, selMonth] = selectedMonth.split('-');
    const isCurrentMonth = new Date().getMonth() === parseInt(selMonth) - 1 && new Date().getFullYear() === parseInt(selYear);
    const daysInSelectedMonth = isCurrentMonth ? new Date().getDate() : new Date(parseInt(selYear), parseInt(selMonth), 0).getDate();

    const dailySpend = daysInSelectedMonth > 0 ? mData.expense / daysInSelectedMonth : 0;
    const avgTx = expenseTxCount > 0 ? mData.expense / expenseTxCount : 0;

    const topCategory = Array.from(categoryTxCountMap.entries()).sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return (categoryExpensesMap.get(b[0]) || 0) - (categoryExpensesMap.get(a[0]) || 0);
    })[0]?.[0] || 'None';

    return {
      categoryExpenses: catExpenses,
      currentMonthData: mData,
      currentMonthSavingsNum: savings,
      savingsRateNum: sRate,
      avgDailySpending: dailySpend,
      avgTxSize: avgTx,
      largestExpense: maxExpense,
      mostFreqCategory: topCategory
    };
  }, [transactions, selectedMonth, summary]);

  const loading = loadingSummary || loadingTx || loadingUser || loadingAccounts;

  if (loading) {
    return (
      <div className="w-full min-h-[500px] flex flex-col items-center justify-center gap-3 text-[#8d9590]">
        <div className="w-8 h-8 rounded-full border-2 border-[#b7ff45] border-t-transparent animate-spin" />
        <span className="text-xs font-medium">Loading financial intelligence...</span>
      </div>
    );
  }

  if (!summary) return null;

  return (
    <div className="w-full space-y-3.5 pb-2">
      
      {/* 1. TOP HEADER & PRIMARY ACTIONS */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-[#1f262b]">
        {/* Left: Branding, Title & Date */}
        <div className="flex items-start sm:items-center gap-3 sm:gap-4">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#1a2127] to-[#12161a] border border-[#2a343d] flex items-center justify-center text-[#b7ff45] shadow-[0_0_20px_rgba(183,255,69,0.08)] shrink-0">
            <LayoutDashboard className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-0.5 sm:mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8d9590]">Executive Overview</span>
              <span className="text-[#36413a]">•</span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#b7ff45] bg-[#17241b] border border-[#263c26] px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-[#b7ff45] animate-pulse" />
                Live Sync
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-[#f4f6f2]">
              Good morning{user?.name ? `, ${user.name}` : ''}
            </h1>
            <p className="text-xs sm:text-sm text-[#8d9590] mt-0.5 max-w-xl leading-relaxed">
              Track net worth trajectory, liquidity, and monthly cash flow metrics for <span className="text-[#f4f6f2] font-semibold">{format(new Date(selectedMonth + '-01'), 'MMMM yyyy')}</span>.
            </p>
          </div>
        </div>

        {/* Right: Month Selector & Quick Actions */}
        <div className="grid grid-cols-2 md:flex items-center gap-2 sm:gap-2.5 w-full md:w-auto pt-1 md:pt-0">
          {/* Month Selector */}
          <div className="relative w-full md:w-auto">
            <select 
              className="w-full md:w-auto h-9 sm:h-10 pl-3 pr-7 sm:pl-3.5 sm:pr-8 bg-[#14181c] border border-[#273037] hover:border-[#38444e] rounded-xl text-xs font-semibold text-[#f4f6f2] outline-none cursor-pointer appearance-none transition-all shadow-inner"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            >
              {availableMonths.map(m => (
                <option key={m} value={m}>{format(new Date(m + '-01'), 'MMM yyyy')}</option>
              ))}
            </select>
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#717874] text-[10px]">
              ▼
            </div>
          </div>

          {/* Quick Transfer */}
          <TransferDialog onTransfer={() => {
            mutate('/transactions');
            mutate('/finance/summary');
            mutate('/accounts');
          }}>
            <Button 
              variant="outline" 
              className="w-full md:w-auto h-9 sm:h-10 px-3 sm:px-3.5 rounded-xl border-[#2a323a] bg-[#14181c] hover:bg-[#1a2026] text-[#8d9590] hover:text-[#f4f6f2] text-xs font-semibold gap-1.5 cursor-pointer shadow-sm flex items-center justify-center"
            >
              <span>⇄ Transfer</span>
            </Button>
          </TransferDialog>

          {/* Add Transaction */}
          <AddTransactionDialog onAdd={() => {
            mutate('/transactions');
            mutate('/finance/summary');
            mutate('/accounts');
          }}>
            <Button className="col-span-2 md:col-span-1 primary !bg-[#b7ff45] hover:!bg-[#c8ff5e] !text-[#10130f] !border-[#b7ff45] h-9.5 sm:h-10 px-4 rounded-xl font-bold !text-[13px] sm:!text-[15px] border-0 shadow-[0_2px_14px_rgba(183,255,69,0.3)] hover:shadow-[0_4px_22px_rgba(183,255,69,0.45)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer w-full md:w-auto">
              <span className="font-extrabold text-base leading-none">⊕</span>
              <span className="font-bold tracking-tight">Add Transaction</span>
            </Button>
          </AddTransactionDialog>
        </div>
      </div>

      {/* 2. HERO SUMMARY STAT CARDS (5-CARD EXECUTIVE STRIP) */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2 sm:gap-2.5">
        
        {/* Net Worth (Hero card spanning full width on mobile) */}
        <Link 
          href="/dashboard/accounts" 
          className="col-span-2 md:col-span-1 group bg-[#15191d] hover:bg-[#1a2026] border border-[#242b31] hover:border-[#38434c] rounded-xl p-3 sm:p-3.5 transition-all shadow-sm hover:shadow-md flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-1.5 sm:mb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#8d9590] group-hover:text-white transition-colors">Net Worth</span>
              <span className="text-[10px] text-[#717874] font-medium hidden xs:inline">• Total Equity</span>
            </div>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#182335] text-[#70a7ff] border border-[#24354f] flex items-center justify-center shrink-0">
              <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-extrabold text-[#70a7ff] tracking-tight">
              {formatCurrency(summary.net_worth)}
            </div>
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#717874] mt-1 font-medium">
              <span>Assets − Liabilities</span>
              <span className="text-[#8d9590] group-hover:text-white transition-colors">›</span>
            </div>
          </div>
        </Link>

        {/* Liquid Balance */}
        <Link 
          href="/dashboard/accounts" 
          className="col-span-1 group bg-[#15191d] hover:bg-[#1a2026] border border-[#242b31] hover:border-[#38434c] rounded-xl p-2.5 sm:p-3.5 transition-all shadow-sm hover:shadow-md flex flex-col justify-between min-w-0"
        >
          <div className="flex items-center justify-between mb-1.5 sm:mb-2">
            <span className="text-[11px] sm:text-xs font-semibold text-[#8d9590] group-hover:text-white transition-colors truncate">Liquid Balance</span>
            <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#14261b] text-[#12b76a] border border-[#233f2b] flex items-center justify-center shrink-0">
              <Wallet className="w-3 h-3 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-base sm:text-xl lg:text-2xl font-extrabold text-[#f4f6f2] tracking-tight truncate">
              {formatCurrency(summary.liquid_balance)}
            </div>
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#717874] mt-1 font-medium">
              <span className="truncate">Cash & Bank</span>
              <span className="text-[#8d9590] group-hover:text-white transition-colors shrink-0 ml-1">›</span>
            </div>
          </div>
        </Link>

        {/* Total Invested */}
        <Link 
          href="/dashboard/accounts" 
          className="col-span-1 group bg-[#15191d] hover:bg-[#1a2026] border border-[#242b31] hover:border-[#38434c] rounded-xl p-2.5 sm:p-3.5 transition-all shadow-sm hover:shadow-md flex flex-col justify-between min-w-0"
        >
          <div className="flex items-center justify-between mb-1.5 sm:mb-2">
            <span className="text-[11px] sm:text-xs font-semibold text-[#8d9590] group-hover:text-white transition-colors truncate">Invested</span>
            <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#1a2034] text-[#818cf8] border border-[#283250] flex items-center justify-center shrink-0">
              <LineChartIcon className="w-3 h-3 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-base sm:text-xl lg:text-2xl font-extrabold text-[#818cf8] tracking-tight truncate">
              {formatCurrency(summary.total_invested)}
            </div>
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#717874] mt-1 font-medium">
              <span className="truncate">Stocks & SIPs</span>
              <span className="text-[#8d9590] group-hover:text-white transition-colors shrink-0 ml-1">›</span>
            </div>
          </div>
        </Link>

        {/* Owed to You */}
        <Link 
          href="/dashboard/accounts" 
          className="col-span-1 group bg-[#15191d] hover:bg-[#1a2026] border border-[#242b31] hover:border-[#38434c] rounded-xl p-2.5 sm:p-3.5 transition-all shadow-sm hover:shadow-md flex flex-col justify-between min-w-0"
        >
          <div className="flex items-center justify-between mb-1.5 sm:mb-2">
            <span className="text-[11px] sm:text-xs font-semibold text-[#8d9590] group-hover:text-white transition-colors truncate">Owed to You</span>
            <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#2a2018] text-[#f2a51a] border border-[#443324] flex items-center justify-center shrink-0">
              <Users className="w-3 h-3 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-base sm:text-xl lg:text-2xl font-extrabold text-[#f2a51a] tracking-tight truncate">
              {formatCurrency(summary.total_owed_to_me)}
            </div>
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#717874] mt-1 font-medium">
              <span className="truncate">Split Clears</span>
              <span className="text-[#8d9590] group-hover:text-white transition-colors shrink-0 ml-1">›</span>
            </div>
          </div>
        </Link>

        {/* Total Debt */}
        <Link 
          href="/dashboard/accounts" 
          className="col-span-1 group bg-[#15191d] hover:bg-[#1a2026] border border-[#242b31] hover:border-[#38434c] rounded-xl p-2.5 sm:p-3.5 transition-all shadow-sm hover:shadow-md flex flex-col justify-between min-w-0"
        >
          <div className="flex items-center justify-between mb-1.5 sm:mb-2">
            <span className="text-[11px] sm:text-xs font-semibold text-[#8d9590] group-hover:text-white transition-colors truncate">Total Debt</span>
            <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#2e191b] text-[#f0444f] border border-[#482427] flex items-center justify-center shrink-0">
              <CreditCard className="w-3 h-3 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-base sm:text-xl lg:text-2xl font-extrabold text-[#f0444f] tracking-tight truncate">
              {formatCurrency(totalDebt)}
            </div>
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#717874] mt-1 font-medium">
              <span className="truncate">Liabilities</span>
              <span className="text-[#8d9590] group-hover:text-white transition-colors shrink-0 ml-1">›</span>
            </div>
          </div>
        </Link>
      </div>

      {/* 3. MONTHLY CASH FLOW & SAVINGS PULSE BAR */}
      <div className="bg-[#15191d] border border-[#252c32] rounded-xl p-3 sm:p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#22292f]">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-[#b7ff45] shrink-0" />
            <h3 className="text-xs sm:text-sm font-bold text-[#f4f6f2] truncate">
              Monthly Cash Flow Health
            </h3>
            <span className="text-[10px] sm:text-xs text-[#8d9590] font-normal hidden xs:inline truncate">
              ({format(new Date(selectedMonth + '-01'), 'MMM yyyy')})
            </span>
          </div>

          {/* Savings Rate Badge */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] text-[#8d9590] hidden sm:inline">Savings Rate:</span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] sm:text-xs font-bold border ${
              Number(savingsRateNum) >= 30 
                ? 'bg-[#182a1d] text-[#12b76a] border-[#294530]' 
                : Number(savingsRateNum) > 0 
                ? 'bg-[#2d2516] text-[#f2a51a] border-[#4b3c22]' 
                : 'bg-[#2d181a] text-[#f0444f] border-[#492225]'
            }`}>
              {savingsRateNum}%
            </span>
          </div>
        </div>

        {/* 4 Micro Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-2.5 pt-2 sm:pt-2.5">
          <div className="min-w-0">
            <span className="text-[10px] sm:text-[11px] text-[#8d9590] uppercase font-semibold tracking-wider block truncate">Income</span>
            <div className="text-sm sm:text-base md:text-lg font-bold text-[#12b76a] mt-0.5 flex items-center gap-1 truncate">
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{formatCurrency(currentMonthData.income || 0)}</span>
            </div>
          </div>

          <div className="min-w-0">
            <span className="text-[10px] sm:text-[11px] text-[#8d9590] uppercase font-semibold tracking-wider block truncate">Expenses</span>
            <div className="text-sm sm:text-base md:text-lg font-bold text-[#f0444f] mt-0.5 flex items-center gap-1 truncate">
              <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{formatCurrency(currentMonthData.expense || 0)}</span>
            </div>
          </div>

          <div className="min-w-0">
            <span className="text-[10px] sm:text-[11px] text-[#8d9590] uppercase font-semibold tracking-wider block truncate">Net Saved</span>
            <div className={`text-sm sm:text-base md:text-lg font-bold mt-0.5 truncate ${currentMonthSavingsNum >= 0 ? 'text-[#12b76a]' : 'text-[#f0444f]'}`}>
              {currentMonthSavingsNum >= 0 ? '+' : ''}{formatCurrency(currentMonthSavingsNum || 0)}
            </div>
          </div>

          <div className="min-w-0">
            <span className="text-[10px] sm:text-[11px] text-[#8d9590] uppercase font-semibold tracking-wider block truncate">Daily Burn</span>
            <div className="text-sm sm:text-base md:text-lg font-bold text-[#f4f6f2] mt-0.5 truncate">
              {formatCurrency(avgDailySpending || 0)}
              <span className="text-[9px] sm:text-[10px] text-[#717874] font-normal ml-0.5">/day</span>
            </div>
          </div>
        </div>

        {/* Footnote Context */}
        <div className="mt-2.5 pt-2 border-t border-[#20262b] flex flex-col sm:flex-row sm:items-center justify-between text-[11px] sm:text-xs text-[#8d9590] gap-1 sm:gap-2">
          <div className="flex items-center gap-1.5 truncate">
            <span className="w-1.5 h-1.5 rounded-full bg-[#f2a51a] shrink-0" />
            <span className="truncate">Largest: <b className="text-[#f4f6f2]">{largestExpense.description || 'None'}</b> ({formatCurrency(largestExpense.amount || 0)})</span>
          </div>
          <div className="flex items-center gap-1.5 truncate">
            <span className="w-1.5 h-1.5 rounded-full bg-[#70a7ff] shrink-0" />
            <span className="truncate">Top: <b className="text-[#f4f6f2]">{mostFreqCategory}</b> • Avg: {formatCurrency(avgTxSize || 0)}</span>
          </div>
        </div>
      </div>

      {/* 4. CHARTS ROW: 2-COLUMN BALANCED LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        
        {/* Left: Trend Graph (Liquid Balance or Net Worth Toggle) */}
        <div className="lg:col-span-7 bg-[#15191d] border border-[#252c32] rounded-xl p-3.5 sm:p-4 shadow-sm flex flex-col justify-between overflow-hidden">
          <div>
            {/* Header with Switcher Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-2.5">
              <div>
                <span className="text-xs font-semibold text-[#8d9590] uppercase tracking-wider block">Portfolio Trajectory</span>
                <div className="text-2xl font-extrabold text-[#f4f6f2] mt-0.5">
                  {trendTab === "liquid" 
                    ? formatCurrency(summary.liquid_balance) 
                    : formatCurrency(summary.net_worth)}
                </div>
              </div>

              {/* Segmented Pill Switcher */}
              <div className="flex items-center bg-[#13171a] p-1 rounded-xl border border-[#242b30] w-full sm:w-auto">
                <button
                  onClick={() => setTrendTab("liquid")}
                  className={`flex-1 sm:flex-initial text-center px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    trendTab === "liquid" 
                      ? 'bg-[#222c23] text-[#b7ff45] border border-[#3e5239] shadow-xs' 
                      : 'text-[#8d9590] hover:text-white'
                  }`}
                >
                  Liquid Cash
                </button>
                <button
                  onClick={() => setTrendTab("networth")}
                  className={`flex-1 sm:flex-initial text-center px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    trendTab === "networth" 
                      ? 'bg-[#182335] text-[#70a7ff] border border-[#24354f] shadow-xs' 
                      : 'text-[#8d9590] hover:text-white'
                  }`}
                >
                  Net Worth
                </button>
              </div>
            </div>
          </div>

          {/* Area Chart Container */}
          <div className="h-[220px] w-full pt-1.5">
            {trendTab === "liquid" ? (
              liquidBalanceChartData && liquidBalanceChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={liquidBalanceChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorLiquid" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#12b76a" stopOpacity={0.25} />
                        <stop offset="100%" stopColor="#12b76a" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1f262b" />
                    <XAxis 
                      dataKey="date" 
                      stroke="#717874" 
                      tick={{ fill: '#717874' }} 
                      fontSize={11} 
                      tickLine={false} 
                      axisLine={false} 
                      tickFormatter={(val) => {
                        try { return format(new Date(val), 'MMM d'); } catch { return ''; }
                      }} 
                    />
                    <YAxis 
                      stroke="#717874" 
                      tick={{ fill: '#717874' }} 
                      fontSize={10} 
                      tickLine={false} 
                      axisLine={false} 
                      tickFormatter={(value) => formatCompactCurrency(value)} 
                      width={48} 
                    />
                    <Tooltip 
                      content={
                        <CustomChartTooltip 
                          mode="liquid" 
                          currency={user?.currency} 
                          accounts={summary?.accounts?.filter(a => ['savings', 'cash'].includes(a.type))} 
                        />
                      } 
                      cursor={{ stroke: '#2e3842', strokeWidth: 1 }} 
                    />
                    <Area 
                      type="monotone" 
                      dataKey="balance" 
                      name="Liquid Balance" 
                      stroke="#12b76a" 
                      strokeWidth={2.5} 
                      fillOpacity={1} 
                      fill="url(#colorLiquid)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-[#8d9590]">No balance history recorded</div>
              )
            ) : (
              summary.balance_history && summary.balance_history.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={summary.balance_history} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorNetWorth" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3985f5" stopOpacity={0.25} />
                        <stop offset="100%" stopColor="#3985f5" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1f262b" />
                    <XAxis 
                      dataKey="date" 
                      stroke="#717874" 
                      tick={{ fill: '#717874' }} 
                      fontSize={11} 
                      tickLine={false} 
                      axisLine={false} 
                      tickFormatter={(val) => {
                        try { return format(new Date(val), 'MMM d'); } catch { return ''; }
                      }} 
                    />
                    <YAxis 
                      stroke="#717874" 
                      tick={{ fill: '#717874' }} 
                      fontSize={10} 
                      tickLine={false} 
                      axisLine={false} 
                      tickFormatter={(value) => formatCompactCurrency(value)} 
                      width={48} 
                    />
                    <Tooltip 
                      content={<CustomChartTooltip mode="networth" currency={user?.currency} />} 
                      cursor={{ stroke: '#2e3842', strokeWidth: 1 }} 
                    />
                    <Area 
                      type="monotone" 
                      dataKey="networth" 
                      stroke="#3985f5" 
                      strokeWidth={2.5} 
                      fillOpacity={1} 
                      fill="url(#colorNetWorth)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-[#8d9590]">No net worth history recorded</div>
              )
            )}
          </div>
        </div>

        {/* Right: Expenses by Category Donut */}
        <div className="lg:col-span-5 bg-[#15191d] border border-[#252c32] rounded-xl p-3.5 sm:p-4 shadow-sm flex flex-col justify-between overflow-hidden">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-2">
              <PieChartIcon className="w-4 h-4 text-[#ff5a5f]" />
              <h3 className="text-sm font-bold text-[#f4f6f2]">Expenses by Category</h3>
            </div>
            <span className="text-xs text-[#8d9590] font-medium">
              Total: {formatCurrency(currentMonthData.expense || 0)}
            </span>
          </div>

          {categoryExpenses.length === 0 ? (
            <div className="h-[220px] flex flex-col items-center justify-center text-center p-4 text-[#8d9590]">
              <div className="w-9 h-9 rounded-xl bg-[#1c2228] flex items-center justify-center mb-1.5 text-[#717874]">
                <PieChartIcon className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-[#f4f6f2]">No expenses in this month</span>
              <span className="text-[11px] mt-0.5">Switch to an earlier month to see category breakdown.</span>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 py-1">
              {/* Donut Chart */}
              <div className="relative w-36 h-36 shrink-0">
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xs text-[#8d9590] uppercase font-semibold text-[10px]">Total</span>
                  <span className="text-sm font-extrabold text-white tracking-tight">
                    {formatCurrency(currentMonthData.expense || 0)}
                  </span>
                </div>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie 
                      data={categoryExpenses} 
                      cx="50%" 
                      cy="50%" 
                      innerRadius={48} 
                      outerRadius={68} 
                      paddingAngle={2.5} 
                      dataKey="amount" 
                      stroke="none"
                    >
                      {categoryExpenses.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Category Legend List */}
              <div className="flex-1 w-full max-h-[170px] overflow-y-auto scrollbar-none space-y-1.5 pr-1">
                {categoryExpenses.map((entry, index) => {
                  const percent = currentMonthData.expense > 0 
                    ? ((entry.amount / currentMonthData.expense) * 100).toFixed(0) 
                    : 0;

                  return (
                    <div key={index} className="flex items-center justify-between text-xs py-1 px-1.5 rounded-lg hover:bg-[#1c2228] transition-colors">
                      <div className="flex items-center gap-2 min-w-0">
                        <div 
                          className="w-2.5 h-2.5 rounded-sm shrink-0" 
                          style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} 
                        />
                        <span className="text-[#f4f6f2] font-medium truncate max-w-[110px]" title={entry.name}>
                          {entry.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[#8d9590] font-mono text-[11px]">{percent}%</span>
                        <span className="font-semibold text-[#d4dad5]">{formatCurrency(entry.amount)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 5. HISTORICAL 6-MONTH TRENDS CARD */}
      <div className="bg-[#15191d] border border-[#252c32] rounded-xl p-3.5 sm:p-4 shadow-sm overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-2.5">
          <div>
            <h3 className="text-base font-extrabold tracking-tight text-[#f4f6f2]">
              Historical 6-Month Trends
            </h3>
            <p className="text-xs text-[#8d9590] mt-0.5">
              Analyze trajectory shifts across expenses, income, net savings, and investments.
            </p>
          </div>

          {/* Metric Switcher Tabs */}
          <div className="w-full sm:w-auto max-w-full overflow-x-auto scrollbar-none flex items-center gap-1 bg-[#13171a] p-1 rounded-xl border border-[#242b30]">
            {(['expense', 'income', 'savings', 'investment'] as const).map(tabKey => {
              const isActive = historyTab === tabKey;
              const labels = {
                expense: 'Expenses',
                income: 'Income',
                savings: 'Savings',
                investment: 'Investments'
              };
              return (
                <button
                  key={tabKey}
                  onClick={() => setHistoryTab(tabKey)}
                  className={`flex-1 sm:flex-initial px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all cursor-pointer capitalize text-center whitespace-nowrap ${
                    isActive 
                      ? 'bg-[#222c23] text-[#b7ff45] border border-[#3e5239] shadow-xs' 
                      : 'text-[#8d9590] hover:text-white'
                  }`}
                >
                  {labels[tabKey]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bar Chart Container */}
        <div className="h-[190px] w-full pt-1">
          {historicalMonthlyData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={historicalMonthlyData} maxBarSize={44}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1f262b" />
                <XAxis 
                  dataKey="month" 
                  stroke="#717874" 
                  tick={{ fill: '#717874' }} 
                  fontSize={11} 
                  tickLine={false} 
                  axisLine={false}
                  tickFormatter={(val) => {
                    try { return format(new Date(val + '-01'), 'MMM yy'); } catch { return val; }
                  }}
                />
                <YAxis 
                  stroke="#717874" 
                  tick={{ fill: '#717874' }} 
                  fontSize={10} 
                  tickLine={false} 
                  axisLine={false} 
                  tickFormatter={(value) => formatCompactCurrency(value)} 
                  width={48} 
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#14181c', borderColor: '#273037', borderRadius: '12px', color: '#fff', fontSize: '12px' }} 
                  formatter={(val: unknown) => [formatCurrency(Number(val) || 0), historyTab.charAt(0).toUpperCase() + historyTab.slice(1)]}
                />
                <Bar 
                  dataKey={historyTab} 
                  name={historyTab.charAt(0).toUpperCase() + historyTab.slice(1)} 
                  fill={
                    historyTab === 'expense' ? '#f0444f' : 
                    historyTab === 'income' ? '#12b76a' : 
                    historyTab === 'savings' ? '#ffb43b' : 
                    '#70a7ff'
                  } 
                  radius={[6, 6, 0, 0]} 
                >
                  <LabelList 
                    dataKey={historyTab} 
                    position="top" 
                    fill="#f4f6f2" 
                    fontSize={9} 
                    formatter={(val: unknown) => Number(val) > 0 ? formatCompactCurrency(Number(val) || 0) : ''} 
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-[#8d9590]">No historical data available</div>
          )}
        </div>
      </div>

    </div>
  );
}
