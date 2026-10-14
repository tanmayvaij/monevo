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

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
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
    </div>
  );
}
