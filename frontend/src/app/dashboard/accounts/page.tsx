/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState, useMemo, useCallback, useRef, useEffect } from "react";
import useSWR, { mutate } from "swr";
import fetcher from "@/lib/fetcher";
import { AccountDialog } from "@/components/AccountDialog";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { 
  Search, 
  X, 
  Plus, 
  ArrowRight
} from "lucide-react";

interface Account {
  id: number;
  name: string;
  type: string;
  balance: number;
  asset_class?: string;
  asset_subclass?: string;
  credit_limit?: number;
  billing_date?: number;
  due_date?: number;
  salary_amount?: number;
  interest_rate?: number;
  maturity_date?: string;
}

interface Transaction {
  id: number;
  to_account_id?: number;
  type: string;
  amount: number;
}

interface RecurringItem {
  id: number;
  to_account_id: number;
  amount: number;
  is_active: boolean;
  type: string;
  next_run_date: string;
}

interface FinanceSummary {
  liquid_balance: number;
  accounts: Account[];
  [key: string]: unknown;
}

interface UserProfile {
  currency?: string;
  [key: string]: unknown;
}

type TabType = "all" | "bank" | "credit" | "investment" | "friend" | "company";

export default function AccountsPage() {
  const { data: summary, isLoading: loadingSummary } = useSWR<FinanceSummary>('/finance/summary', fetcher);
  const { data: transactions = [], isLoading: loadingTx } = useSWR<Transaction[]>('/transactions', fetcher);
  const { data: user, isLoading: loadingUser } = useSWR<UserProfile>('/users/me', fetcher);
  const { data: recurring = [], isLoading: loadingRecurring } = useSWR<RecurringItem[]>('/recurring', fetcher);

  const [activeTab, setActiveTab] = useState<TabType>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [investmentFilter, setInvestmentFilter] = useState<string>("all");
  const [friendFilter, setFriendFilter] = useState<string>("all");
  const searchInputRef = useRef<HTMLInputElement>(null);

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

  const loading = loadingSummary || loadingTx || loadingUser || loadingRecurring;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: user?.currency || "USD",
    }).format(amount);
  };

  const accounts = useMemo(() => summary?.accounts || [], [summary?.accounts]);

  // Group accounts
  const bankAccounts = useMemo(() => accounts.filter(a => ['savings', 'cash'].includes(a.type)), [accounts]);
  const creditAccounts = useMemo(() => accounts.filter(a => a.type === 'loan'), [accounts]);
  const investmentAccounts = useMemo(() => accounts.filter(a => a.type === 'investment'), [accounts]);
  const friendAccounts = useMemo(() => accounts.filter(a => a.type === 'borrower'), [accounts]);
  const companyAccounts = useMemo(() => accounts.filter(a => a.type === 'company'), [accounts]);

  // Calculations
  const totalLiquid = useMemo(() => bankAccounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0), [bankAccounts]);
  const totalCreditDebt = useMemo(() => creditAccounts.reduce((sum, a) => sum + Math.abs(Number(a.balance) || 0), 0), [creditAccounts]);
  const totalCreditLimit = useMemo(() => creditAccounts.reduce((sum, a) => sum + (Number(a.credit_limit) || 0), 0), [creditAccounts]);
  const totalCreditUtilization = useMemo(() => totalCreditLimit > 0 ? (totalCreditDebt / totalCreditLimit) * 100 : 0, [totalCreditDebt, totalCreditLimit]);
  const totalInvested = useMemo(() => investmentAccounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0), [investmentAccounts]);
  
  const totalOwedToMe = useMemo(() => friendAccounts.reduce((sum, a) => a.balance > 0 ? sum + a.balance : sum, 0), [friendAccounts]);
  const totalYouOwe = useMemo(() => friendAccounts.reduce((sum, a) => a.balance < 0 ? sum + Math.abs(a.balance) : sum, 0), [friendAccounts]);
  const netFriendBalance = totalOwedToMe - totalYouOwe;

  const totalExpectedSalary = useMemo(() => companyAccounts.reduce((sum, a) => sum + (Number(a.salary_amount) || 0), 0), [companyAccounts]);

  // Search filtering
  const filterBySearch = useCallback((list: Account[]) => {
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(a => 
      a.name.toLowerCase().includes(q) ||
      (a.asset_class || '').toLowerCase().includes(q) ||
      (a.asset_subclass || '').toLowerCase().includes(q) ||
      a.type.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const filteredBanks = useMemo(() => filterBySearch(bankAccounts), [bankAccounts, filterBySearch]);
  const filteredCredit = useMemo(() => filterBySearch(creditAccounts), [creditAccounts, filterBySearch]);
  
  const filteredInvestments = useMemo(() => {
    let list = filterBySearch(investmentAccounts);
    if (investmentFilter !== 'all') {
      list = list.filter(a => (a.asset_subclass || a.asset_class || '').toLowerCase() === investmentFilter.toLowerCase());
    }
    return list;
  }, [investmentAccounts, filterBySearch, investmentFilter]);

  const filteredFriends = useMemo(() => {
    let list = filterBySearch(friendAccounts);
    if (friendFilter === 'owed') list = list.filter(a => a.balance > 0);
    if (friendFilter === 'owe') list = list.filter(a => a.balance < 0);
    if (friendFilter === 'settled') list = list.filter(a => a.balance === 0);
    return list;
  }, [friendAccounts, filterBySearch, friendFilter]);

  const filteredCompanies = useMemo(() => filterBySearch(companyAccounts), [companyAccounts, filterBySearch]);

  // Tab count indicators
  const tabs = [
    { id: "all" as TabType, label: "All Accounts", iconSrc: "/icons_3d/owed.png", count: accounts.length },
    { id: "bank" as TabType, label: "Bank Accounts", iconSrc: "/icons_3d/liquid.png", count: bankAccounts.length },
    { id: "credit" as TabType, label: "Credit & Pay Later", iconSrc: "/icons_3d/debt.png", count: creditAccounts.length },
    { id: "investment" as TabType, label: "Investments", iconSrc: "/icons_3d/invested.png", count: investmentAccounts.length },
    { id: "friend" as TabType, label: "Friends & Split", iconSrc: "/icons_3d/friends.png", count: friendAccounts.length },
    { id: "company" as TabType, label: "Companies", iconSrc: "/icons_3d/company.png", count: companyAccounts.length },
  ];

  const getDefaultTypeForTab = (tab: TabType) => {
    switch (tab) {
      case "bank": return "savings";
      case "credit": return "loan";
      case "investment": return "investment";
      case "friend": return "borrower";
      case "company": return "company";
      default: return "savings";
    }
  };

  if (loading || !summary) {
    return <div className="p-8 text-[#64748b]">Loading accounts...</div>;
  }

  /* ---------------- CARD RENDERERS ---------------- */

  const getOrdinal = (day?: number) => {
    if (!day) return "";
    const s = ["th", "st", "nd", "rd"];
    const v = day % 100;
    return `${day}${s[(v - 20) % 10] || s[v] || s[0]}`;
  };

  const renderBankCard = (acc: Account) => {
    return (
      <AccountDialog 
        key={acc.id} 
        mode="edit" 
        account={acc} 
        accounts={accounts} 
        recurring={recurring} 
        onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }}
      >
        <div className="group bg-white hover:bg-[#f6f9f7] border border-[#e4ebe7] hover:border-[#cbd5e1] rounded-xl p-4 transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-sm hover:shadow-md overflow-hidden">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center p-1.5 shrink-0 bg-[#edf4fe] border border-[#cfe0fb]">
                <img src="/icons_3d/liquid.png" alt="" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-normal text-sm text-[#111827] group-hover:text-[#109958] leading-snug break-words">{acc.name}</h4>
                <p className="text-[11px] text-[#64748b] capitalize mt-0.5">{acc.type} Account</p>
              </div>
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#f1f5f3] text-[#64748b] border border-[#e2e8f0] shrink-0 whitespace-nowrap">Liquid</span>
          </div>

          <div className="mt-5 pt-3 border-t border-[#eef2ef] flex items-end justify-between">
            <div>
              <span className="text-[10px] text-[#64748b] block uppercase tracking-wider font-semibold">Available Balance</span>
              <span className="text-xl font-bold text-[#111827] tracking-tight">{formatCurrency(acc.balance)}</span>
            </div>
            <span className="text-xs text-[#64748b] group-hover:text-[#109958] transition-colors flex items-center gap-1 font-medium">
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </AccountDialog>
    );
  };

  const renderCreditCard = (acc: Account) => {
    const balance = Math.abs(acc.balance || 0);
    const limit = acc.credit_limit || 0;
    const utilization = limit > 0 ? (balance / limit) * 100 : 0;
    const available = Math.max(0, limit - balance);

    return (
      <AccountDialog 
        key={acc.id} 
        mode="edit" 
        account={acc} 
        accounts={accounts} 
        recurring={recurring} 
        onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }}
      >
        <div className="group bg-white hover:bg-[#f6f9f7] border border-[#e4ebe7] hover:border-[#cbd5e1] rounded-xl p-4 transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-sm hover:shadow-md overflow-hidden">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center p-1.5 shrink-0 bg-[#fdeeee] border border-[#f6c5c5]">
                <img src="/icons_3d/debt.png" alt="" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-normal text-sm text-[#111827] group-hover:text-[#109958] leading-snug break-words">{acc.name}</h4>
                <p className="text-[11px] text-[#64748b] mt-0.5">Credit & Pay Later</p>
              </div>
            </div>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 whitespace-nowrap ${
              utilization > 70 
                ? 'bg-[#fdeeee] text-[#ef4444] border-[#f6c5c5]' 
                : utilization > 30 
                ? 'bg-[#fef5e7] text-[#d97706] border-[#faddb5]' 
                : 'bg-[#e2f5eb] text-[#12b76a] border-[#c5ebd7]'
            }`}>
              {utilization.toFixed(0)}% Utilized
            </span>
          </div>

          {/* Utilization bar */}
          <div className="mt-4">
            <div className="flex justify-between items-center text-[10px] text-[#64748b] mb-1.5">
              <span>Outstanding: <b className="text-[#d97706] font-semibold">{formatCurrency(balance)}</b></span>
              <span>Limit: <b>{formatCurrency(limit)}</b></span>
            </div>
            <div className="w-full h-1.5 bg-[#e2e8f0] rounded-full overflow-hidden">
              <div 
                className={`h-full rounded-full transition-all duration-300 ${
                  utilization > 70 ? 'bg-[#f0444f]' : utilization > 30 ? 'bg-[#f2a51a]' : 'bg-[#12b76a]'
                }`}
                style={{ width: `${Math.min(utilization, 100)}%` }}
              />
            </div>
          </div>

          {(acc.billing_date || acc.due_date) && (
            <div className="mt-3 flex items-center justify-between text-[10px] text-[#64748b] bg-[#f6f9f7] px-2.5 py-1 rounded-lg border border-[#e4ebe7]">
              {acc.billing_date ? (
                <span>Bill: <b className="text-[#111827] font-medium">{getOrdinal(acc.billing_date)}</b></span>
              ) : <span />}
              {acc.due_date && (
                <span>Due: <b className="text-[#d97706] font-medium">{getOrdinal(acc.due_date)}</b></span>
              )}
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-[#eef2ef] flex items-center justify-between text-xs">
            <span className="text-[#64748b] text-[11px]">
              Available: <b className="text-[#334155] font-medium">{formatCurrency(available)}</b>
            </span>
            <span className="text-[#64748b] group-hover:text-[#d97706] transition-colors flex items-center gap-1 font-medium">
              Pay Bill <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </AccountDialog>
    );
  };

  const renderInvestmentCard = (acc: Account) => {
    const sip = recurring.find(r => r.to_account_id === acc.id && r.is_active && r.type === 'investment');

    return (
      <AccountDialog 
        key={acc.id} 
        mode="edit" 
        account={acc} 
        accounts={accounts} 
        recurring={recurring} 
        onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }}
      >
        <div className="group bg-white hover:bg-[#f6f9f7] border border-[#e4ebe7] hover:border-[#cbd5e1] rounded-xl p-4 transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-sm hover:shadow-md overflow-hidden">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center p-1.5 shrink-0 bg-[#f3edfe] border border-[#ddd0fb]">
                <img src="/icons_3d/invested.png" alt="" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-normal text-sm text-[#111827] group-hover:text-[#109958] leading-snug break-words" title={acc.name}>{acc.name}</h4>
                <p className="text-[11px] text-[#64748b] mt-0.5">{acc.asset_subclass || acc.asset_class || 'Investment'}</p>
              </div>
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#ebf3fe] text-[#2563eb] border border-[#cfe0fb] shrink-0 whitespace-nowrap">
              {acc.asset_subclass || 'Growth'}
            </span>
          </div>

          {/* Special metadata: FD or SIP */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {acc.asset_subclass === 'FD' && acc.interest_rate && (
              <span className="text-[10px] bg-[#e2f5eb] text-[#12b76a] border border-[#c5ebd7] px-2 py-0.5 rounded-md font-medium">
                {acc.interest_rate}% p.a. Return
              </span>
            )}
            {acc.asset_subclass === 'FD' && acc.maturity_date && (
              <span className="text-[10px] bg-[#f1f5f3] text-[#475569] border border-[#e2e8f0] px-2 py-0.5 rounded-md">
                Matures {format(new Date(acc.maturity_date), 'MMM yyyy')}
              </span>
            )}
            {sip && (
              <span className="text-[10px] bg-[#f2ecfe] text-[#7c3aed] border border-[#ddd0fb] px-2 py-0.5 rounded-md font-medium">
                SIP: {formatCurrency(sip.amount)}/mo
              </span>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-[#eef2ef] flex items-end justify-between">
            <div>
              <span className="text-[10px] text-[#64748b] block uppercase tracking-wider font-semibold">Holding Value</span>
              <span className="text-xl font-bold text-[#2563eb] tracking-tight">{formatCurrency(acc.balance)}</span>
            </div>
            <span className="text-xs text-[#64748b] group-hover:text-[#2563eb] transition-colors flex items-center gap-1 font-medium">
              Invest More <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </AccountDialog>
    );
  };

  const renderFriendCard = (acc: Account) => {
    const isOwed = acc.balance > 0;
    const isYouOwe = acc.balance < 0;

    return (
      <AccountDialog 
        key={acc.id} 
        mode="edit" 
        account={acc} 
        accounts={accounts} 
        recurring={recurring} 
        onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }}
      >
        <div className="group bg-white hover:bg-[#f6f9f7] border border-[#e4ebe7] hover:border-[#cbd5e1] rounded-xl p-4 transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-sm hover:shadow-md overflow-hidden">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#fdeeee] border border-[#f6c5c5] flex items-center justify-center p-1.5 shrink-0">
                <img src="/icons_3d/friends.png" alt="" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-normal text-sm text-[#111827] group-hover:text-[#109958] leading-snug break-words">{acc.name}</h4>
                <p className="text-[11px] text-[#64748b] mt-0.5">Friend & Split</p>
              </div>
            </div>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 whitespace-nowrap ${
              isOwed 
                ? 'bg-[#e2f5eb] text-[#12b76a] border-[#c5ebd7]' 
                : isYouOwe 
                ? 'bg-[#fdeeee] text-[#ef4444] border-[#f6c5c5]' 
                : 'bg-[#f1f5f3] text-[#64748b] border-[#e2e8f0]'
            }`}>
              {isOwed ? 'Owed to you' : isYouOwe ? 'You owe' : 'Settled'}
            </span>
          </div>

          <div className="mt-5 pt-3 border-t border-[#eef2ef] flex items-end justify-between">
            <div>
              <span className="text-[10px] text-[#64748b] block uppercase tracking-wider font-semibold">
                {isOwed ? 'To Receive' : isYouOwe ? 'To Pay' : 'Balance'}
              </span>
              <span className={`text-xl font-bold tracking-tight ${
                isOwed ? 'text-[#12b76a]' : isYouOwe ? 'text-[#f0444f]' : 'text-[#64748b]'
              }`}>
                {formatCurrency(Math.abs(acc.balance))}
              </span>
            </div>
            <span className="text-xs text-[#64748b] group-hover:text-[#f44174] transition-colors flex items-center gap-1 font-medium">
              Settle <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </AccountDialog>
    );
  };

  const renderCompanyCard = (acc: Account) => {
    const totalReceived = transactions.reduce((sum, tx) => {
      if (tx.to_account_id === acc.id && tx.type === 'income') {
        return sum + tx.amount;
      }
      return sum;
    }, 0);

    return (
      <AccountDialog 
        key={acc.id} 
        mode="edit" 
        account={acc} 
        accounts={accounts} 
        recurring={recurring} 
        onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }}
      >
        <div className="group bg-white hover:bg-[#f6f9f7] border border-[#e4ebe7] hover:border-[#cbd5e1] rounded-xl p-4 transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-sm hover:shadow-md overflow-hidden">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#f3edfe] border border-[#ddd0fb] flex items-center justify-center p-1.5 shrink-0">
                <img src="/icons_3d/company.png" alt="" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-normal text-sm text-[#111827] group-hover:text-[#109958] leading-snug break-words">{acc.name}</h4>
                <p className="text-[11px] text-[#64748b] mt-0.5">Employer / Client</p>
              </div>
            </div>
            {acc.salary_amount ? (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#f2ecfe] text-[#7c3aed] border border-[#ddd0fb] shrink-0 whitespace-nowrap">
                Monthly Salary
              </span>
            ) : null}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 bg-[#f6f9f7] p-2.5 rounded-lg border border-[#e4ebe7]">
            <div>
              <span className="text-[10px] text-[#64748b] block">Expected Salary</span>
              <span className="text-sm font-bold text-[#111827]">
                {acc.salary_amount ? `${formatCurrency(acc.salary_amount)}/mo` : 'Variable'}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-[#64748b] block">Total Received</span>
              <span className={`text-sm font-bold ${totalReceived > 0 ? 'text-[#12b76a]' : 'text-[#64748b]'}`}>
                {totalReceived > 0 ? `+${formatCurrency(totalReceived)}` : '₹0.00'}
              </span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#eef2ef] flex items-center justify-between text-xs">
            <span className="text-[#64748b] text-[11px]">Active Income Source</span>
            <span className="text-[#64748b] group-hover:text-[#a855f7] transition-colors flex items-center gap-1 font-medium">
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </AccountDialog>
    );
  };

  /* ---------------- EMPTY STATE ---------------- */
  const renderEmptyState = (categoryName: string, type: string) => (
    <div className="py-16 text-center border border-dashed border-[#cbd5e1] rounded-2xl bg-white/70 p-8 flex flex-col items-center justify-center">
      <div className="w-12 h-12 rounded-full bg-[#fef5e7] border border-[#faddb5] flex items-center justify-center p-2.5 mb-3">
        <img src="/icons_3d/owed.png" alt="" className="w-full h-full object-contain" />
      </div>
      <h3 className="text-base font-semibold text-[#111827] mb-1">No {categoryName} found</h3>
      <p className="text-xs text-[#64748b] max-w-sm mb-4">
        {searchQuery ? `No results match your search "${searchQuery}".` : `You haven't added any ${categoryName.toLowerCase()} yet.`}
      </p>
      {searchQuery ? (
        <Button variant="outline" size="sm" onClick={() => setSearchQuery("")} className="text-xs">
          Clear Search
        </Button>
      ) : (
        <AccountDialog 
          mode="add" 
          defaultType={type}
          nativeButton={true}
          onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }} 
          accounts={accounts}
        >
          <Button className="primary text-[#10130f] border-0 hover:brightness-110 gap-2 h-8 text-xs font-semibold">
            <Plus className="w-3.5 h-3.5" /> Add {categoryName.slice(0, -1)}
          </Button>
        </AccountDialog>
      )}
    </div>
  );

  return (
    <div className="space-y-4 sm:space-y-6 pb-2 sm:pb-4 w-full">
      
      {/* 1. TOP HEADER & PRIMARY ACTIONS */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-5 pb-3.5 sm:pb-5 border-b border-[#e4ebe7]">
        {/* Left: Branding, Title & Context */}
        <div className="flex items-start sm:items-center gap-3 sm:gap-4">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-[#fef5e7] border border-[#faddb5] flex items-center justify-center p-2 shadow-xs shrink-0">
            <img src="/icons_3d/owed.png" alt="Accounts" className="w-full h-full object-contain" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-0.5 sm:mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">Portfolio & Assets</span>
              <span className="text-[#cbd5e1]">•</span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#109958] bg-[#e2f5eb] border border-[#c5ebd7] px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-[#109958] animate-pulse" />
                {accounts.length} Active Accounts
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-[#111827]">
              Accounts
            </h1>
            <p className="text-xs sm:text-sm text-[#64748b] mt-0.5 max-w-xl leading-relaxed">
              Manage bank balances, credit lines, investment holdings, split settlements, and employers.
            </p>
          </div>
        </div>

        {/* Right: Search & Add Account */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 w-full md:w-auto pt-1 md:pt-0">
          {/* Instant Search Bar */}
          <div className="relative group w-full sm:w-auto">
            <Search className="w-4 h-4 text-[#64748b] group-focus-within:text-[#109958] absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors pointer-events-none" />
            <input 
              ref={searchInputRef}
              type="text" 
              placeholder="Search accounts..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9.5 sm:h-10 w-full sm:w-[240px] md:w-[280px] pl-10 pr-14 bg-white border border-[#e4ebe7] hover:border-[#cbd5e1] focus:border-[#109958] focus:ring-2 focus:ring-[#109958]/15 rounded-xl text-xs sm:text-sm text-[#111827] placeholder-[#94a3b8] outline-none transition-all shadow-inner"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {searchQuery ? (
                <button 
                  onClick={() => setSearchQuery("")} 
                  className="text-[#64748b] hover:text-[#111827] p-1 rounded-md transition-colors cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-[#64748b] bg-[#f6f9f7] rounded border border-[#e2e8f0] select-none pointer-events-none">
                  ⌘K
                </kbd>
              )}
            </div>
          </div>

          {/* Add Account Action */}
          <AccountDialog 
            mode="add" 
            defaultType={getDefaultTypeForTab(activeTab)}
            nativeButton={true} 
            onSuccess={() => {
              mutate('/accounts');
              mutate('/finance/summary');
              mutate('/recurring');
            }} 
            accounts={accounts}
          >
            <Button className="primary !bg-[#109958] hover:!bg-[#0d854b] !text-white !border-[#109958] h-9.5 sm:h-10 px-4 rounded-xl font-bold !text-[13px] sm:!text-[15px] border-0 shadow-xs hover:shadow-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto">
              <Plus className="w-4.5 h-4.5 stroke-[2.5]" />
              <span className="font-bold tracking-tight">Add Account</span>
            </Button>
          </AccountDialog>
        </div>
      </div>

      {/* 2. CATEGORY TABS STRIP */}
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-1 border-b border-[#e4ebe7] pb-3">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all shrink-0 cursor-pointer ${
                isActive 
                  ? 'bg-[#e2f5eb] text-[#109958] border border-[#c5ebd7] shadow-sm font-semibold' 
                  : 'text-[#64748b] hover:text-[#111827] hover:bg-white border border-transparent'
              }`}
            >
              <img src={tab.iconSrc} alt="" className="w-4 h-4 object-contain" />
              <span>{tab.label}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                isActive ? 'bg-[#c5ebd7] text-[#109958]' : 'bg-[#e2e8f0] text-[#64748b]'
              }`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* SEARCH ACTIVE FEEDBACK */}
      {searchQuery && (
        <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-white border border-[#e4ebe7] text-xs">
          <div className="flex items-center gap-2 text-[#64748b]">
            <Search className="w-3.5 h-3.5 text-[#109958]" />
            <span>Filtering accounts by &ldquo;<span className="text-[#111827] font-semibold">{searchQuery}</span>&rdquo;</span>
          </div>
          <button 
            onClick={() => setSearchQuery("")} 
            className="text-[#64748b] hover:text-[#109958] font-medium flex items-center gap-1 transition-colors cursor-pointer"
          >
            Clear filter <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* 3. CONTENT SECTIONS */}
      
      {/* 4A. "ALL ACCOUNTS" VIEW: BALANCED CATEGORY BLOCKS */}
      {activeTab === "all" && (
        <div className="space-y-8">
          
          {/* Bank Accounts Section */}
          <div>
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <span className="p-1.5 rounded-lg bg-[#edf4fe] border border-[#cfe0fb]"><img src="/icons_3d/liquid.png" alt="" className="w-4 h-4 object-contain" /></span>
              <h3 className="font-bold text-sm text-[#111827]">Bank Accounts & Wallets</h3>
              <span className="text-xs text-[#64748b] font-normal">({filteredBanks.length})</span>
              <span className="text-xs text-[#64748b] ml-1 font-medium">• Total: {formatCurrency(totalLiquid)}</span>
            </div>
            {filteredBanks.length === 0 ? (
              renderEmptyState("Bank Accounts", "savings")
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {filteredBanks.map(renderBankCard)}
              </div>
            )}
          </div>

          {/* Credit Cards & Pay Later Section */}
          <div>
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <span className="p-1.5 rounded-lg bg-[#fdeeee] border border-[#f6c5c5]"><img src="/icons_3d/debt.png" alt="" className="w-4 h-4 object-contain" /></span>
              <h3 className="font-bold text-sm text-[#111827]">Credit Cards & Pay Later</h3>
              <span className="text-xs text-[#64748b] font-normal">({filteredCredit.length})</span>
              <span className="text-xs text-[#d97706] ml-1 font-medium">• Outstanding: {formatCurrency(totalCreditDebt)}</span>
              {totalCreditLimit > 0 && (
                <span className={`text-xs ml-1 font-medium ${
                  totalCreditUtilization > 70 
                    ? 'text-[#f0444f]' 
                    : totalCreditUtilization > 30 
                    ? 'text-[#d97706]' 
                    : 'text-[#12b76a]'
                }`}>
                  • Utilization: {totalCreditUtilization.toFixed(0)}% ({formatCurrency(totalCreditDebt)} / {formatCurrency(totalCreditLimit)})
                </span>
              )}
            </div>
            {filteredCredit.length === 0 ? (
              renderEmptyState("Credit Cards", "loan")
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {filteredCredit.map(renderCreditCard)}
              </div>
            )}
          </div>

          {/* Investments Section */}
          <div>
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <span className="p-1.5 rounded-lg bg-[#f3edfe] border border-[#ddd0fb]"><img src="/icons_3d/invested.png" alt="" className="w-4 h-4 object-contain" /></span>
              <h3 className="font-bold text-sm text-[#111827]">Investments & Wealth</h3>
              <span className="text-xs text-[#64748b] font-normal">({filteredInvestments.length})</span>
              <span className="text-xs text-[#7c3aed] ml-1 font-medium">• Total: {formatCurrency(totalInvested)}</span>
            </div>
            {filteredInvestments.length === 0 ? (
              renderEmptyState("Investments", "investment")
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {filteredInvestments.map(renderInvestmentCard)}
              </div>
            )}
          </div>

          {/* Friends & Split Section */}
          <div>
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <span className="p-1.5 rounded-lg bg-[#fdeeee] border border-[#f6c5c5]"><img src="/icons_3d/friends.png" alt="" className="w-4 h-4 object-contain" /></span>
              <h3 className="font-bold text-sm text-[#111827]">Friends & Split Settlements</h3>
              <span className="text-xs text-[#64748b] font-normal">({filteredFriends.length})</span>
              <span className={`text-xs ml-1 font-medium ${netFriendBalance >= 0 ? 'text-[#12b76a]' : 'text-[#f0444f]'}`}>
                • Net: {formatCurrency(netFriendBalance)}
              </span>
            </div>
            {filteredFriends.length === 0 ? (
              renderEmptyState("Friends", "borrower")
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {filteredFriends.map(renderFriendCard)}
              </div>
            )}
          </div>

          {/* Companies & Income Section */}
          <div>
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <span className="p-1.5 rounded-lg bg-[#f3edfe] border border-[#ddd0fb]"><img src="/icons_3d/company.png" alt="" className="w-4 h-4 object-contain" /></span>
              <h3 className="font-bold text-sm text-[#111827]">Companies & Employers</h3>
              <span className="text-xs text-[#64748b] font-normal">({filteredCompanies.length})</span>
              <span className="text-xs text-[#7c3aed] ml-1 font-medium">• Salary: {formatCurrency(totalExpectedSalary)}/mo</span>
            </div>
            {filteredCompanies.length === 0 ? (
              renderEmptyState("Companies", "company")
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {filteredCompanies.map(renderCompanyCard)}
              </div>
            )}
          </div>

        </div>
      )}

      {/* 4B. DEDICATED "BANK ACCOUNTS" TAB */}
      {activeTab === "bank" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#111827]">All Bank Accounts & Wallets ({filteredBanks.length})</h3>
            <span className="text-xs text-[#64748b]">Click any account to transfer, log transaction or edit details</span>
          </div>
          {filteredBanks.length === 0 ? (
            renderEmptyState("Bank Accounts", "savings")
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {filteredBanks.map(renderBankCard)}
            </div>
          )}
        </div>
      )}

      {/* 4C. DEDICATED "CREDIT & PAY LATER" TAB */}
      {activeTab === "credit" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-[#111827]">Credit Cards & Pay Later Accounts ({filteredCredit.length})</h3>
              <span className="text-xs text-[#d97706] font-medium">• Outstanding: {formatCurrency(totalCreditDebt)}</span>
              {totalCreditLimit > 0 && (
                <span className={`text-xs font-medium ${
                  totalCreditUtilization > 70 
                    ? 'text-[#f0444f]' 
                    : totalCreditUtilization > 30 
                    ? 'text-[#d97706]' 
                    : 'text-[#12b76a]'
                }`}>
                  • Utilization: {totalCreditUtilization.toFixed(0)}% ({formatCurrency(totalCreditDebt)} / {formatCurrency(totalCreditLimit)})
                </span>
              )}
            </div>
            <span className="text-xs text-[#64748b]">Keep utilization under 30% for healthy credit scoring</span>
          </div>
          {filteredCredit.length === 0 ? (
            renderEmptyState("Credit Cards", "loan")
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {filteredCredit.map(renderCreditCard)}
            </div>
          )}
        </div>
      )}

      {/* 4D. DEDICATED "INVESTMENTS" TAB WITH SUB-FILTERS */}
      {activeTab === "investment" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: "all", label: `All (${investmentAccounts.length})` },
                { id: "equity", label: "Equity & Mutual Funds" },
                { id: "fd", label: "Fixed Deposits" },
                { id: "debt", label: "Debt" },
                { id: "commodities", label: "Gold & Commodities" },
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setInvestmentFilter(f.id)}
                  className={`text-xs px-2.5 py-1 rounded-lg transition-colors font-medium ${
                    investmentFilter === f.id 
                      ? 'bg-[#242f40] text-[#2563eb] border border-[#3b4c66]' 
                      : 'bg-white text-[#64748b] hover:text-[#d0d6d2] border border-[#23292e]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-[#64748b]">{filteredInvestments.length} holdings listed</span>
          </div>

          {filteredInvestments.length === 0 ? (
            renderEmptyState("Investments", "investment")
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {filteredInvestments.map(renderInvestmentCard)}
            </div>
          )}
        </div>
      )}

      {/* 4E. DEDICATED "FRIENDS & SPLIT" TAB WITH SUB-FILTERS */}
      {activeTab === "friend" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {[
                { id: "all", label: `All (${friendAccounts.length})` },
                { id: "owed", label: `Owed to You (${friendAccounts.filter(a => a.balance > 0).length})` },
                { id: "owe", label: `You Owe (${friendAccounts.filter(a => a.balance < 0).length})` },
                { id: "settled", label: `Settled (${friendAccounts.filter(a => a.balance === 0).length})` },
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setFriendFilter(f.id)}
                  className={`text-xs px-2.5 py-1 rounded-lg transition-colors font-medium ${
                    friendFilter === f.id 
                      ? 'bg-[#31202c] text-[#f44174] border border-[#523348]' 
                      : 'bg-white text-[#64748b] hover:text-[#d0d6d2] border border-[#23292e]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-[#64748b]">{filteredFriends.length} contacts</span>
          </div>

          {filteredFriends.length === 0 ? (
            renderEmptyState("Friends", "borrower")
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {filteredFriends.map(renderFriendCard)}
            </div>
          )}
        </div>
      )}

      {/* 4F. DEDICATED "COMPANIES & INCOME" TAB */}
      {activeTab === "company" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#111827]">Employers & Salary Accounts ({filteredCompanies.length})</h3>
            <span className="text-xs text-[#64748b]">Tracks salary income receipts and monthly compensation</span>
          </div>
          {filteredCompanies.length === 0 ? (
            renderEmptyState("Companies", "company")
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {filteredCompanies.map(renderCompanyCard)}
            </div>
          )}
        </div>
      )}

    </div>
  );
}
