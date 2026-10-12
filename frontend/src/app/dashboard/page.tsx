"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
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
import { getAccountLogo } from "@/lib/utils";
import useSWR, { mutate } from "swr";
import fetcher from "@/lib/fetcher";
import { BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, LabelList } from "recharts";

export default function DashboardPage() {
  const { data: summary, isLoading: loadingSummary } = useSWR('/finance/summary', fetcher);
  const { data: transactions = [], isLoading: loadingTx } = useSWR('/transactions', fetcher);
  const { data: user, isLoading: loadingUser } = useSWR('/users/me', fetcher);
  const { data: accounts = [], isLoading: loadingAccounts } = useSWR('/accounts', fetcher);
  const { data: recurring = [], isLoading: loadingRecurring } = useSWR('/recurring', fetcher);
  
  const totalDebt = useMemo(() => {
    return summary?.accounts?.reduce((sum: number, acc: any) => {
      if ((acc.type === 'loan' || acc.type === 'borrower' || acc.type === 'company') && acc.balance < 0) {
        return sum + Math.abs(acc.balance);
      }
      return sum;
    }, 0) || 0;
  }, [summary]);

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
    if (accounts.length > 0 && !selectedAccount) {
      const icici = accounts.find((a: any) => a.name.toLowerCase().includes('icici'));
      if (icici) {
        setSelectedAccount(icici.id.toString());
      } else {
        setSelectedAccount(accounts[0].id.toString());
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
        } else if (['reimbursable_expense', 'loan_given', 'initial_loan_given', 'initial_receivable'].includes(tx.type)) {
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
    
    return displayList.filter(tx => {
      const isMonthMatch = tx.date.startsWith(selectedMonth);
      if (!isMonthMatch) return false;
      if (!selectedAccount) return false;
      return tx.account_id === parseInt(selectedAccount) || tx.to_account_id === parseInt(selectedAccount);
    });
  }, [transactions, selectedMonth, selectedAccount]);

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

  const liquidBalanceChartData = useMemo(() => {
    if (!summary?.balance_history || !summary?.accounts || !transactions) return [];
    
    const savingsAccounts = summary.accounts.filter((a: any) => ['savings', 'cash'].includes(a.type));
    
    const sortedTxs = [...transactions].sort((a: any, b: any) => {
      const dateDiff = new Date(a.date).getTime() - new Date(b.date).getTime();
      if (dateDiff !== 0) return dateDiff;
      return a.id - b.id;
    });
    
    const balances: Record<number, number> = {};
    let txIndex = 0;
    
    return summary.balance_history.map((day: any) => {
      const dayEnd = new Date(day.date);
      dayEnd.setHours(23, 59, 59, 999);
      
      while (txIndex < sortedTxs.length) {
        const tx = sortedTxs[txIndex];
        const txDate = new Date(tx.date);
        if (txDate > dayEnd) break;
        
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
      
      const dataPoint: any = { date: day.date, balance: day.balance };
      savingsAccounts.forEach((acc: any) => {
        dataPoint[acc.name] = balances[acc.id] || 0;
      });
      
      return dataPoint;
    });
  }, [summary, transactions]);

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

  const mostFreqCategory = Array.from(categoryTxCountMap.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1]; // Sort by frequency
    return (categoryExpensesMap.get(b[0]) || 0) - (categoryExpensesMap.get(a[0]) || 0); // Tie-breaker: sort by amount
  })[0]?.[0] || 'None';
  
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


  const CustomTooltip = ({ active, payload, label, showBreakdown = true }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div style={{ backgroundColor: '#1c2126', border: '1px solid #2a3035', borderRadius: '8px', padding: '12px', color: '#fff', boxShadow: '0 4px 16px rgba(0,0,0,0.3)', minWidth: '180px' }}>
          <div style={{ margin: '0 0 10px 0', fontSize: '11px', color: '#8d9590', fontWeight: 600 }}>
            {(() => { try { return format(new Date(label), 'MMM d, yyyy'); } catch(e) { return label; } })()}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '6px 16px', fontSize: '11px' }}>
            {Object.entries(data)
              .filter(([k]) => k !== 'date' && k !== 'id')
              .filter(([k]) => {
                const lowerK = k.toLowerCase();
                const isNetWorth = lowerK.includes('net') && lowerK.includes('worth');
                const isTotalBalance = lowerK === 'balance' || lowerK === 'liquid_balance' || lowerK === 'liquid';
                const isInvested = lowerK.includes('invest');
                const isOwedToMe = lowerK.includes('to_me') || lowerK.includes('tome') || lowerK === 'owed';
                const isYouOwe = lowerK.includes('i_owe') || lowerK.includes('you_owe') || lowerK.includes('by_me');
                
                const isAggregate = isNetWorth || isTotalBalance || isInvested || isOwedToMe || isYouOwe;
                
                if (!showBreakdown) {
                  // Liquid Balance Trend: hide non-liquid aggregates. Shows Total Balance AND individual savings accounts.
                  return !isNetWorth && !isInvested && !isOwedToMe && !isYouOwe;
                } else {
                  // Net Worth Trend: only show high-level aggregates to keep it clean.
                  return isAggregate;
                }
              })
              .map(([k, v]) => {
                const lowerK = k.toLowerCase();
                const isNetWorth = lowerK.includes('net') && lowerK.includes('worth');
                const isTotalBalance = lowerK === 'balance' || lowerK === 'liquid_balance' || lowerK === 'liquid';
                const isInvested = lowerK.includes('invest');
                const isOwedToMe = lowerK.includes('to_me') || lowerK.includes('tome') || lowerK === 'owed';
                const isYouOwe = lowerK.includes('i_owe') || lowerK.includes('you_owe') || lowerK.includes('by_me');
                
                let label = k;
                let color = '#a0a7b5';
                
                if (isNetWorth) { label = 'Net Worth'; color = '#3985f5'; }
                else if (isTotalBalance) { label = 'Total Balance'; color = '#fff'; }
                else if (isInvested) { label = 'Invested'; color = '#70a7ff'; }
                else if (isOwedToMe) { label = 'Owed to you'; color = '#d99516'; }
                else if (isYouOwe) { label = 'Debt'; color = '#f0444f'; }
                else {
                  label = k.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                }

                return (
                  <React.Fragment key={k}>
                    <span style={{ color: '#8d9590' }}>{label}</span>
                    <span style={{ fontWeight: 600, color: color }}>{formatCurrency(Number(v) || 0)}</span>
                  </React.Fragment>
                );
            })}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <>
      <div className="top">
        <div>
          <div className="greeting"><span className="sun">☀️</span>Good morning{user?.name ? `, ${user.name}` : ''}</div>
          <h1>Here's your financial overview</h1>
          <div className="date">{selectedMonth ? format(new Date(selectedMonth + '-01'), 'MMM yyyy') : "Select Month"}</div>
        </div>
        <div className="actions">
          <select 
            className="select" 
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            style={{ cursor: 'pointer', outline: 'none', appearance: 'none', paddingRight: '14px' }}
          >
            {availableMonths.map(m => (
              <option key={m} value={m}>{format(new Date(m + '-01'), 'MMM yyyy')}</option>
            ))}
          </select>
          <TransferDialog onTransfer={() => {
                mutate('/transactions');
                mutate('/finance/summary');
                mutate('/accounts');
              }}>
            <Button variant="outline" className="gap-2 h-9" style={{ fontSize: '10px' }}>⇄ Transfer</Button>
          </TransferDialog>
          <AddTransactionDialog onAdd={() => {
                mutate('/transactions');
                mutate('/finance/summary');
                mutate('/accounts');
              }}>
            <Button className="primary text-[#10130f] border-0 hover:brightness-110 gap-2 h-9 text-[10px]">⊕ Add Transaction</Button>
          </AddTransactionDialog>
        </div>
      </div>

      <section className="summary">
        <div className="card stat"><div className="stathead"><div className="staticon" style={{background:'#e8f1ff', color:'#3985f5'}}>⌁</div>Net Worth <span style={{marginLeft:'auto'}}>›</span></div><div className="statvalue">{formatCurrency(summary.net_worth)}</div><div className="delta"></div></div>
        <div className="card stat"><div className="stathead"><div className="staticon">▣</div>Total Balance <span style={{marginLeft:'auto'}}>›</span></div><div className="statvalue">{formatCurrency(summary.liquid_balance)}</div><div className="delta"></div></div>
        <div className="card stat"><div className="stathead"><div className="staticon" style={{background:'#e7f0ff', color:'#3985f5'}}>▥</div>Total Invested <span style={{marginLeft:'auto'}}>›</span></div><div className="statvalue">{formatCurrency(summary.total_invested)}</div><div className="delta"></div></div>
        <div className="card stat"><div className="stathead"><div className="staticon" style={{background:'#fff1d9', color:'#d99516'}}>♣</div>Owed to you <span style={{marginLeft:'auto'}}>›</span></div><div className="statvalue">{formatCurrency(summary.total_owed_to_me)}</div><div className="delta"></div></div>
        <div className="card stat"><div className="stathead"><div className="staticon" style={{background:'#ffe9eb', color:'#f0444f'}}>▤</div>Debt <span style={{marginLeft:'auto'}}>›</span></div><div className="statvalue">{formatCurrency(totalDebt)}</div><div className="delta"></div></div>
      </section>

      <section className="card accounts">
        <div className="sectionhead">
          <div className="sectitle"><span className="sectionicon">▥</span>All Accounts <span className="pill">Total Balance: {formatCurrency(summary.liquid_balance)}</span></div>
          <div className="filters">
            <button className="filter active">All ({summary.accounts?.length || 0})</button>
            <AccountDialog mode="add" onSuccess={() => {
              mutate('/accounts');
              mutate('/finance/summary');
              mutate('/recurring');
            }} accounts={summary?.accounts || []}>
              <span className="manage cursor-pointer inline-block">＋ Manage Accounts ›</span>
            </AccountDialog>
          </div>
        </div>
        <div className="accountcols" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          <div style={{ gridColumn: 'span 1' }}>
            <div className="subhead"><span className="subicon">▥</span>Bank Accounts</div>
            <div className="accountlist">
              {summary.accounts?.filter((a: any) => ['savings', 'cash'].includes(a.type)).map((acc: any) => (
                <AccountDialog key={acc.id} mode="edit" account={acc} accounts={summary?.accounts || []} recurring={recurring} onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }}>
                  <div className="account" style={{cursor: 'pointer'}}>
                    <div className={`accountlogo ${getAccountLogo(acc.name) ? 'has-logo' : ''}`} style={getAccountLogo(acc.name) ? undefined : {background:'#fff0ee', color:'#d31e25'}}>
                      {getAccountLogo(acc.name) ? <img src={getAccountLogo(acc.name)!} alt="" style={{width:'100%',height:'100%',objectFit:'contain'}} /> : '●'}
                    </div>
                    <div><div className="accountname">{acc.name}</div><div className="accounttype">{acc.type} Account</div></div>
                    <div className="accountamount">{formatCurrency(acc.balance)} ›</div>
                  </div>
                </AccountDialog>
              ))}
            </div>
          </div>
          <div style={{ gridColumn: 'span 1' }}>
            <div className="subhead"><span style={{color:'#e99b13'}}>▤</span>Credit Cards & Pay Later</div>
            <div className="accountlist">
              {summary.accounts?.filter((a: any) => a.type === 'loan').map((acc: any) => (
                <AccountDialog key={acc.id} mode="edit" account={acc} accounts={summary?.accounts || []} recurring={recurring} onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }}>
                  <div className="account" style={{cursor: 'pointer'}}>
                    <div className={`accountlogo ${getAccountLogo(acc.name) ? 'has-logo' : ''}`}>
                      {getAccountLogo(acc.name) ? <img src={getAccountLogo(acc.name)!} alt="" style={{width:'100%',height:'100%',objectFit:'contain'}} /> : '●'}
                    </div>
                    <div><div className="accountname">{acc.name}</div><div className="accounttype">Outstanding</div></div>
                    <div className="accountamount text-orange-500">{formatCurrency(Math.abs(acc.balance))} {acc.credit_limit && <div className="accountlimit">{formatCurrency(acc.credit_limit)} limit</div>}</div>
                    <span>›</span>
                  </div>
                </AccountDialog>
              ))}
            </div>
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <div className="subhead"><span style={{color:'#4187f4'}}>⌁</span>Investments</div>
            <div className="accountcols" style={{gridTemplateColumns:'1fr 1fr', gap:'7px', marginTop:0}}>
              {summary.accounts?.filter((a: any) => a.type === 'investment').map((acc: any) => (
                <AccountDialog key={acc.id} mode="edit" account={acc} accounts={summary?.accounts || []} recurring={recurring} onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }}>
                  <div className="account" style={{cursor: 'pointer'}}>
                    <div className={`accountlogo ${getAccountLogo(acc.name) ? 'has-logo' : ''}`} style={getAccountLogo(acc.name) ? undefined : {background:'#e9efff', color:'#3c76e8'}}>
                      {getAccountLogo(acc.name) ? <img src={getAccountLogo(acc.name)!} alt="" style={{width:'100%',height:'100%',objectFit:'contain'}} /> : '●'}
                    </div>
                    <div><div className="accountname">{acc.name}</div><div className="accounttype">{acc.asset_subclass || 'Investment'}</div></div>
                    <div className="accountamount">{formatCurrency(acc.balance)} ›</div>
                  </div>
                </AccountDialog>
              ))}
            </div>
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <div className="subhead"><span style={{color:'#f44174'}}>⚇</span>Friends</div>
            <div className="accountcols" style={{gridTemplateColumns:'1fr 1fr', gap:'7px', marginTop:0}}>
              {summary.accounts?.filter((a: any) => a.type === 'borrower').map((acc: any) => (
                <AccountDialog key={acc.id} mode="edit" account={acc} accounts={summary?.accounts || []} recurring={recurring} onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }}>
                  <div className="account" style={{cursor: 'pointer'}}>
                    <div className="accountlogo" style={{background:'#fce8ef', color:'#f44174'}}>●</div>
                    <div><div className="accountname">{acc.name}</div><div className="accounttype">Borrower</div></div>
                    <div className={`accountamount ${acc.balance < 0 ? 'text-red-500' : 'text-green-500'}`}>{formatCurrency(Math.abs(acc.balance))} {acc.balance < 0 ? 'Owed' : ''} ›</div>
                  </div>
                </AccountDialog>
              ))}
            </div>
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <div className="subhead"><span style={{color:'#8b5cf6'}}>🏢</span>Companies</div>
            <div className="accountcols" style={{gridTemplateColumns:'1fr 1fr', gap:'7px', marginTop:0}}>
              {summary.accounts?.filter((a: any) => a.type === 'company').map((acc: any) => {
                const totalReceived = transactions.reduce((sum: number, tx: any) => {
                  if (tx.to_account_id === acc.id && tx.type === 'income') {
                    return sum + tx.amount;
                  }
                  return sum;
                }, 0);
                
                return (
                  <AccountDialog key={acc.id} mode="edit" account={acc} accounts={summary?.accounts || []} recurring={recurring} onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }}>
                    <div className="account" style={{cursor: 'pointer'}}>
                      <div className="accountlogo" style={{background:'#f3e8ff', color:'#8b5cf6'}}>●</div>
                      <div>
                        <div className="accountname">{acc.name}</div>
                        <div className="accounttype">{acc.salary_amount ? `Salary: ${formatCurrency(acc.salary_amount)}/mo` : 'Company'}</div>
                      </div>
                      <div className={`accountamount ${totalReceived > 0 ? 'text-green-500 font-bold' : 'text-muted-foreground'}`}>
                        {totalReceived > 0 ? `+${formatCurrency(totalReceived)}` : '₹0.00'} ›
                      </div>
                    </div>
                  </AccountDialog>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="charts">
        <div className="card panel" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="panelhead" style={{ alignItems: 'center' }}>
            <div className="paneltitle"><span className="miniicon">⌁</span>Liquid Balance Trend</div>
            <div className="big" style={{ margin: 0 }}>{formatCurrency(summary.liquid_balance)}</div>
          </div>
          <div style={{ flex: 1, width: '100%', padding: '10px 0 0 0', minHeight: 0 }}>
            {liquidBalanceChartData && liquidBalanceChartData.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={liquidBalanceChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7040f5" stopOpacity={0.2}/><stop offset="1" stopColor="#7040f5" stopOpacity={0.02}/></linearGradient>
                  </defs>
                  <XAxis dataKey="date" stroke="#8d9590" tick={{ fill: '#8d9590' }} fontSize={10} tickLine={false} axisLine={false} tickFormatter={(val) => { try { return format(new Date(val), 'MMM d'); } catch(e) { return ''; } }} />
                  <YAxis stroke="#8d9590" tick={{ fill: '#8d9590' }} fontSize={10} tickLine={false} axisLine={false} tickFormatter={(value) => formatCurrency(value)} width={60} />
                  <Tooltip content={<CustomTooltip showBreakdown={false} />} cursor={{ stroke: '#2a3035', strokeWidth: 1 }} />
                  <Area type="monotone" dataKey="balance" stroke="#7040f5" strokeWidth={3} fillOpacity={1} fill="url(#colorB)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card panel" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="panelhead" style={{ alignItems: 'center' }}>
            <div className="paneltitle"><span className="miniicon" style={{background:'#3985f52a', color:'#70a7ff'}}>↗</span>Net Worth Trend</div>
            <div className="big" style={{ margin: 0 }}>{formatCurrency(summary.net_worth)}</div>
          </div>
          <div style={{ flex: 1, width: '100%', padding: '10px 0 0 0', minHeight: 0 }}>
            {summary.balance_history && summary.balance_history.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary.balance_history} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorNW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3985f5" stopOpacity={0.19}/><stop offset="1" stopColor="#3985f5" stopOpacity={0.02}/></linearGradient>
                  </defs>
                  <XAxis dataKey="date" stroke="#8d9590" tick={{ fill: '#8d9590' }} fontSize={10} tickLine={false} axisLine={false} tickFormatter={(val) => { try { return format(new Date(val), 'MMM d'); } catch(e) { return ''; } }} />
                  <YAxis stroke="#8d9590" tick={{ fill: '#8d9590' }} fontSize={10} tickLine={false} axisLine={false} tickFormatter={(value) => formatCurrency(value)} width={60} />
                  <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#2a3035', strokeWidth: 1 }} />
                  <Area type="monotone" dataKey="networth" stroke="#3985f5" strokeWidth={3} fillOpacity={1} fill="url(#colorNW)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card panel expensepanel"><div className="panelhead"><div className="paneltitle"><span className="miniicon" style={{background:'#f0444f2a', color:'#ff5a5f'}}>✣</span>Expenses by Category</div></div>
          <div style={{ display: 'flex', height: '210px', width: '100%', alignItems: 'center' }}>
            <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
              <div style={{ position: 'relative', width: '160px', height: '160px', flexShrink: 0 }}>
                <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 10, pointerEvents: 'none' }}>
                  <b style={{fontSize:'16px', color:'#fff'}}>{formatCurrency(currentMonthData.expense || 0)}</b>
                  <small style={{fontSize:'10px', color:'#8d9590', marginTop: '2px'}}>Total</small>
                </div>
                {categoryExpenses.length > 0 && (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                      <Pie data={categoryExpenses} cx="50%" cy="50%" innerRadius={55} outerRadius={75} paddingAngle={2} dataKey="amount" stroke="none">
                        {categoryExpenses.map((entry, index) => <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: '#1c2126', borderColor: '#2a3035', borderRadius: '8px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
            
            <div style={{ flex: 1, display: 'flex', justifyContent: 'center', paddingLeft: '10px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: categoryExpenses.length > 2 ? '1fr 1fr' : '1fr', gap: '16px', overflowY: 'auto', maxHeight: '160px', width: '100%', maxWidth: '250px' }}>
                {categoryExpenses.map((entry, index) => (
                  <div key={index} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '10px', height: '10px', borderRadius: '3px', backgroundColor: PIE_COLORS[index % PIE_COLORS.length], flexShrink: 0 }}></div>
                    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                      <span style={{ fontSize: '12px', color: '#f4f6f2', lineHeight: '1.2' }} className="truncate">{entry.name}</span>
                      <span style={{ fontSize: '11px', color: '#8d9590', marginTop: '2px' }}>{formatCurrency(entry.amount)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <section className="card insights" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="insights-title" style={{ fontSize: '15px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: 'auto' }}><span className="insights-icon">↗</span>Insights <span style={{fontWeight:500, color:'#7b8294', fontSize: '12px'}}>({format(new Date(selectedMonth + '-01'), 'MMMM yyyy')})</span></div>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', flex: 1, paddingBottom: '10px' }}>
            <div className="insight-grid top-row">
            <div className="metric"><div className="metric-label">Income</div><div className="metric-value green">{formatCurrency(currentMonthData.income || 0)}</div></div>
            <div className="metric"><div className="metric-label">Expenses</div><div className="metric-value red">{formatCurrency(currentMonthData.expense || 0)}</div></div>
            <div className="metric"><div className="metric-label">Net Savings</div><div className="metric-value green">{formatCurrency(currentMonthSavingsNum || 0)}</div></div>
            <div className="metric"><div className="metric-label">Savings Rate</div><div className="metric-value green">{savingsRateNum}%</div></div>
          </div>
          <div className="insight-divider"></div>
          <div className="insight-grid bottom-row">
            <div className="metric"><div className="metric-label">Avg Daily Spending</div><div className="metric-value">{formatCurrency(avgDailySpending || 0)}</div><div className="metric-sub">Over {daysInSelectedMonth} days</div></div>
            <div className="metric"><div className="metric-label">Avg Transaction Size</div><div className="metric-value">{formatCurrency(avgTxSize || 0)}</div><div className="metric-sub">Across {expenseTxCount} txs</div></div>
            <div className="metric"><div className="metric-label">Largest Expense</div><div className="metric-value red">{formatCurrency(largestExpense.amount || 0)}</div><div className="metric-sub truncate">{largestExpense.description || 'N/A'}</div></div>
            <div className="metric"><div className="metric-label">Most Frequent</div><div className="metric-value text-value">{mostFreqCategory}</div><div className="metric-sub">{categoryTxCountMap.get(mostFreqCategory) || 0} txs</div></div>
          </div>
          </div>
        </section>
      </section>

      <section className="card historical-trends">
        <div className="historical-title">Historical Trends</div>
        <div className="historical-subtitle">Compare your performance over the last 6 months</div>
        <div className="historical-tabs">
          <button className={`historical-tab ${activeTab === 'expense' ? 'active' : ''}`} onClick={() => setActiveTab('expense')}>Expenses</button>
          <button className={`historical-tab ${activeTab === 'income' ? 'active' : ''}`} onClick={() => setActiveTab('income')}>Income</button>
          <button className={`historical-tab ${activeTab === 'savings' ? 'active' : ''}`} onClick={() => setActiveTab('savings')}>Savings</button>
          <button className={`historical-tab ${activeTab === 'investment' ? 'active' : ''}`} onClick={() => setActiveTab('investment')}>Investments</button>
        </div>
        <div style={{ height: '200px', width: '100%', marginTop: '20px' }}>
          {historicalMonthlyData.length > 0 && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={historicalMonthlyData} maxBarSize={40}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2a3035" />
                <XAxis dataKey="month" stroke="#8d9590" tick={{ fill: '#8d9590' }} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#8d9590" tick={{ fill: '#8d9590' }} fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => formatCurrency(value)} />
                <Tooltip contentStyle={{ backgroundColor: '#1c2126', borderColor: '#2a3035', borderRadius: '8px' }} />
                <Bar 
                  dataKey={activeTab} 
                  name={activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} 
                  fill={
                    activeTab === 'expense' ? '#f0444f' : 
                    activeTab === 'income' ? '#5ed12f' : 
                    activeTab === 'savings' ? '#ffb43b' : 
                    '#70a7ff'
                  } 
                  radius={[4, 4, 0, 0]} 
                >
                  <LabelList dataKey={activeTab} position="top" fill="#f4f6f2" fontSize={11} formatter={(value: any) => formatCurrency(Number(value) || 0)} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <section className="card transactions">
        <div className="txhead">
          <div className="paneltitle">
            <span className="miniicon" style={{background:'#e9f7ff', color:'#1683bb'}}>▣</span>Recent Transactions
          </div>
          <select 
            className="select" 
            style={{ marginLeft: 'auto', border: 'none', background: '#1c2126', padding: '4px 8px', borderRadius: '8px', color: '#8a91a3', fontSize: '10px', outline: 'none', cursor: 'pointer' }}
            value={selectedAccount} 
            onChange={e => setSelectedAccount(e.target.value)}
          >
            {summary?.accounts?.map((acc: any) => (
              <option key={acc.id} value={acc.id.toString()}>{acc.name}</option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto mt-3 pb-2">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Category</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Running Balance</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
            {displayTransactions.map((tx: any) => {
              const isDest = tx.to_account_id === parseInt(selectedAccount);
              const destAccount = accounts.find((a: any) => a.id === parseInt(selectedAccount));
              const isCompanyOrBorrower = isDest && destAccount && ['company', 'borrower'].includes(destAccount.type);
              
              const rBalance = isCompanyOrBorrower ? tx.running_company_cumulative : (isDest ? tx.running_balance_dest : tx.running_balance);
              
              let isNegative = false;
              if (isCompanyOrBorrower) {
                isNegative = ['reimbursable_expense', 'loan_given', 'initial_loan_given', 'initial_receivable'].includes(tx.type);
              } else if (isDest) {
                isNegative = ['loan_repaid', 'reimbursement_received'].includes(tx.type);
              } else {
                isNegative = ['expense', 'investment', 'loan_given', 'reimbursable_expense', 'transfer'].includes(tx.type);
              }
              
              let icon = '📝';
              let bg = 'bg-[#1c2126] text-[#8d9590]';
              const cat = (tx.category || '').toLowerCase();
              if (cat.includes('food') || cat.includes('dining') || cat.includes('restaurant')) {
                icon = '🍲'; bg = 'bg-[#ff5a5f]/10 text-[#ff5a5f]';
              } else if (cat.includes('grocer')) {
                icon = '🛒'; bg = 'bg-[#70a7ff]/10 text-[#70a7ff]';
              } else if (cat.includes('transport') || cat.includes('fuel')) {
                icon = '🚗'; bg = 'bg-[#ffb43b]/10 text-[#ffb43b]';
              } else if (cat.includes('family') || cat.includes('transfer')) {
                icon = '🔁'; bg = 'bg-[#a989ff]/10 text-[#a989ff]';
              } else if (cat.includes('health')) {
                icon = '🏥'; bg = 'bg-[#ff5a5f]/10 text-[#ff5a5f]';
              } else if (tx.type === 'income') {
                icon = '💰'; bg = 'bg-[#5ed12f]/10 text-[#5ed12f]';
              } else if (cat.includes('work') || cat.includes('salary')) {
                icon = '💼'; bg = 'bg-[#5ed12f]/10 text-[#5ed12f]';
              }
  
              return (
                <tr key={tx.id}>
                  <td className="text-[#8d9590] whitespace-nowrap">{format(new Date(tx.date), 'MMM d, h:mm a')}</td>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[15px] ${bg}`}>
                        {icon}
                      </div>
                      <div className="flex flex-col">
                        <span className="font-medium text-[#f4f6f2] min-w-[120px]">{tx.description}</span>
                        {['transfer', 'investment', 'loan_given', 'reimbursable_expense', 'income', 'initial_loan_given', 'initial_receivable'].includes(tx.type) && tx.to_account_id && (() => {
                          const toAcc = summary?.accounts?.find((a: any) => a.id === tx.to_account_id);
                          if (toAcc) return <span className="text-[11px] text-[#8d9590]">↳ to {toAcc.name}</span>;
                          return null;
                        })()}
                        {['loan_repaid', 'investment_withdrawn', 'reimbursement_received'].includes(tx.type) && tx.to_account_id && (() => {
                          const fromAcc = summary?.accounts?.find((a: any) => a.id === tx.to_account_id);
                          if (fromAcc) return <span className="text-[11px] text-[#8d9590]">↳ from {fromAcc.name}</span>;
                          return null;
                        })()}
                      </div>
                    </div>
                  </td>
                  <td className="text-[#8d9590] whitespace-nowrap">{tx.category}</td>
                  <td className="text-[#8d9590] capitalize whitespace-nowrap">
                    {tx.category === 'Balance Adjustment' ? 'Adjustment' : (tx.category || '').includes('Split') ? 'Split' : tx.type.replace('_', ' ')}
                  </td>
                  <td className={`font-bold whitespace-nowrap ${isNegative ? 'amountred' : 'amountgreen'}`}>
                    {isNegative ? '-' : '+'}{formatCurrency(Math.abs(tx.amount))}
                  </td>
                  <td className="text-[#8d9590] whitespace-nowrap">
                    {rBalance !== null && rBalance !== undefined ? formatCurrency(rBalance) : '-'}
                  </td>
                  <td className="text-right whitespace-nowrap">
                    <EditTransactionDialog transaction={tx} onUpdate={() => {
                      mutate('/transactions');
                      mutate('/finance/summary');
                      mutate('/accounts');
                    }} />
                    <button onClick={() => setDeleteConfirmId(tx.id)} className="h-8 w-8 inline-flex items-center justify-center rounded-md text-[#8d9590] hover:text-[#ff5a5f] transition-colors ml-1"><Trash2 size={16} /></button>
                  </td>
                </tr>
              );
            })}
            </tbody>
          </table>
        </div>
      </section>
      <style dangerouslySetInnerHTML={{__html: `
        .charts > .insights .metric-label { font-size: 11px !important; margin-bottom: 6px !important; color: #a0a6b5 !important; }
        .charts > .insights .metric-value { font-size: 19px !important; }
        .charts > .insights .metric-sub { font-size: 10px !important; margin-top: 6px !important; color: #7b8294 !important; }
        .panelsub, .panel-subtitle { color: #8d9590 !important; font-size: 11px !important; }
        .view { color: #a989ff !important; font-weight: 600 !important; }
      `}} />
    </>
  );
}
