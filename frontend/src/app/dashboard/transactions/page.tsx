"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import useSWR, { mutate } from "swr";
import fetcher from "@/lib/fetcher";
import api from "@/lib/api";
import { format } from "date-fns";
import { 
  Receipt, 
  Search, 
  X, 
  Plus, 
  ArrowLeftRight, 
  Download, 
  Trash2, 
  ArrowUpRight, 
  ArrowDownRight,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AddTransactionDialog } from "@/components/AddTransactionDialog";
import { EditTransactionDialog } from "@/components/EditTransactionDialog";
import { TransferDialog } from "@/components/TransferDialog";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";

interface Account {
  id: number;
  name: string;
  type: string;
  balance: number;
}

interface Transaction {
  id: number;
  date: string;
  amount: number;
  type: string;
  category: string;
  description: string;
  account_id?: number;
  to_account_id?: number;
  running_balance?: number;
  running_balance_dest?: number;
  running_company_cumulative?: number;
}

interface UserProfile {
  currency?: string;
  [key: string]: unknown;
}

type TypeFilter = "all" | "expense" | "income" | "transfer" | "split";

export default function TransactionsPage() {
  const { data: transactions = [] } = useSWR<Transaction[]>('/transactions', fetcher);
  const { data: accounts = [] } = useSWR<Account[]>('/accounts', fetcher);
  const { data: user } = useSWR<UserProfile>('/users/me', fetcher);

  const [selectedAccount, setSelectedAccount] = useState<string>("all");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 25;

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape" && document.activeElement === searchInputRef.current) {
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: user?.currency || "USD",
    }).format(amount);
  };

  // Available months from transactions
  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    transactions.forEach(tx => {
      if (tx.date) {
        const m = tx.date.slice(0, 7);
        if (/^\d{4}-\d{2}$/.test(m)) months.add(m);
      }
    });
    return Array.from(months).sort().reverse();
  }, [transactions]);

  // Compute Running Balances accurately matching backend ledger logic
  const transactionsWithBalances = useMemo(() => {
    if (!transactions.length) return [];

    // Sort ascending by date & id
    const sorted = [...transactions].sort((a, b) => {
      const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
      if (diff !== 0) return diff;
      return a.id - b.id;
    });

    const balances: Record<number, number> = {};
    const companyCumulative: Record<number, number> = {};

    return sorted.map(tx => {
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

      // Handle destination account balances
      if (['transfer', 'investment'].includes(tx.type)) {
        if (tx.to_account_id) balances[tx.to_account_id] += tx.amount;
      }
      if (['loan_given', 'reimbursable_expense', 'initial_receivable', 'initial_loan_given'].includes(tx.type)) {
        if (tx.to_account_id) balances[tx.to_account_id] += tx.amount;
      }
      if (['loan_repaid', 'reimbursement_received', 'investment_withdrawn'].includes(tx.type)) {
        if (tx.to_account_id) balances[tx.to_account_id] -= tx.amount;
      }

      if (tx.to_account_id) {
        if (['income', 'reimbursement_received', 'loan_repaid', 'opening_balance', 'transfer'].includes(tx.type)) {
          companyCumulative[tx.to_account_id] += tx.amount;
        } else if (['reimbursable_expense', 'loan_given', 'initial_loan_given', 'initial_receivable'].includes(tx.type)) {
          companyCumulative[tx.to_account_id] -= tx.amount;
        }
      }

      return {
        ...tx,
        running_balance: tx.account_id ? balances[tx.account_id] : 0,
        running_balance_dest: tx.to_account_id ? balances[tx.to_account_id] : 0,
        running_company_cumulative: tx.to_account_id ? companyCumulative[tx.to_account_id] : 0
      };
    }).reverse(); // Descending for display
  }, [transactions]);

  // Filtered transactions
  const filteredTransactions = useMemo(() => {
    return transactionsWithBalances.filter(tx => {
      // Account filter
      if (selectedAccount !== "all") {
        const accId = parseInt(selectedAccount);
        if (tx.account_id !== accId && tx.to_account_id !== accId) {
          return false;
        }
      }

      // Month filter
      if (selectedMonth !== "all") {
        if (!tx.date.startsWith(selectedMonth)) {
          return false;
        }
      }

      // Type filter
      if (typeFilter !== "all") {
        if (typeFilter === "split") {
          const isSplit = (tx.category || '').toLowerCase().includes('split') || tx.type === 'loan_given' || tx.type === 'loan_repaid';
          if (!isSplit) return false;
        } else if (tx.type !== typeFilter) {
          return false;
        }
      }

      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const descMatch = (tx.description || '').toLowerCase().includes(query);
        const catMatch = (tx.category || '').toLowerCase().includes(query);
        const typeMatch = (tx.type || '').toLowerCase().includes(query);
        const amountMatch = tx.amount.toString().includes(query);
        const accMatch = accounts.some(a => 
          (a.id === tx.account_id || a.id === tx.to_account_id) && 
          a.name.toLowerCase().includes(query)
        );
        if (!descMatch && !catMatch && !typeMatch && !amountMatch && !accMatch) {
          return false;
        }
      }

      return true;
    });
  }, [transactionsWithBalances, selectedAccount, selectedMonth, typeFilter, searchQuery, accounts]);

  // Paginated slice with safe page bounds
  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTransactions = useMemo(() => {
    const start = (safePage - 1) * itemsPerPage;
    return filteredTransactions.slice(start, start + itemsPerPage);
  }, [filteredTransactions, safePage, itemsPerPage]);

  // Stats for the current filtered view
  const { totalInflow, totalOutflow, netMovement } = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    filteredTransactions.forEach(tx => {
      if (tx.type === 'income' || tx.type === 'opening_balance' || tx.type === 'reimbursement_received') {
        inflow += tx.amount;
      } else if (tx.type === 'expense') {
        outflow += tx.amount;
      }
    });
    return {
      totalInflow: inflow,
      totalOutflow: outflow,
      netMovement: inflow - outflow
    };
  }, [filteredTransactions]);

  // Handle Delete
  const handleDeleteConfirm = async () => {
    if (deleteConfirmId === null) return;
    try {
      await api.delete(`/transactions/${deleteConfirmId}`);
      mutate('/transactions');
      mutate('/finance/summary');
      mutate('/accounts');
      setDeleteConfirmId(null);
    } catch (error) {
      console.error("Failed to delete transaction", error);
    }
  };

  // CSV Export
  const exportToCSV = () => {
    const accName = selectedAccount === 'all' 
      ? 'All_Accounts' 
      : accounts.find(a => a.id.toString() === selectedAccount)?.name || 'Account';
    const headers = ['Date', 'Account', 'Destination Account', 'Type', 'Category', 'Description', 'Amount', 'Running Balance'];
    const rows = filteredTransactions.map((tx: Transaction) => [
      format(new Date(tx.date), 'yyyy-MM-dd HH:mm:ss'),
      accounts.find(a => a.id === tx.account_id)?.name || 'N/A',
      accounts.find(a => a.id === tx.to_account_id)?.name || 'N/A',
      tx.type,
      tx.category || '',
      tx.description || '',
      tx.type === 'expense' || tx.type === 'transfer' ? `-${tx.amount}` : tx.amount,
      tx.running_balance ?? '',
    ]);
    const csv = [headers, ...rows].map(r => r.map((v: string | number) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vittos_transactions_${accName}_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getCategoryVisuals = (tx: Transaction) => {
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
      icon = '💰'; bg = 'bg-[#12b76a]/15 text-[#12b76a]';
    } else if (cat.includes('work') || cat.includes('salary')) {
      icon = '💼'; bg = 'bg-[#12b76a]/15 text-[#12b76a]';
    } else if (cat.includes('invest') || tx.type === 'investment') {
      icon = '📈'; bg = 'bg-[#70a7ff]/10 text-[#70a7ff]';
    } else if (cat.includes('shopping')) {
      icon = '🛍️'; bg = 'bg-[#ff5a5f]/10 text-[#ff5a5f]';
    }
    return { icon, bg };
  };

  const isRowNegative = (tx: Transaction) => {
    if (selectedAccount !== 'all') {
      const isDest = tx.to_account_id === parseInt(selectedAccount);
      const destAccount = accounts.find(a => a.id === parseInt(selectedAccount));
      const isCompanyOrBorrower = isDest && destAccount && ['company', 'borrower'].includes(destAccount.type);
      
      if (isCompanyOrBorrower) {
        return ['reimbursable_expense', 'loan_given', 'initial_loan_given', 'initial_receivable'].includes(tx.type);
      } else if (isDest) {
        return ['loan_repaid', 'reimbursement_received'].includes(tx.type);
      }
    }
    return ['expense', 'investment', 'loan_given', 'reimbursable_expense', 'transfer'].includes(tx.type);
  };

  const getRunningBalance = (tx: Transaction) => {
    if (selectedAccount === 'all') {
      return tx.running_balance !== undefined ? formatCurrency(tx.running_balance) : '-';
    }
    const isDest = tx.to_account_id === parseInt(selectedAccount);
    const destAccount = accounts.find(a => a.id === parseInt(selectedAccount));
    const isCompanyOrBorrower = isDest && destAccount && ['company', 'borrower'].includes(destAccount.type);
    const rBalance = isCompanyOrBorrower ? tx.running_company_cumulative : (isDest ? tx.running_balance_dest : tx.running_balance);
    return rBalance !== null && rBalance !== undefined ? formatCurrency(rBalance) : '-';
  };

  return (
    <div className="w-full space-y-4 sm:space-y-6 pb-2 sm:pb-4">
      
      {/* 1. TOP HEADER & PRIMARY ACTIONS */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-5 pb-3.5 sm:pb-5 border-b border-[#1f262b]">
        {/* Left: Branding, Title & Context */}
        <div className="flex items-start sm:items-center gap-3 sm:gap-4">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#1a2127] to-[#12161a] border border-[#2a343d] flex items-center justify-center text-[#b7ff45] shadow-[0_0_20px_rgba(183,255,69,0.08)] shrink-0">
            <Receipt className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-0.5 sm:mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8d9590]">Activity & Ledger</span>
              <span className="text-[#36413a]">•</span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#b7ff45] bg-[#17241b] border border-[#263c26] px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-[#b7ff45] animate-pulse" />
                {transactions.length} Total Records
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-[#f4f6f2]">
              Transactions
            </h1>
            <p className="text-xs sm:text-sm text-[#8d9590] mt-0.5 max-w-xl leading-relaxed">
              Search, filter, inspect, and manage financial activity, running ledgers, and splits.
            </p>
          </div>
        </div>

        {/* Right: Quick Actions */}
        <div className="grid grid-cols-2 md:flex items-center gap-2 sm:gap-2.5 w-full md:w-auto pt-1 md:pt-0">
          {/* CSV Export */}
          <Button 
            variant="outline" 
            onClick={exportToCSV}
            className="w-full md:w-auto h-9 sm:h-10 px-3 sm:px-3.5 rounded-xl border-[#2a323a] bg-[#14181c] hover:bg-[#1a2026] text-[#8d9590] hover:text-[#f4f6f2] text-xs font-semibold gap-1.5 cursor-pointer shadow-sm flex items-center justify-center"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </Button>

          {/* Transfer Action */}
          <TransferDialog onTransfer={() => {
            mutate('/transactions');
            mutate('/finance/summary');
            mutate('/accounts');
          }}>
            <Button 
              variant="outline" 
              className="w-full md:w-auto h-9 sm:h-10 px-3 sm:px-3.5 rounded-xl border-[#2a323a] bg-[#14181c] hover:bg-[#1a2026] text-[#8d9590] hover:text-[#f4f6f2] text-xs font-semibold gap-1.5 cursor-pointer shadow-sm flex items-center justify-center"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>Transfer</span>
            </Button>
          </TransferDialog>

          {/* Add Transaction Action */}
          <AddTransactionDialog onAdd={() => {
            mutate('/transactions');
            mutate('/finance/summary');
            mutate('/accounts');
          }}>
            <Button className="col-span-2 md:col-span-1 primary !bg-[#b7ff45] hover:!bg-[#c8ff5e] !text-[#10130f] !border-[#b7ff45] h-9.5 sm:h-10 px-4 rounded-xl font-bold !text-[13px] sm:!text-[15px] border-0 shadow-[0_2px_14px_rgba(183,255,69,0.3)] hover:shadow-[0_4px_22px_rgba(183,255,69,0.45)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer w-full md:w-auto">
              <Plus className="w-4.5 h-4.5 stroke-[2.5]" />
              <span className="font-bold tracking-tight">Add Transaction</span>
            </Button>
          </AddTransactionDialog>
        </div>
      </div>

      {/* 2. SUMMARY MINI METRICS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
        <div className="bg-[#14181c] border border-[#222930] rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-[#8d9590] uppercase font-semibold tracking-wider">Filtered Inflow</span>
            <div className="text-lg font-bold text-[#12b76a] mt-0.5">{formatCurrency(totalInflow)}</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-[#14261b] text-[#12b76a] flex items-center justify-center">
            <ArrowUpRight className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-[#14181c] border border-[#222930] rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-[#8d9590] uppercase font-semibold tracking-wider">Filtered Outflow</span>
            <div className="text-lg font-bold text-[#f0444f] mt-0.5">{formatCurrency(totalOutflow)}</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-[#2e191b] text-[#f0444f] flex items-center justify-center">
            <ArrowDownRight className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-[#14181c] border border-[#222930] rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-[#8d9590] uppercase font-semibold tracking-wider">Net Cash Flow</span>
            <div className={`text-lg font-bold mt-0.5 ${netMovement >= 0 ? 'text-[#12b76a]' : 'text-[#f0444f]'}`}>
              {netMovement >= 0 ? '+' : ''}{formatCurrency(netMovement)}
            </div>
          </div>
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${netMovement >= 0 ? 'bg-[#14261b] text-[#12b76a]' : 'bg-[#2e191b] text-[#f0444f]'}`}>
            <Receipt className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* 3. CONTROLS TOOLBAR: TABS + FILTERS */}
      <div className="space-y-3">
        {/* Type Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-1 border-b border-[#1f262b] pb-3">
          {[
            { id: "all", label: "All Activity", count: transactions.length },
            { id: "expense", label: "Expenses", count: transactions.filter(t => t.type === 'expense').length },
            { id: "income", label: "Income", count: transactions.filter(t => t.type === 'income').length },
            { id: "transfer", label: "Transfers", count: transactions.filter(t => t.type === 'transfer').length },
            { id: "split", label: "Splits", count: transactions.filter(t => (t.category || '').toLowerCase().includes('split') || t.type === 'loan_given' || t.type === 'loan_repaid').length },
          ].map((tab) => {
            const isActive = typeFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setTypeFilter(tab.id as TypeFilter)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all shrink-0 cursor-pointer ${
                  isActive 
                    ? 'bg-[#1e2820] text-[#b7ff45] border border-[#2f432d] shadow-sm font-semibold' 
                    : 'text-[#8d9590] hover:text-[#e2e7e3] hover:bg-[#15191d] border border-transparent'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                  isActive ? 'bg-[#2b3a2a] text-[#b7ff45]' : 'bg-[#1a2024] text-[#717874]'
                }`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filter Bar: Search, Account Select, Month Select */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md group">
            <Search className="w-4 h-4 text-[#8d9590] group-focus-within:text-[#b7ff45] absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors pointer-events-none" />
            <input 
              ref={searchInputRef}
              type="text" 
              placeholder="Search by description, merchant, category..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 w-full pl-10 pr-14 bg-[#14181c] border border-[#273037] hover:border-[#38444e] focus:border-[#b7ff45]/70 focus:ring-2 focus:ring-[#b7ff45]/15 rounded-xl text-xs sm:text-sm text-[#f4f6f2] placeholder-[#6e7671] outline-none transition-all shadow-inner"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {searchQuery ? (
                <button 
                  onClick={() => setSearchQuery("")} 
                  className="text-[#8d9590] hover:text-[#f4f6f2] p-1 rounded-md transition-colors cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-[#717874] bg-[#1a2026] rounded border border-[#2a333c] select-none pointer-events-none">
                  ⌘K
                </kbd>
              )}
            </div>
          </div>

          {/* Account & Month Selectors */}
          <div className="flex items-center gap-2.5">
            {/* Account Selector */}
            <div className="relative">
              <select 
                className="h-10 pl-3 pr-8 bg-[#14181c] border border-[#273037] hover:border-[#38444e] rounded-xl text-xs text-[#d3d8d4] font-medium outline-none cursor-pointer appearance-none transition-all"
                value={selectedAccount} 
                onChange={e => setSelectedAccount(e.target.value)}
              >
                <option value="all">All Accounts ({accounts.length})</option>
                {accounts.map((acc: Account) => (
                  <option key={acc.id} value={acc.id.toString()}>
                    {acc.name} ({acc.type})
                  </option>
                ))}
              </select>
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#717874] text-[10px]">
                ▼
              </div>
            </div>

            {/* Month Selector */}
            <div className="relative">
              <select 
                className="h-10 pl-3 pr-8 bg-[#14181c] border border-[#273037] hover:border-[#38444e] rounded-xl text-xs text-[#d3d8d4] font-medium outline-none cursor-pointer appearance-none transition-all"
                value={selectedMonth} 
                onChange={e => setSelectedMonth(e.target.value)}
              >
                <option value="all">All Time</option>
                {availableMonths.map(m => (
                  <option key={m} value={m}>
                    {format(new Date(m + '-01'), 'MMM yyyy')}
                  </option>
                ))}
              </select>
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#717874] text-[10px]">
                ▼
              </div>
            </div>
          </div>
        </div>

        {/* Search Active Indicator */}
        {searchQuery && (
          <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#14181c] border border-[#262e35] text-xs">
            <div className="flex items-center gap-2 text-[#8d9590]">
              <Search className="w-3.5 h-3.5 text-[#b7ff45]" />
              <span>Matching &ldquo;<span className="text-[#f4f6f2] font-semibold">{searchQuery}</span>&rdquo; ({filteredTransactions.length} records found)</span>
            </div>
            <button 
              onClick={() => setSearchQuery("")} 
              className="text-[#8d9590] hover:text-[#b7ff45] font-medium flex items-center gap-1 transition-colors cursor-pointer"
            >
              Clear filter <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* 4. THE TRANSACTIONS LEDGER TABLE */}
      <div className="bg-[#15191d] border border-[#252c32] rounded-2xl overflow-hidden shadow-sm">
        {filteredTransactions.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center justify-center">
            <div className="w-14 h-14 rounded-2xl bg-[#1a2026] border border-[#28323a] flex items-center justify-center text-[#8d9590] mb-3">
              <Receipt className="w-7 h-7" />
            </div>
            <h4 className="text-base font-bold text-[#f4f6f2]">No transactions found</h4>
            <p className="text-xs text-[#8d9590] mt-1 max-w-sm">
              {searchQuery || selectedAccount !== 'all' || selectedMonth !== 'all' || typeFilter !== 'all'
                ? "No records match your active filter criteria. Try adjusting or clearing your filters."
                : "You don't have any recorded transactions yet. Start logging expenses or incomes."}
            </p>
            {(searchQuery || selectedAccount !== 'all' || selectedMonth !== 'all' || typeFilter !== 'all') && (
              <Button 
                variant="outline" 
                onClick={() => {
                  setSearchQuery("");
                  setSelectedAccount("all");
                  setSelectedMonth("all");
                  setTypeFilter("all");
                }}
                className="mt-4 text-xs h-8 rounded-lg border-[#2e3740] hover:bg-[#1f262d] text-[#b7ff45]"
              >
                Reset all filters
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#22292f] bg-[#121619]/60 text-[11px] font-semibold uppercase tracking-wider text-[#7e8783]">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4 hidden md:table-cell">Account</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Category</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right hidden lg:table-cell">Running Balance</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e2429] text-xs">
                {paginatedTransactions.map((tx: Transaction) => {
                  const isNegative = isRowNegative(tx);
                  const { icon, bg } = getCategoryVisuals(tx);
                  const fromAcc = accounts.find(a => a.id === tx.account_id);
                  const toAcc = accounts.find(a => a.id === tx.to_account_id);
                  const rBalance = getRunningBalance(tx);

                  return (
                    <tr key={tx.id} className="hover:bg-[#1a2026]/70 transition-colors group">
                      {/* Date */}
                      <td className="py-3.5 px-4 text-[#8d9590] whitespace-nowrap">
                        <div className="font-medium text-[#d1d7d2]">{format(new Date(tx.date), 'MMM d, yyyy')}</div>
                        <div className="text-[10px] text-[#717874]">{format(new Date(tx.date), 'h:mm a')}</div>
                      </td>

                      {/* Description & Merchant */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-sm shrink-0 ${bg}`}>
                            {icon}
                          </div>
                          <div className="min-w-0">
                            <span className="font-semibold text-[#f4f6f2] block truncate group-hover:text-white max-w-[200px] sm:max-w-xs">
                              {tx.description || tx.category || 'Unnamed Transaction'}
                            </span>
                            <span className="text-[10px] text-[#717874] md:hidden block truncate">
                              {fromAcc?.name || 'Account'} {toAcc ? `→ ${toAcc.name}` : ''}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Account */}
                      <td className="py-3.5 px-4 text-[#8d9590] whitespace-nowrap hidden md:table-cell">
                        <div className="font-medium text-[#c6ccc8]">{fromAcc?.name || '—'}</div>
                        {toAcc && (
                          <div className="text-[10px] text-[#717874] flex items-center gap-1">
                            <span>→</span> {toAcc.name}
                          </div>
                        )}
                      </td>

                      {/* Category */}
                      <td className="py-3.5 px-4 text-[#8d9590] whitespace-nowrap hidden sm:table-cell">
                        <span className="px-2 py-0.5 rounded-md bg-[#191f24] text-[#a4aca6] border border-[#242c33] text-[11px] font-medium">
                          {tx.category || 'General'}
                        </span>
                      </td>

                      {/* Type */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="text-[11px] capitalize text-[#8d9590] font-medium">
                          {tx.category === 'Balance Adjustment' 
                            ? 'Adjustment' 
                            : (tx.category || '').includes('Split') 
                            ? 'Split' 
                            : tx.type.replace('_', ' ')}
                        </span>
                      </td>

                      {/* Amount */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <span className={`font-bold text-sm tracking-tight ${isNegative ? 'text-[#f0444f]' : 'text-[#12b76a]'}`}>
                          {isNegative ? '-' : '+'}{formatCurrency(Math.abs(tx.amount))}
                        </span>
                      </td>

                      {/* Running Balance */}
                      <td className="py-3.5 px-4 text-right text-[#8d9590] font-mono text-[11px] whitespace-nowrap hidden lg:table-cell">
                        {rBalance}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <EditTransactionDialog 
                            transaction={tx} 
                            onUpdate={() => {
                              mutate('/transactions');
                              mutate('/finance/summary');
                              mutate('/accounts');
                            }} 
                          />
                          <button 
                            onClick={() => setDeleteConfirmId(tx.id)} 
                            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-[#717874] hover:text-[#f0444f] hover:bg-[#281a1d] transition-colors cursor-pointer"
                            title="Delete transaction"
                            aria-label="Delete transaction"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* 5. PAGINATION & TOTALS FOOTER */}
        {filteredTransactions.length > 0 && (
          <div className="p-4 border-t border-[#22292f] bg-[#121619]/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#8d9590]">
            <div>
              Showing <b className="text-[#f4f6f2]">{((currentPage - 1) * itemsPerPage) + 1}</b> to <b className="text-[#f4f6f2]">{Math.min(currentPage * itemsPerPage, filteredTransactions.length)}</b> of <b className="text-[#f4f6f2]">{filteredTransactions.length}</b> transactions
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="h-8 px-2.5 rounded-lg border-[#273037] bg-[#14181c] text-[#8d9590] hover:text-white disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5 mr-1" /> Prev
              </Button>
              <span className="px-3 py-1 font-semibold text-[#f4f6f2] bg-[#1a2026] rounded-lg border border-[#273037]">
                {currentPage} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="h-8 px-2.5 rounded-lg border-[#273037] bg-[#14181c] text-[#8d9590] hover:text-white disabled:opacity-40"
              >
                Next <ChevronRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteDialog 
        isOpen={deleteConfirmId !== null} 
        onOpenChange={(open) => !open && setDeleteConfirmId(null)} 
        onConfirm={handleDeleteConfirm} 
      />
    </div>
  );
}
