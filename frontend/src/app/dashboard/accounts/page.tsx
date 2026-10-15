<<<<<<< HEAD
"use client";

import React, { useState } from "react";
import useSWR, { mutate } from "swr";
import fetcher from "@/lib/fetcher";
import { AccountDialog } from "@/components/AccountDialog";
import { getAccountLogo } from "@/lib/utils";
import { Wallet, Plus, Building2, CreditCard, TrendingUp, Users, Briefcase } from "lucide-react";

export default function AccountsPage() {
  const { data: summary, isLoading: isSummaryLoading } = useSWR("/finance/summary", fetcher);
  const { data: accountsData, isLoading: isAccountsLoading } = useSWR("/accounts", fetcher);
  const { data: recurring } = useSWR("/recurring", fetcher);
  const { data: transactions } = useSWR("/transactions", fetcher);
  const { data: user } = useSWR("/users/me", fetcher);

  const [activeFilter, setActiveFilter] = useState<string>("all");

  const accounts = summary?.accounts || accountsData || [];
=======
/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState, useMemo, useCallback, useRef, useEffect } from "react";
import useSWR, { mutate } from "swr";
import fetcher from "@/lib/fetcher";
import { getAccountLogo } from "@/lib/utils";
import { AccountDialog } from "@/components/AccountDialog";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { 
  Landmark, 
  CreditCard, 
  TrendingUp, 
  Users, 
  Building2, 
  Wallet, 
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
>>>>>>> f0cd930 (feat: update global styles to use 'Outfit' font and adjust layout)

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
<<<<<<< HEAD
      currency: user?.currency || "INR",
    }).format(amount);
  };

  const refreshData = () => {
    mutate("/accounts");
    mutate("/finance/summary");
    mutate("/recurring");
  };

  if (isSummaryLoading && isAccountsLoading) {
    return <div className="p-8 text-[#8d9590]">Loading accounts...</div>;
  }

  const bankAccounts = accounts.filter((a: any) => ['savings', 'cash'].includes(a.type));
  const creditAccounts = accounts.filter((a: any) => a.type === 'loan');
  const investmentAccounts = accounts.filter((a: any) => a.type === 'investment');
  const friendAccounts = accounts.filter((a: any) => a.type === 'borrower');
  const companyAccounts = accounts.filter((a: any) => a.type === 'company');



  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-[#a8ff2b]/10 text-[#a8ff2b]">
              <Wallet className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-white">Accounts</h1>
          </div>
          <p className="text-sm text-[#8d9590] mt-1">
            Manage your bank accounts, credit cards, investments, and contacts
          </p>
        </div>

        <AccountDialog mode="add" onSuccess={refreshData} accounts={accounts}>
          <button className="flex items-center justify-center gap-2 px-4 py-2 bg-[#a8ff2b] text-[#0a0a0a] font-medium text-sm rounded-lg hover:bg-[#96ea22] transition-colors shadow-sm">
            <Plus className="w-4 h-4" /> Add Account
          </button>
        </AccountDialog>
      </div>



      {/* Main Accounts Card */}
      <section className="card accounts">
        <div className="sectionhead">
          <div className="sectitle">
            <span className="sectionicon">▥</span>
            All Accounts
            <span className="pill">Total Balance: {formatCurrency(summary?.liquid_balance ?? 0)}</span>
          </div>

          <div className="filters flex flex-wrap gap-1.5">
            <button 
              className={`filter ${activeFilter === 'all' ? 'active' : ''}`}
              onClick={() => setActiveFilter('all')}
            >
              All ({accounts.length})
            </button>
            <button 
              className={`filter ${activeFilter === 'bank' ? 'active' : ''}`}
              onClick={() => setActiveFilter('bank')}
            >
              Banks ({bankAccounts.length})
            </button>
            <button 
              className={`filter ${activeFilter === 'credit' ? 'active' : ''}`}
              onClick={() => setActiveFilter('credit')}
            >
              Credit ({creditAccounts.length})
            </button>
            <button 
              className={`filter ${activeFilter === 'investment' ? 'active' : ''}`}
              onClick={() => setActiveFilter('investment')}
            >
              Investments ({investmentAccounts.length})
            </button>
            <button 
              className={`filter ${activeFilter === 'borrower' ? 'active' : ''}`}
              onClick={() => setActiveFilter('borrower')}
            >
              Friends ({friendAccounts.length})
            </button>
            <button 
              className={`filter ${activeFilter === 'company' ? 'active' : ''}`}
              onClick={() => setActiveFilter('company')}
            >
              Companies ({companyAccounts.length})
            </button>
            
            <AccountDialog mode="add" onSuccess={refreshData} accounts={accounts}>
              <span className="manage cursor-pointer inline-block ml-auto">＋ Manage Accounts ›</span>
            </AccountDialog>
          </div>
        </div>

        <div className="accountcols" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {/* Bank Accounts */}
          {(activeFilter === 'all' || activeFilter === 'bank') && (
            <div style={{ gridColumn: activeFilter === 'bank' ? 'span 4' : 'span 1' }}>
              <div className="subhead">
                <span className="subicon">▥</span>Bank Accounts ({bankAccounts.length})
              </div>
              <div className="accountlist">
                {bankAccounts.length === 0 && <div className="text-xs text-muted-foreground p-3">No bank accounts added</div>}
                {bankAccounts.map((acc: any) => (
                  <AccountDialog key={acc.id} mode="edit" account={acc} accounts={accounts} recurring={recurring} onSuccess={refreshData}>
                    <div className="account" style={{ cursor: 'pointer' }}>
                      <div className={`accountlogo ${getAccountLogo(acc.name) ? 'has-logo' : ''}`} style={getAccountLogo(acc.name) ? undefined : { background: '#fff0ee', color: '#d31e25' }}>
                        {getAccountLogo(acc.name) ? <img src={getAccountLogo(acc.name)!} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : '●'}
                      </div>
                      <div>
                        <div className="accountname">{acc.name}</div>
                        <div className="accounttype">{acc.type} Account</div>
                      </div>
                      <div className="accountamount">{formatCurrency(acc.balance)} ›</div>
                    </div>
                  </AccountDialog>
                ))}
              </div>
            </div>
          )}

          {/* Credit Cards & Pay Later */}
          {(activeFilter === 'all' || activeFilter === 'credit') && (
            <div style={{ gridColumn: activeFilter === 'credit' ? 'span 4' : 'span 1' }}>
              <div className="subhead">
                <span style={{ color: '#e99b13' }}>▤</span>Credit Cards & Pay Later ({creditAccounts.length})
              </div>
              <div className="accountlist">
                {creditAccounts.length === 0 && <div className="text-xs text-muted-foreground p-3">No credit accounts added</div>}
                {creditAccounts.map((acc: any) => (
                  <AccountDialog key={acc.id} mode="edit" account={acc} accounts={accounts} recurring={recurring} onSuccess={refreshData}>
                    <div className="account" style={{ cursor: 'pointer' }}>
                      <div className={`accountlogo ${getAccountLogo(acc.name) ? 'has-logo' : ''}`}>
                        {getAccountLogo(acc.name) ? <img src={getAccountLogo(acc.name)!} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : '●'}
                      </div>
                      <div>
                        <div className="accountname">{acc.name}</div>
                        <div className="accounttype">Outstanding</div>
                      </div>
                      <div className="accountamount text-orange-500">
                        {formatCurrency(Math.abs(acc.balance))}
                        {acc.credit_limit && <div className="accountlimit">{formatCurrency(acc.credit_limit)} limit</div>}
                      </div>
                      <span>›</span>
                    </div>
                  </AccountDialog>
                ))}
              </div>
            </div>
          )}

          {/* Investments */}
          {(activeFilter === 'all' || activeFilter === 'investment') && (
            <div style={{ gridColumn: activeFilter === 'investment' ? 'span 4' : 'span 2' }}>
              <div className="subhead">
                <span style={{ color: '#4187f4' }}>⌁</span>Investments ({investmentAccounts.length})
              </div>
              <div className="accountcols" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '7px', marginTop: 0 }}>
                {investmentAccounts.length === 0 && <div className="text-xs text-muted-foreground p-3">No investments added</div>}
                {investmentAccounts.map((acc: any) => (
                  <AccountDialog key={acc.id} mode="edit" account={acc} accounts={accounts} recurring={recurring} onSuccess={refreshData}>
                    <div className="account" style={{ cursor: 'pointer' }}>
                      <div className={`accountlogo ${getAccountLogo(acc.name) ? 'has-logo' : ''}`} style={getAccountLogo(acc.name) ? undefined : { background: '#e9efff', color: '#3c76e8' }}>
                        {getAccountLogo(acc.name) ? <img src={getAccountLogo(acc.name)!} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : '●'}
                      </div>
                      <div>
                        <div className="accountname">{acc.name}</div>
                        <div className="accounttype">{acc.asset_subclass || 'Investment'}</div>
                      </div>
                      <div className="accountamount">{formatCurrency(acc.balance)} ›</div>
                    </div>
                  </AccountDialog>
                ))}
              </div>
            </div>
          )}

          {/* Friends / Borrowers */}
          {(activeFilter === 'all' || activeFilter === 'borrower') && (
            <div style={{ gridColumn: activeFilter === 'borrower' ? 'span 4' : 'span 2' }}>
              <div className="subhead">
                <span style={{ color: '#f44174' }}>⚇</span>Friends ({friendAccounts.length})
              </div>
              <div className="accountcols" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '7px', marginTop: 0 }}>
                {friendAccounts.length === 0 && <div className="text-xs text-muted-foreground p-3">No friends added</div>}
                {friendAccounts.map((acc: any) => (
                  <AccountDialog key={acc.id} mode="edit" account={acc} accounts={accounts} recurring={recurring} onSuccess={refreshData}>
                    <div className="account" style={{ cursor: 'pointer' }}>
                      <div className="accountlogo" style={{ background: '#fce8ef', color: '#f44174' }}>●</div>
                      <div>
                        <div className="accountname">{acc.name}</div>
                        <div className="accounttype">Borrower</div>
                      </div>
                      <div className={`accountamount ${acc.balance < 0 ? 'text-red-500' : 'text-green-500'}`}>
                        {formatCurrency(Math.abs(acc.balance))} {acc.balance < 0 ? 'Owed' : ''} ›
                      </div>
                    </div>
                  </AccountDialog>
                ))}
              </div>
            </div>
          )}

          {/* Companies */}
          {(activeFilter === 'all' || activeFilter === 'company') && (
            <div style={{ gridColumn: activeFilter === 'company' ? 'span 4' : 'span 2' }}>
              <div className="subhead">
                <span style={{ color: '#8b5cf6' }}>🏢</span>Companies ({companyAccounts.length})
              </div>
              <div className="accountcols" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '7px', marginTop: 0 }}>
                {companyAccounts.length === 0 && <div className="text-xs text-muted-foreground p-3">No companies added</div>}
                {companyAccounts.map((acc: any) => {
                  const totalReceived = transactions?.reduce((sum: number, tx: any) => {
                    if (tx.to_account_id === acc.id && tx.type === 'income') {
                      return sum + tx.amount;
                    }
                    return sum;
                  }, 0) || 0;

                  return (
                    <AccountDialog key={acc.id} mode="edit" account={acc} accounts={accounts} recurring={recurring} onSuccess={refreshData}>
                      <div className="account" style={{ cursor: 'pointer' }}>
                        <div className="accountlogo" style={{ background: '#f3e8ff', color: '#8b5cf6' }}>●</div>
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
          )}
        </div>
      </section>
=======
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
    { id: "all" as TabType, label: "All Accounts", icon: Wallet, count: accounts.length },
    { id: "bank" as TabType, label: "Bank Accounts", icon: Landmark, count: bankAccounts.length },
    { id: "credit" as TabType, label: "Credit & Pay Later", icon: CreditCard, count: creditAccounts.length },
    { id: "investment" as TabType, label: "Investments", icon: TrendingUp, count: investmentAccounts.length },
    { id: "friend" as TabType, label: "Friends & Split", icon: Users, count: friendAccounts.length },
    { id: "company" as TabType, label: "Companies", icon: Building2, count: companyAccounts.length },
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
    return <div className="p-8 text-[#8d9590]">Loading accounts...</div>;
  }

  /* ---------------- CARD RENDERERS ---------------- */

  const renderBankCard = (acc: Account) => {
    const logo = getAccountLogo(acc.name);
    return (
      <AccountDialog 
        key={acc.id} 
        mode="edit" 
        account={acc} 
        accounts={accounts} 
        recurring={recurring} 
        onSuccess={() => { mutate('/accounts'); mutate('/finance/summary'); mutate('/recurring'); }}
      >
        <div className="group bg-[#15191d] hover:bg-[#1a2025] border border-[#262c31] hover:border-[#38434c] rounded-xl p-4 transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-sm hover:shadow-md overflow-hidden">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center p-1.5 shrink-0 ${logo ? 'bg-white' : 'bg-[#252c28] text-[#b7ff45] border border-[#37443a]'}`}>
                {logo ? <img src={logo} alt="" className="w-full h-full object-contain" /> : <Landmark className="w-5 h-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-semibold text-sm text-[#f1f4f1] group-hover:text-white leading-snug break-words">{acc.name}</h4>
                <p className="text-[11px] text-[#8d9590] capitalize mt-0.5">{acc.type} Account</p>
              </div>
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#1e252a] text-[#8d9590] border border-[#2d363d] shrink-0 whitespace-nowrap">Liquid</span>
          </div>

          <div className="mt-5 pt-3 border-t border-[#22282d] flex items-end justify-between">
            <div>
              <span className="text-[10px] text-[#8d9590] block uppercase tracking-wider font-semibold">Available Balance</span>
              <span className="text-xl font-bold text-[#f4f6f2] tracking-tight">{formatCurrency(acc.balance)}</span>
            </div>
            <span className="text-xs text-[#8d9590] group-hover:text-[#b7ff45] transition-colors flex items-center gap-1 font-medium">
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </AccountDialog>
    );
  };

  const renderCreditCard = (acc: Account) => {
    const logo = getAccountLogo(acc.name);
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
        <div className="group bg-[#15191d] hover:bg-[#1a2025] border border-[#262c31] hover:border-[#38434c] rounded-xl p-4 transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-sm hover:shadow-md overflow-hidden">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center p-1.5 shrink-0 ${logo ? 'bg-white' : 'bg-[#312520] text-[#f2a51a] border border-[#48352b]'}`}>
                {logo ? <img src={logo} alt="" className="w-full h-full object-contain" /> : <CreditCard className="w-5 h-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-semibold text-sm text-[#f1f4f1] group-hover:text-white leading-snug break-words">{acc.name}</h4>
                <p className="text-[11px] text-[#8d9590] mt-0.5">Credit & Pay Later</p>
              </div>
            </div>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 whitespace-nowrap ${
              utilization > 70 
                ? 'bg-[#331c1e] text-[#f0444f] border-[#4a2427]' 
                : utilization > 30 
                ? 'bg-[#32261a] text-[#f2a51a] border-[#4b3724]' 
                : 'bg-[#1b2a22] text-[#12b76a] border-[#294234]'
            }`}>
              {utilization.toFixed(0)}% Utilized
            </span>
          </div>

          {/* Utilization bar */}
          <div className="mt-4">
            <div className="flex justify-between items-center text-[10px] text-[#8d9590] mb-1.5">
              <span>Outstanding: <b className="text-[#f2a51a] font-semibold">{formatCurrency(balance)}</b></span>
              <span>Limit: <b>{formatCurrency(limit)}</b></span>
            </div>
            <div className="w-full h-1.5 bg-[#20262b] rounded-full overflow-hidden">
              <div 
                className={`h-full rounded-full transition-all duration-300 ${
                  utilization > 70 ? 'bg-[#f0444f]' : utilization > 30 ? 'bg-[#f2a51a]' : 'bg-[#12b76a]'
                }`}
                style={{ width: `${Math.min(utilization, 100)}%` }}
              />
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#22282d] flex items-center justify-between text-xs">
            <span className="text-[#8d9590] text-[11px]">
              Available: <b className="text-[#d7ddd8] font-medium">{formatCurrency(available)}</b>
            </span>
            <span className="text-[#8d9590] group-hover:text-[#f2a51a] transition-colors flex items-center gap-1 font-medium">
              Pay Bill <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </AccountDialog>
    );
  };

  const renderInvestmentCard = (acc: Account) => {
    const logo = getAccountLogo(acc.name);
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
        <div className="group bg-[#15191d] hover:bg-[#1a2025] border border-[#262c31] hover:border-[#38434c] rounded-xl p-4 transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-sm hover:shadow-md overflow-hidden">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center p-1.5 shrink-0 ${logo ? 'bg-white' : 'bg-[#1e2638] text-[#3985f5] border border-[#2b3a56]'}`}>
                {logo ? <img src={logo} alt="" className="w-full h-full object-contain" /> : <TrendingUp className="w-5 h-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-semibold text-sm text-[#f1f4f1] group-hover:text-white leading-snug break-words" title={acc.name}>{acc.name}</h4>
                <p className="text-[11px] text-[#8d9590] mt-0.5">{acc.asset_subclass || acc.asset_class || 'Investment'}</p>
              </div>
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#1b2433] text-[#70a7ff] border border-[#2a3852] shrink-0 whitespace-nowrap">
              {acc.asset_subclass || 'Growth'}
            </span>
          </div>

          {/* Special metadata: FD or SIP */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {acc.asset_subclass === 'FD' && acc.interest_rate && (
              <span className="text-[10px] bg-[#1d2d24] text-[#12b76a] border border-[#2b4435] px-2 py-0.5 rounded-md font-medium">
                {acc.interest_rate}% p.a. Return
              </span>
            )}
            {acc.asset_subclass === 'FD' && acc.maturity_date && (
              <span className="text-[10px] bg-[#22282d] text-[#a0a8a3] border border-[#2e373e] px-2 py-0.5 rounded-md">
                Matures {format(new Date(acc.maturity_date), 'MMM yyyy')}
              </span>
            )}
            {sip && (
              <span className="text-[10px] bg-[#2a223a] text-[#b48dff] border border-[#403359] px-2 py-0.5 rounded-md font-medium">
                SIP: {formatCurrency(sip.amount)}/mo
              </span>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-[#22282d] flex items-end justify-between">
            <div>
              <span className="text-[10px] text-[#8d9590] block uppercase tracking-wider font-semibold">Holding Value</span>
              <span className="text-xl font-bold text-[#70a7ff] tracking-tight">{formatCurrency(acc.balance)}</span>
            </div>
            <span className="text-xs text-[#8d9590] group-hover:text-[#70a7ff] transition-colors flex items-center gap-1 font-medium">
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
        <div className="group bg-[#15191d] hover:bg-[#1a2025] border border-[#262c31] hover:border-[#38434c] rounded-xl p-4 transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-sm hover:shadow-md overflow-hidden">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#2a2028] text-[#f44174] border border-[#46313f] flex items-center justify-center font-bold text-sm shrink-0">
                {acc.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-semibold text-sm text-[#f1f4f1] group-hover:text-white leading-snug break-words">{acc.name}</h4>
                <p className="text-[11px] text-[#8d9590] mt-0.5">Friend & Split</p>
              </div>
            </div>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 whitespace-nowrap ${
              isOwed 
                ? 'bg-[#1b2a22] text-[#12b76a] border-[#294234]' 
                : isYouOwe 
                ? 'bg-[#331c1e] text-[#f0444f] border-[#4a2427]' 
                : 'bg-[#1f252a] text-[#8d9590] border-[#2d363d]'
            }`}>
              {isOwed ? 'Owed to you' : isYouOwe ? 'You owe' : 'Settled'}
            </span>
          </div>

          <div className="mt-5 pt-3 border-t border-[#22282d] flex items-end justify-between">
            <div>
              <span className="text-[10px] text-[#8d9590] block uppercase tracking-wider font-semibold">
                {isOwed ? 'To Receive' : isYouOwe ? 'To Pay' : 'Balance'}
              </span>
              <span className={`text-xl font-bold tracking-tight ${
                isOwed ? 'text-[#12b76a]' : isYouOwe ? 'text-[#f0444f]' : 'text-[#8d9590]'
              }`}>
                {formatCurrency(Math.abs(acc.balance))}
              </span>
            </div>
            <span className="text-xs text-[#8d9590] group-hover:text-[#f44174] transition-colors flex items-center gap-1 font-medium">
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
        <div className="group bg-[#15191d] hover:bg-[#1a2025] border border-[#262c31] hover:border-[#38434c] rounded-xl p-4 transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-sm hover:shadow-md overflow-hidden">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#262038] text-[#a855f7] border border-[#3e3258] flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-semibold text-sm text-[#f1f4f1] group-hover:text-white leading-snug break-words">{acc.name}</h4>
                <p className="text-[11px] text-[#8d9590] mt-0.5">Employer / Client</p>
              </div>
            </div>
            {acc.salary_amount ? (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#251e36] text-[#c084fc] border border-[#3e2e5b] shrink-0 whitespace-nowrap">
                Monthly Salary
              </span>
            ) : null}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 bg-[#1b2024] p-2.5 rounded-lg border border-[#272e35]">
            <div>
              <span className="text-[10px] text-[#8d9590] block">Expected Salary</span>
              <span className="text-sm font-bold text-[#f1f4f1]">
                {acc.salary_amount ? `${formatCurrency(acc.salary_amount)}/mo` : 'Variable'}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-[#8d9590] block">Total Received</span>
              <span className={`text-sm font-bold ${totalReceived > 0 ? 'text-[#12b76a]' : 'text-[#8d9590]'}`}>
                {totalReceived > 0 ? `+${formatCurrency(totalReceived)}` : '₹0.00'}
              </span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#22282d] flex items-center justify-between text-xs">
            <span className="text-[#8d9590] text-[11px]">Active Income Source</span>
            <span className="text-[#8d9590] group-hover:text-[#a855f7] transition-colors flex items-center gap-1 font-medium">
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </AccountDialog>
    );
  };

  /* ---------------- EMPTY STATE ---------------- */
  const renderEmptyState = (categoryName: string, type: string) => (
    <div className="py-16 text-center border border-dashed border-[#2b333a] rounded-2xl bg-[#14181c]/50 p-8 flex flex-col items-center justify-center">
      <div className="w-12 h-12 rounded-full bg-[#1e252b] border border-[#2d373f] flex items-center justify-center text-[#8d9590] mb-3">
        <Wallet className="w-6 h-6" />
      </div>
      <h3 className="text-base font-semibold text-[#f4f6f2] mb-1">No {categoryName} found</h3>
      <p className="text-xs text-[#8d9590] max-w-sm mb-4">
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
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-5 pb-3.5 sm:pb-5 border-b border-[#1f262b]">
        {/* Left: Branding, Title & Context */}
        <div className="flex items-start sm:items-center gap-3 sm:gap-4">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#1a2127] to-[#12161a] border border-[#2a343d] flex items-center justify-center text-[#b7ff45] shadow-[0_0_20px_rgba(183,255,69,0.08)] shrink-0">
            <Wallet className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-0.5 sm:mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8d9590]">Portfolio & Assets</span>
              <span className="text-[#36413a]">•</span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#b7ff45] bg-[#17241b] border border-[#263c26] px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-[#b7ff45] animate-pulse" />
                {accounts.length} Active Accounts
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-[#f4f6f2]">
              Accounts
            </h1>
            <p className="text-xs sm:text-sm text-[#8d9590] mt-0.5 max-w-xl leading-relaxed">
              Manage bank balances, credit lines, investment holdings, split settlements, and employers.
            </p>
          </div>
        </div>

        {/* Right: Search & Add Account */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 w-full md:w-auto pt-1 md:pt-0">
          {/* Instant Search Bar */}
          <div className="relative group w-full sm:w-auto">
            <Search className="w-4 h-4 text-[#8d9590] group-focus-within:text-[#b7ff45] absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors pointer-events-none" />
            <input 
              ref={searchInputRef}
              type="text" 
              placeholder="Search accounts..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9.5 sm:h-10 w-full sm:w-[240px] md:w-[280px] pl-10 pr-14 bg-[#14181c] border border-[#273037] hover:border-[#38444e] focus:border-[#b7ff45]/70 focus:ring-2 focus:ring-[#b7ff45]/15 rounded-xl text-xs sm:text-sm text-[#f4f6f2] placeholder-[#6e7671] outline-none transition-all shadow-inner"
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
            <Button className="primary !bg-[#b7ff45] hover:!bg-[#c8ff5e] !text-[#10130f] !border-[#b7ff45] h-9.5 sm:h-10 px-4 rounded-xl font-bold !text-[13px] sm:!text-[15px] border-0 shadow-[0_2px_14px_rgba(183,255,69,0.3)] hover:shadow-[0_4px_22px_rgba(183,255,69,0.45)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto">
              <Plus className="w-4.5 h-4.5 stroke-[2.5]" />
              <span className="font-bold tracking-tight">Add Account</span>
            </Button>
          </AccountDialog>
        </div>
      </div>

      {/* 2. CATEGORY TABS STRIP */}
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-1 border-b border-[#1f262b] pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all shrink-0 cursor-pointer ${
                isActive 
                  ? 'bg-[#1e2820] text-[#b7ff45] border border-[#2f432d] shadow-sm font-semibold' 
                  : 'text-[#8d9590] hover:text-[#e2e7e3] hover:bg-[#15191d] border border-transparent'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#b7ff45]' : 'text-[#8d9590]'}`} />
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

      {/* SEARCH ACTIVE FEEDBACK */}
      {searchQuery && (
        <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#14181c] border border-[#262e35] text-xs">
          <div className="flex items-center gap-2 text-[#8d9590]">
            <Search className="w-3.5 h-3.5 text-[#b7ff45]" />
            <span>Filtering accounts by &ldquo;<span className="text-[#f4f6f2] font-semibold">{searchQuery}</span>&rdquo;</span>
          </div>
          <button 
            onClick={() => setSearchQuery("")} 
            className="text-[#8d9590] hover:text-[#b7ff45] font-medium flex items-center gap-1 transition-colors cursor-pointer"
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
              <span className="p-1.5 rounded-lg bg-[#1a251e] text-[#12b76a]"><Landmark className="w-4 h-4" /></span>
              <h3 className="font-bold text-sm text-[#f4f6f2]">Bank Accounts & Wallets</h3>
              <span className="text-xs text-[#8d9590] font-normal">({filteredBanks.length})</span>
              <span className="text-xs text-[#8d9590] ml-1 font-medium">• Total: {formatCurrency(totalLiquid)}</span>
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
              <span className="p-1.5 rounded-lg bg-[#2a2018] text-[#f2a51a]"><CreditCard className="w-4 h-4" /></span>
              <h3 className="font-bold text-sm text-[#f4f6f2]">Credit Cards & Pay Later</h3>
              <span className="text-xs text-[#8d9590] font-normal">({filteredCredit.length})</span>
              <span className="text-xs text-[#f2a51a] ml-1 font-medium">• Outstanding: {formatCurrency(totalCreditDebt)}</span>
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
              <span className="p-1.5 rounded-lg bg-[#182335] text-[#70a7ff]"><TrendingUp className="w-4 h-4" /></span>
              <h3 className="font-bold text-sm text-[#f4f6f2]">Investments & Wealth</h3>
              <span className="text-xs text-[#8d9590] font-normal">({filteredInvestments.length})</span>
              <span className="text-xs text-[#70a7ff] ml-1 font-medium">• Total: {formatCurrency(totalInvested)}</span>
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
              <span className="p-1.5 rounded-lg bg-[#2a1c27] text-[#f44174]"><Users className="w-4 h-4" /></span>
              <h3 className="font-bold text-sm text-[#f4f6f2]">Friends & Split Settlements</h3>
              <span className="text-xs text-[#8d9590] font-normal">({filteredFriends.length})</span>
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
              <span className="p-1.5 rounded-lg bg-[#221a32] text-[#a855f7]"><Building2 className="w-4 h-4" /></span>
              <h3 className="font-bold text-sm text-[#f4f6f2]">Companies & Employers</h3>
              <span className="text-xs text-[#8d9590] font-normal">({filteredCompanies.length})</span>
              <span className="text-xs text-[#c084fc] ml-1 font-medium">• Salary: {formatCurrency(totalExpectedSalary)}/mo</span>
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
            <h3 className="text-sm font-semibold text-[#f4f6f2]">All Bank Accounts & Wallets ({filteredBanks.length})</h3>
            <span className="text-xs text-[#8d9590]">Click any account to transfer, log transaction or edit details</span>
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
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#f4f6f2]">Credit Cards & Pay Later Accounts ({filteredCredit.length})</h3>
            <span className="text-xs text-[#8d9590]">Keep utilization under 30% for healthy credit scoring</span>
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
                      ? 'bg-[#242f40] text-[#70a7ff] border border-[#3b4c66]' 
                      : 'bg-[#15191d] text-[#8d9590] hover:text-[#d0d6d2] border border-[#23292e]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-[#8d9590]">{filteredInvestments.length} holdings listed</span>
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
                      : 'bg-[#15191d] text-[#8d9590] hover:text-[#d0d6d2] border border-[#23292e]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-[#8d9590]">{filteredFriends.length} contacts</span>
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
            <h3 className="text-sm font-semibold text-[#f4f6f2]">Employers & Salary Accounts ({filteredCompanies.length})</h3>
            <span className="text-xs text-[#8d9590]">Tracks salary income receipts and monthly compensation</span>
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

>>>>>>> f0cd930 (feat: update global styles to use 'Outfit' font and adjust layout)
    </div>
  );
}
