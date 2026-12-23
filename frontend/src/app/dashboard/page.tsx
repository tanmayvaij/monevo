/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState, useMemo } from "react";
import useSWR, { mutate } from "swr";
import Link from "next/link";
import { format } from "date-fns";
import fetcher from "@/lib/fetcher";
import {
  TrendingUp,
  Bell,
  Plus,
  ArrowLeftRight,
  ArrowUpRight,
  ArrowDownRight,
  PieChart as PieChartIcon,
  Activity,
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
  LabelList,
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

interface TaskItem {
  id: number;
  is_completed: boolean;
}

interface UserProfile {
  name?: string;
  full_name?: string;
  currency?: string;
  [key: string]: unknown;
}

const PIE_COLORS = ["#60a5fa", "#109958", "#f59e0b", "#8b5cf6", "#06b6d4", "#ec4899", "#ef4444", "#14b8a6"];

function CustomChartTooltip({
  active,
  payload,
  label,
  mode = "liquid",
  currency = "INR",
  accounts,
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
    const formatCur = (val: number) =>
      new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
        style: "currency",
        currency,
      }).format(val);

    const formattedDate = (() => {
      try {
        return label ? format(new Date(label), "MMM d, yyyy") : "";
      } catch {
        return label || "";
      }
    })();

    if (mode === "liquid") {
      const totalLiquid = Number(data.balance ?? data.liquid_balance ?? 0);
      const accountsList: Array<[string, unknown]> =
        accounts && accounts.length > 0
          ? accounts.map((a) => [a.name, data[a.name] ?? 0])
          : Object.entries(data).filter(([k]) => {
              const lowerK = k.toLowerCase();
              return (
                k !== "date" &&
                k !== "id" &&
                lowerK !== "balance" &&
                lowerK !== "liquid_balance" &&
                lowerK !== "liquid" &&
                !lowerK.includes("net") &&
                !lowerK.includes("worth") &&
                !lowerK.includes("invest") &&
                !lowerK.includes("owed") &&
                !lowerK.includes("by_me") &&
                !lowerK.includes("to_me")
              );
            });

      return (
        <div className="bg-white border border-[#e4ebe7] rounded-xl p-3 text-[#111827] shadow-lg min-w-[200px]">
          <div className="mb-2 text-[11px] text-[#64748b] font-medium">{formattedDate}</div>
          <div className="flex items-center justify-between gap-4 text-xs">
            <span className="text-[#64748b] font-medium">Liquid Cash</span>
            <span className="font-semibold text-[#109958]">{formatCur(totalLiquid)}</span>
          </div>

          {accountsList.length > 0 && (
            <div className="mt-2 pt-2 border-t border-[#eef2ef] space-y-1">
              <span className="text-[10px] text-[#94a3b8] uppercase font-medium tracking-wider block">
                Savings Accounts
              </span>
              {accountsList.map(([name, val]) => (
                <div key={name} className="flex items-center justify-between gap-4 text-[11px]">
                  <span className="text-[#475569] truncate max-w-[130px]">{name}</span>
                  <span className="font-medium text-[#111827]">{formatCur(Number(val || 0))}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    const networth = Number(data.networth ?? 0);
    const liquid = Number(data.balance ?? 0);
    const invested = Number(data.invested ?? 0);
    const owedToMe = Number(data.owed_to_me ?? 0);
    const owedByMe = Number(data.owed_by_me ?? 0);

    return (
      <div className="bg-white border border-[#e4ebe7] rounded-xl p-3 text-[#111827] shadow-lg min-w-[210px]">
        <div className="mb-2 text-[11px] text-[#64748b] font-medium">{formattedDate}</div>
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#64748b]">Net Worth</span>
            <span className="font-semibold text-[#109958]">{formatCur(networth)}</span>
          </div>
          <div className="h-[1px] bg-[#eef2ef] my-1" />
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#64748b]">Liquid Cash</span>
            <span className="font-medium text-[#111827]">{formatCur(liquid)}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#64748b]">Invested</span>
            <span className="font-medium text-[#6d28d9]">{formatCur(invested)}</span>
          </div>
          {owedToMe > 0 && (
            <div className="flex items-center justify-between gap-4">
              <span className="text-[#64748b]">Owed to Me</span>
              <span className="font-medium text-[#d97706]">{formatCur(owedToMe)}</span>
            </div>
          )}
          {owedByMe > 0 && (
            <div className="flex items-center justify-between gap-4">
              <span className="text-[#64748b]">Debt</span>
              <span className="font-medium text-[#ef4444]">-{formatCur(owedByMe)}</span>
            </div>
          )}
        </div>
      </div>
    );
  }
  return null;
}

export default function DashboardPage() {
  const { data: summary, isLoading: loadingSummary } = useSWR<FinanceSummary>("/finance/summary", fetcher);
  const { data: transactions = [], isLoading: loadingTx } = useSWR<Transaction[]>("/transactions", fetcher);
  const { data: user, isLoading: loadingUser } = useSWR<UserProfile>("/users/me", fetcher);
  const { data: tasks = [] } = useSWR<TaskItem[]>("/tasks", fetcher);
  const { isLoading: loadingAccounts } = useSWR<Account[]>("/accounts", fetcher);

  const [trendTab, setTrendTab] = useState<"liquid" | "networth">("liquid");
  const [historyTab, setHistoryTab] = useState<"expense" | "income" | "savings" | "investment">("expense");
  const [selectedMonth, setSelectedMonth] = useState<string>(
    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`
  );

  const currencyCode = user?.currency || "INR";

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat(currencyCode === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency: currencyCode,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  const formatCompactCurrency = (amount: number) => {
    const abs = Math.abs(amount);
    const symbol = currencyCode === "INR" ? "₹" : currencyCode === "EUR" ? "€" : currencyCode === "GBP" ? "£" : "$";
    if (abs >= 10000000) return `${symbol}${(amount / 10000000).toFixed(1)}Cr`;
    if (abs >= 100000) return `${symbol}${(amount / 100000).toFixed(1)}L`;
    if (abs >= 1000) return `${symbol}${(amount / 1000).toFixed(1).replace(/\.0$/, "")}k`;
    return `${symbol}${Math.round(amount)}`;
  };

  const totalDebt = useMemo(() => {
    return (
      summary?.accounts?.reduce((sum: number, acc: Account) => {
        if ((acc.type === "loan" || acc.type === "credit" || acc.type === "borrower" || acc.type === "company") && acc.balance < 0) {
          return sum + Math.abs(acc.balance);
        }
        return sum;
      }, 0) || 0
    );
  }, [summary]);

  const availableMonths = useMemo<string[]>(() => {
    const current = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
    if (!summary?.monthly) return [current];
    const months = new Set<string>(summary.monthly.map((m) => m.month));
    months.add(current);
    return Array.from(months).sort().reverse();
  }, [summary]);

  const historicalMonthlyData = useMemo(() => {
    if (!summary?.monthly) return [];
    const recentMonths = availableMonths.slice(0, 6).reverse();
    return recentMonths.map((m) => {
      const existing = summary.monthly?.find((sm) => sm.month === m);
      return existing || { month: m, income: 0, expense: 0, investment: 0, savings: 0 };
    });
  }, [summary, availableMonths]);

  const { monthlyAvgExpense, activeExpenseMonthsCount } = useMemo(() => {
    const monthsWithExpense = (summary?.monthly ?? []).filter((m) => (m.expense || 0) > 0);
    if (monthsWithExpense.length === 0) {
      return { monthlyAvgExpense: 0, activeExpenseMonthsCount: 0 };
    }
    const totalExpense = monthsWithExpense.reduce((acc, m) => acc + (m.expense || 0), 0);
    return {
      monthlyAvgExpense: totalExpense / monthsWithExpense.length,
      activeExpenseMonthsCount: monthsWithExpense.length,
    };
  }, [summary]);

  // Compute Net Worth 30-day delta
  const netWorthDeltaPct = useMemo(() => {
    const hist = summary?.balance_history;
    if (!hist || hist.length < 2) return null;
    const latest = Number(hist[hist.length - 1]?.networth ?? summary?.net_worth ?? 0);
    const refIdx = Math.max(0, hist.length - 31);
    const prev = Number(hist[refIdx]?.networth ?? 0);
    if (prev <= 0) return null;
    return ((latest - prev) / prev) * 100;
  }, [summary]);

  // Compute Liquid Balance chart data
  const liquidBalanceChartData = useMemo(() => {
    if (!summary?.balance_history) return [];
    const savingsAccounts = (summary.accounts || []).filter((a) => ["savings", "cash"].includes(a.type));
    if (!transactions.length) {
      return summary.balance_history.map((day) => {
        const dp: Record<string, unknown> = { date: day.date, balance: day.balance };
        savingsAccounts.forEach((acc) => {
          dp[acc.name] = acc.balance;
        });
        return dp;
      });
    }

    const sortedTxs = [...transactions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const balances: Record<number, number> = {};

    let txIndex = 0;
    return summary.balance_history.map((day) => {
      const dayEnd = new Date(day.date + "T23:59:59.999Z").getTime();

      while (txIndex < sortedTxs.length && new Date(sortedTxs[txIndex].date).getTime() <= dayEnd) {
        const tx = sortedTxs[txIndex];
        if (
          [
            "income",
            "opening_balance",
            "investment_withdrawn",
            "loan_repaid",
            "initial_investment",
            "initial_loan_given",
            "reimbursement_received",
            "initial_receivable",
          ].includes(tx.type)
        ) {
          if (tx.account_id) balances[tx.account_id] = (balances[tx.account_id] || 0) + tx.amount;
        } else if (["expense", "investment", "loan_given", "reimbursable_expense", "transfer"].includes(tx.type)) {
          if (tx.account_id) balances[tx.account_id] = (balances[tx.account_id] || 0) - tx.amount;
        }

        if (["transfer", "investment", "loan_given", "reimbursable_expense", "initial_receivable", "initial_loan_given"].includes(tx.type)) {
          if (tx.to_account_id) balances[tx.to_account_id] = (balances[tx.to_account_id] || 0) + tx.amount;
        }
        if (["loan_repaid", "reimbursement_received", "investment_withdrawn"].includes(tx.type)) {
          if (tx.to_account_id) balances[tx.to_account_id] = (balances[tx.to_account_id] || 0) - tx.amount;
        }
        txIndex++;
      }

      const dataPoint: Record<string, unknown> = { date: day.date, balance: day.balance };
      savingsAccounts.forEach((acc) => {
        dataPoint[acc.name] = balances[acc.id] || 0;
      });
      return dataPoint;
    });
  }, [summary, transactions]);

  // Expenses, Income, Health Score & Deltas for selected month
  const {
    categoryExpenses,
    currentMonthData,
    currentMonthSavingsNum,
    incomeDeltaPct,
    expenseDeltaPct,
    healthScore,
    healthLabel,
  } = useMemo(() => {
    const categoryExpensesMap = new Map<string, number>();

    if (transactions && transactions.length > 0) {
      const [selYear, selMonth] = selectedMonth.split("-");
      const targetMonth = parseInt(selMonth) - 1;
      const targetYear = parseInt(selYear);

      transactions.forEach((tx) => {
        const txDate = new Date(tx.date);
        if (txDate.getMonth() === targetMonth && txDate.getFullYear() === targetYear) {
          if (tx.category !== "Initial Balance" && tx.category !== "Balance Adjustment" && tx.type === "expense") {
            categoryExpensesMap.set(tx.category, (categoryExpensesMap.get(tx.category) || 0) + tx.amount);
          }
        }
      });
    }

    const catExpenses = Array.from(categoryExpensesMap.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);

    const mData = summary?.monthly?.find((m) => m.month === selectedMonth) || {
      month: selectedMonth,
      income: 0,
      expense: 0,
      investment: 0,
      savings: 0,
    };

    const [selYear, selMonth] = selectedMonth.split("-");
    const prevDate = new Date(parseInt(selYear), parseInt(selMonth) - 2, 1);
    const prevMonthStr = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`;
    const prevData = summary?.monthly?.find((m) => m.month === prevMonthStr);

    const incDelta =
      prevData && prevData.income > 0 ? ((mData.income - prevData.income) / prevData.income) * 100 : null;
    const expDelta =
      prevData && prevData.expense > 0 ? ((mData.expense - prevData.expense) / prevData.expense) * 100 : null;

    const savings = mData.income - mData.expense;

    // Health score based on liquidity + investment buffer + monthly cashflow
    const liquidRatio = (summary?.liquid_balance || 0) / Math.max(1, mData.expense || 10000);
    const baseScore = Math.min(45, Math.round(liquidRatio * 14));
    const investBonus = (summary?.total_invested || 0) > 0 ? 25 : 0;
    const flowScore =
      mData.income > mData.expense
        ? 25
        : mData.expense > 0
          ? Math.max(5, Math.round(20 - ((mData.expense - mData.income) / Math.max(1, summary?.liquid_balance || 10000)) * 20))
          : 20;
    const score = Math.max(15, Math.min(98, baseScore + investBonus + flowScore));
    const label = score >= 65 ? "Healthy" : score >= 40 ? "Moderate" : "Needs Care";

    return {
      categoryExpenses: catExpenses,
      currentMonthData: mData,
      currentMonthSavingsNum: savings,
      incomeDeltaPct: incDelta,
      expenseDeltaPct: expDelta,
      healthScore: score,
      healthLabel: label,
    };
  }, [transactions, selectedMonth, summary]);

  const pendingTaskCount = useMemo(() => tasks.filter((t) => !t.is_completed).length, [tasks]);
  const loading = loadingSummary || loadingTx || loadingUser || loadingAccounts;

  if (loading) {
    return (
      <div className="w-full min-h-[500px] flex flex-col items-center justify-center gap-3 text-[#64748b]">
        <div className="w-8 h-8 rounded-full border-2 border-[#109958] border-t-transparent animate-spin" />
        <span className="text-xs font-medium">Loading financial intelligence...</span>
      </div>
    );
  }

  if (!summary) return null;

  const firstName = (user?.full_name || user?.name || "User").split(" ")[0];
  const gaugeRadius = 35;
  const gaugeCirc = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCirc - (healthScore / 100) * gaugeCirc;

  return (
    <div className="w-full space-y-5">
      {/* 1. GREETING HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="flex items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src="/icons_3d/sun.png" alt="Sun" className="w-10 h-10 sm:w-11 sm:h-11 object-contain shrink-0" />
            <div className="min-w-0">
              <h1 className="text-xl sm:text-[26px] font-semibold tracking-tight text-[#111827] leading-tight truncate">
                Good morning, <span className="text-[#109958]">{firstName}!</span>
              </h1>
              <p className="text-[11px] sm:text-[13px] text-[#64748b] mt-0.5 leading-snug">
                Track your wealth, manage your cash flow, and reach your goals.
              </p>
            </div>
          </div>

          {/* Mobile-only top-right Bell & Avatar */}
          <div className="flex lg:hidden items-center gap-2 shrink-0">
            <Link
              href="/dashboard/tasks"
              title="Pending Tasks"
              className="relative w-9 h-9 rounded-full bg-white border border-[#e4ebe7] flex items-center justify-center text-[#475569] shadow-[0_1px_4px_rgba(15,23,42,0.03)]"
            >
              <Bell className="w-4 h-4" />
              {pendingTaskCount > 0 && (
                <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-[#ef4444] ring-2 ring-white" />
              )}
            </Link>
            <Link
              href="/dashboard/settings"
              className="w-9 h-9 rounded-full bg-[#109958] text-white flex items-center justify-center font-semibold text-xs shadow-xs"
              title="Account Settings"
            >
              {firstName.charAt(0).toUpperCase()}
            </Link>
          </div>
        </div>

        {/* Action Controls (single clean row on mobile & desktop) */}
        <div className="grid grid-cols-[auto_auto_1fr] lg:flex items-center gap-2 sm:gap-2.5 w-full lg:w-auto">
          <div className="relative">
            <select
              className="h-9 sm:h-9.5 pl-3 pr-7 sm:pl-3.5 sm:pr-8 bg-white border border-[#e4ebe7] hover:border-[#cbd5e1] rounded-full text-[11px] sm:text-xs font-medium text-[#111827] outline-none cursor-pointer appearance-none shadow-[0_1px_4px_rgba(15,23,42,0.03)]"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            >
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {format(new Date(m + "-01"), "MMM yyyy")}
                </option>
              ))}
            </select>
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#64748b] text-[10px]">
              ▾
            </div>
          </div>

          <TransferDialog
            onTransfer={() => {
              mutate("/transactions");
              mutate("/finance/summary");
              mutate("/accounts");
            }}
          >
            <Button
              variant="outline"
              className="h-9 sm:h-9.5 px-3 sm:px-3.5 rounded-full border-[#e4ebe7] bg-white hover:bg-[#f1f5f3] text-[#334155] text-[11px] sm:text-xs font-medium gap-1.5 cursor-pointer shadow-[0_1px_4px_rgba(15,23,42,0.03)]"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Transfer</span>
            </Button>
          </TransferDialog>

          <AddTransactionDialog
            onAdd={() => {
              mutate("/transactions");
              mutate("/finance/summary");
              mutate("/accounts");
            }}
          >
            <Button className="w-full lg:w-auto h-9 sm:h-9.5 px-3.5 sm:px-4 rounded-full bg-[#109958] hover:bg-[#0d854b] text-white text-[11px] sm:text-xs font-medium gap-1.5 cursor-pointer shadow-xs border-0 justify-center">
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Add Transaction</span>
            </Button>
          </AddTransactionDialog>

          {/* Desktop-only Bell & Avatar */}
          <Link
            href="/dashboard/tasks"
            title="Pending Tasks"
            className="hidden lg:flex relative w-9.5 h-9.5 rounded-full bg-white border border-[#e4ebe7] hover:border-[#cbd5e1] items-center justify-center text-[#475569] shadow-[0_1px_4px_rgba(15,23,42,0.03)] transition-colors"
          >
            <Bell className="w-4 h-4" />
            {pendingTaskCount > 0 && (
              <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-[#ef4444] ring-2 ring-white" />
            )}
          </Link>

          <Link
            href="/dashboard/settings"
            className="hidden lg:flex w-9.5 h-9.5 rounded-full bg-[#109958] text-white items-center justify-center font-semibold text-sm shadow-xs"
            title="Account Settings"
          >
            {firstName.charAt(0).toUpperCase()}
          </Link>
        </div>
      </div>

      {/* 2. 5 PASTEL KPI CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 sm:gap-3.5">
        {/* Net Worth */}
        <Link
          href="/dashboard/accounts"
          className="col-span-2 md:col-span-1 relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#e7f7ee] via-[#dff4e9] to-[#d2efe0] p-3.5 sm:p-4 transition-all hover:shadow-md flex flex-col justify-between min-h-[108px] sm:min-h-[122px]"
        >
          <img src="/icons_3d/networth.png" alt="Net Worth" className="w-8 h-8 object-contain" />
          <div className="mt-2.5 relative z-10">
            <span className="text-xs font-medium text-[#334155]">Net Worth</span>
            <div className="text-xl lg:text-[22px] font-semibold text-[#111827] tracking-tight mt-0.5 truncate">
              {formatCurrency(summary.net_worth)}
            </div>
            {netWorthDeltaPct !== null && (
              <div className="text-[11px] font-medium text-[#0f8a52] mt-1">
                {netWorthDeltaPct >= 0 ? "↑ +" : "↓ "}
                {netWorthDeltaPct.toFixed(1)}% vs last month
              </div>
            )}
          </div>
          <svg
            className="pointer-events-none absolute bottom-0 right-0 w-24 h-11 text-[#109958]/18"
            viewBox="0 0 100 44"
            fill="none"
          >
            <path d="M0 38 Q22 36 38 22 T72 16 T100 4 L100 44 L0 44 Z" fill="currentColor" />
          </svg>
        </Link>

        {/* Liquid Balance */}
        <Link
          href="/dashboard/accounts"
          className="col-span-1 rounded-2xl bg-gradient-to-br from-[#edf4fe] to-[#e2edfd] p-3.5 sm:p-4 transition-all hover:shadow-md flex flex-col justify-between min-h-[104px] sm:min-h-[122px] min-w-0"
        >
          <img src="/icons_3d/liquid.png" alt="Liquid Balance" className="w-7 h-7 sm:w-8 sm:h-8 object-contain" />
          <div className="mt-2 min-w-0">
            <span className="text-[11px] sm:text-xs font-medium text-[#334155] block truncate">Liquid Balance</span>
            <div className="text-base sm:text-lg lg:text-[21px] font-semibold text-[#111827] tracking-tight mt-0.5 truncate">
              {formatCurrency(summary.liquid_balance)}
            </div>
          </div>
        </Link>

        {/* Invested */}
        <Link
          href="/dashboard/accounts"
          className="col-span-1 rounded-2xl bg-gradient-to-br from-[#f3edfe] to-[#eae1fd] p-3.5 sm:p-4 transition-all hover:shadow-md flex flex-col justify-between min-h-[104px] sm:min-h-[122px] min-w-0"
        >
          <img src="/icons_3d/invested.png" alt="Invested" className="w-7 h-7 sm:w-8 sm:h-8 object-contain" />
          <div className="mt-2 min-w-0">
            <span className="text-[11px] sm:text-xs font-medium text-[#334155] block truncate">Invested</span>
            <div className="text-base sm:text-lg lg:text-[21px] font-semibold text-[#111827] tracking-tight mt-0.5 truncate">
              {formatCurrency(summary.total_invested)}
            </div>
          </div>
        </Link>

        {/* Owed to You */}
        <Link
          href="/dashboard/accounts"
          className="col-span-1 rounded-2xl bg-gradient-to-br from-[#fef5e7] to-[#fdecd3] p-3.5 sm:p-4 transition-all hover:shadow-md flex flex-col justify-between min-h-[104px] sm:min-h-[122px] min-w-0"
        >
          <img src="/icons_3d/owed.png" alt="Owed to You" className="w-7 h-7 sm:w-8 sm:h-8 object-contain" />
          <div className="mt-2 min-w-0">
            <span className="text-[11px] sm:text-xs font-medium text-[#334155] block truncate">Owed to You</span>
            <div className="text-base sm:text-lg lg:text-[21px] font-semibold text-[#111827] tracking-tight mt-0.5 truncate">
              {formatCurrency(summary.total_owed_to_me)}
            </div>
          </div>
        </Link>

        {/* Total Debt */}
        <Link
          href="/dashboard/accounts"
          className="col-span-1 rounded-2xl bg-gradient-to-br from-[#fdeeee] to-[#fbdcdc] p-3.5 sm:p-4 transition-all hover:shadow-md flex flex-col justify-between min-h-[104px] sm:min-h-[122px] min-w-0"
        >
          <img src="/icons_3d/debt.png" alt="Total Debt" className="w-7 h-7 sm:w-8 sm:h-8 object-contain" />
          <div className="mt-2 min-w-0">
            <span className="text-[11px] sm:text-xs font-medium text-[#334155] block truncate">Total Debt</span>
            <div className="text-base sm:text-lg lg:text-[21px] font-semibold text-[#111827] tracking-tight mt-0.5 truncate">
              {formatCurrency(totalDebt)}
            </div>
          </div>
        </Link>
      </div>

      {/* 3. MIDDLE ROW: MONTHLY CASH FLOW HEALTH + EXPENSES BY CATEGORY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Monthly Cash Flow Health + Trajectory */}
        <div className="lg:col-span-7 bg-white border border-[#e7eeea] rounded-2xl p-4 sm:p-5 shadow-[0_2px_16px_rgba(15,23,42,0.03)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-[#e3f6eb] text-[#109958] flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4" />
                </div>
                <h2 className="text-sm sm:text-[15px] font-semibold text-[#111827] truncate">Monthly Cash Flow Health</h2>
              </div>

              <div className="flex items-center bg-[#f6f9f7] p-0.5 rounded-full border border-[#e4ebe7] shrink-0">
                <button
                  type="button"
                  onClick={() => setTrendTab("liquid")}
                  className={`px-2 sm:px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-medium transition-all cursor-pointer ${
                    trendTab === "liquid"
                      ? "bg-[#109958] text-white"
                      : "text-[#64748b] hover:text-[#111827]"
                  }`}
                >
                  Liquid Cash
                </button>
                <button
                  type="button"
                  onClick={() => setTrendTab("networth")}
                  className={`px-2 sm:px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-medium transition-all cursor-pointer ${
                    trendTab === "networth"
                      ? "bg-[#109958] text-white"
                      : "text-[#64748b] hover:text-[#111827]"
                  }`}
                >
                  Net Worth
                </button>
              </div>
            </div>

            {/* Health Ring + Income / Expenses / Net Saved */}
            <div className="flex flex-col sm:grid sm:grid-cols-4 items-center gap-4 pb-2">
              {/* Circular Gauge */}
              <div className="flex items-center justify-center sm:justify-start">
                <div className="relative w-[84px] h-[84px] sm:w-[88px] sm:h-[88px] shrink-0 flex items-center justify-center">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 88 88">
                    <circle
                      cx="44"
                      cy="44"
                      r={gaugeRadius}
                      stroke="#e6f4ec"
                      strokeWidth="8.5"
                      fill="none"
                    />
                    <circle
                      cx="44"
                      cy="44"
                      r={gaugeRadius}
                      stroke="#109958"
                      strokeWidth="8.5"
                      strokeLinecap="round"
                      fill="none"
                      strokeDasharray={gaugeCirc}
                      strokeDashoffset={gaugeOffset}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[17px] font-semibold text-[#111827] leading-none">{healthScore}%</span>
                    <span className="text-[10px] font-medium text-[#109958] mt-1">{healthLabel}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 sm:contents gap-2.5 w-full text-center sm:text-left">
                {/* Income */}
                <div className="min-w-0">
                  <span className="text-[11px] sm:text-xs text-[#64748b] block">Income</span>
                  <div className="text-sm sm:text-lg font-semibold text-[#111827] mt-0.5 truncate">
                    {formatCurrency(currentMonthData.income || 0)}
                  </div>
                  {incomeDeltaPct !== null && (
                    <span
                      className={`text-[10px] sm:text-[11px] font-medium inline-flex items-center gap-0.5 mt-0.5 ${
                        incomeDeltaPct >= 0 ? "text-[#109958]" : "text-[#ef4444]"
                      }`}
                    >
                      <ArrowUpRight className="w-3 h-3" />
                      {incomeDeltaPct >= 0 ? "+" : ""}
                      {incomeDeltaPct.toFixed(1)}%
                    </span>
                  )}
                </div>

                {/* Expenses */}
                <div className="min-w-0">
                  <span className="text-[11px] sm:text-xs text-[#64748b] block">Expenses</span>
                  <div className="text-sm sm:text-lg font-semibold text-[#111827] mt-0.5 truncate">
                    {formatCurrency(currentMonthData.expense || 0)}
                  </div>
                  {expenseDeltaPct !== null && (
                    <span
                      className={`text-[10px] sm:text-[11px] font-medium inline-flex items-center gap-0.5 mt-0.5 ${
                        expenseDeltaPct <= 0 ? "text-[#109958]" : "text-[#ef4444]"
                      }`}
                    >
                      <ArrowDownRight className="w-3 h-3" />
                      {expenseDeltaPct >= 0 ? "+" : ""}
                      {expenseDeltaPct.toFixed(1)}%
                    </span>
                  )}
                </div>

                {/* Net Saved */}
                <div className="min-w-0">
                  <span className="text-[11px] sm:text-xs text-[#64748b] block">Net Saved</span>
                  <div
                    className={`text-sm sm:text-lg font-semibold mt-0.5 truncate ${
                      currentMonthSavingsNum >= 0 ? "text-[#109958]" : "text-[#ef4444]"
                    }`}
                  >
                    {currentMonthSavingsNum >= 0 ? "+" : ""}
                    {formatCurrency(currentMonthSavingsNum || 0)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Seamless Trajectory AreaChart */}
          <div className="h-[168px] w-full pt-2">
            {trendTab === "liquid" ? (
              liquidBalanceChartData && liquidBalanceChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={liquidBalanceChartData} margin={{ top: 8, right: 6, left: 6, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorLiquidLight" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#109958" stopOpacity={0.26} />
                        <stop offset="100%" stopColor="#109958" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="date"
                      stroke="#94a3b8"
                      tick={{ fill: "#64748b" }}
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                      minTickGap={24}
                      tickFormatter={(val) => {
                        try {
                          return format(new Date(val), "MMM d");
                        } catch {
                          return "";
                        }
                      }}
                    />
                    <YAxis hide domain={["auto", "auto"]} />
                    <Tooltip
                      content={
                        <CustomChartTooltip
                          mode="liquid"
                          currency={currencyCode}
                          accounts={summary?.accounts?.filter((a) => ["savings", "cash"].includes(a.type))}
                        />
                      }
                      cursor={{ stroke: "#cbd5e1", strokeWidth: 1 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="balance"
                      name="Liquid Balance"
                      stroke="#109958"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#colorLiquidLight)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-[#64748b]">
                  No balance history recorded
                </div>
              )
            ) : summary.balance_history && summary.balance_history.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary.balance_history} margin={{ top: 8, right: 6, left: 6, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorNetWorthLight" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.24} />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="date"
                    stroke="#94a3b8"
                    tick={{ fill: "#64748b" }}
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={24}
                    tickFormatter={(val) => {
                      try {
                        return format(new Date(val), "MMM d");
                      } catch {
                        return "";
                      }
                    }}
                  />
                  <YAxis hide domain={["auto", "auto"]} />
                  <Tooltip
                    content={<CustomChartTooltip mode="networth" currency={currencyCode} />}
                    cursor={{ stroke: "#cbd5e1", strokeWidth: 1 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="networth"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorNetWorthLight)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-[#64748b]">
                No net worth history recorded
              </div>
            )}
          </div>
        </div>

        {/* Right: Expenses by Category */}
        <div className="lg:col-span-5 bg-white border border-[#e7eeea] rounded-2xl p-5 shadow-[0_2px_16px_rgba(15,23,42,0.03)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#e8f1fe] text-[#3b82f6] flex items-center justify-center">
                <PieChartIcon className="w-4 h-4" />
              </div>
              <h2 className="text-[15px] font-semibold text-[#111827]">Expenses by Category</h2>
            </div>
          </div>

          {categoryExpenses.length === 0 ? (
            <div className="h-[230px] flex flex-col items-center justify-center text-center p-4 text-[#64748b]">
              <div className="w-10 h-10 rounded-xl bg-[#f1f5f3] flex items-center justify-center mb-2 text-[#94a3b8]">
                <PieChartIcon className="w-5 h-5" />
              </div>
              <span className="text-xs font-medium text-[#111827]">No expenses in this month</span>
              <span className="text-[11px] mt-0.5">Switch to an earlier month to see category breakdown.</span>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 my-auto py-2">
              {/* Donut Chart */}
              <div className="relative w-[154px] h-[154px] shrink-0">
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[11px] text-[#64748b] font-medium">Total</span>
                  <span className="text-[15px] font-semibold text-[#111827] tracking-tight">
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
                      outerRadius={73}
                      paddingAngle={2}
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

              {/* Aligned Category Legend */}
              <div className="flex-1 w-full max-h-[215px] overflow-y-auto space-y-2 pr-1">
                {categoryExpenses.map((entry, index) => {
                  const percent =
                    currentMonthData.expense > 0
                      ? ((entry.amount / currentMonthData.expense) * 100).toFixed(0)
                      : 0;

                  return (
                    <div
                      key={index}
                      className="grid grid-cols-[10px_1fr_34px_auto] items-center gap-2 text-xs py-1 px-1.5 rounded-lg hover:bg-[#f6f9f7] transition-colors"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }}
                      />
                      <span className="text-[#334155] font-medium truncate" title={entry.name}>
                        {entry.name}
                      </span>
                      <span className="text-[#64748b] text-[11px] text-right">{percent}%</span>
                      <span className="font-medium text-[#111827] text-right">
                        {formatCurrency(entry.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4. BOTTOM ROW: HISTORICAL 6-MONTH TRENDS */}
      <div className="bg-white border border-[#e7eeea] rounded-2xl p-5 shadow-[0_2px_16px_rgba(15,23,42,0.03)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#e3f6eb] text-[#109958] flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
              <h2 className="text-[15px] font-semibold text-[#111827]">Historical 6-Month Trends</h2>
            </div>

            {activeExpenseMonthsCount > 0 && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#fff3f3] border border-[#ffdada] text-xs">
                <span className="text-[#64748b]">Monthly Avg Expense:</span>
                <span className="font-semibold text-[#b91c1c] tabular-nums">
                  {formatCurrency(monthlyAvgExpense)}
                </span>
                <span className="text-[#94a3b8]">({activeExpenseMonthsCount} mo)</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(["expense", "income", "savings", "investment"] as const).map((tabKey) => {
              const isActive = historyTab === tabKey;
              const labels = {
                expense: "Expenses",
                income: "Income",
                savings: "Savings",
                investment: "Investments",
              };
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setHistoryTab(tabKey)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap border ${
                    isActive
                      ? "bg-[#109958] text-white border-[#109958]"
                      : "bg-[#f8faf9] text-[#475569] border-[#e4ebe7] hover:text-[#111827]"
                  }`}
                >
                  {labels[tabKey]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="h-[210px] w-full pt-2">
          {historicalMonthlyData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={historicalMonthlyData}
                maxBarSize={84}
                margin={{ top: 24, right: 8, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="mintBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#86efac" />
                    <stop offset="100%" stopColor="#6ee7b7" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2ef" />
                <XAxis
                  dataKey="month"
                  stroke="#94a3b8"
                  tick={{ fill: "#64748b" }}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => {
                    try {
                      return format(new Date(val + "-01"), "MMM");
                    } catch {
                      return val;
                    }
                  }}
                />
                <YAxis
                  stroke="#94a3b8"
                  tick={{ fill: "#64748b" }}
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) => formatCompactCurrency(value)}
                  width={48}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    borderColor: "#e4ebe7",
                    borderRadius: "12px",
                    color: "#111827",
                    fontSize: "12px",
                    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.08)",
                  }}
                  cursor={{ fill: "rgba(16, 153, 88, 0.05)" }}
                  formatter={(val: unknown) => [
                    formatCurrency(Number(val) || 0),
                    historyTab.charAt(0).toUpperCase() + historyTab.slice(1),
                  ]}
                />
                <Bar
                  dataKey={historyTab}
                  name={historyTab.charAt(0).toUpperCase() + historyTab.slice(1)}
                  fill="url(#mintBarGrad)"
                  radius={[8, 8, 2, 2]}
                >
                  <LabelList
                    dataKey={historyTab}
                    position="top"
                    offset={8}
                    fill="#1e293b"
                    fontSize={11}
                    fontWeight={600}
                    formatter={(val: unknown) => (Number(val) > 0 ? formatCompactCurrency(Number(val) || 0) : "")}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-[#64748b]">
              No historical data available
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
