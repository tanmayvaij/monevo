"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import api from "@/lib/api";
import useSWR, { mutate } from "swr";
import fetcher from "@/lib/fetcher";
import { Wallet, Landmark, CreditCard, PlusCircle, TrendingUp, Pickaxe, Coins, Building2, Shield, Bitcoin, Edit, Trash2, Users, Briefcase } from "lucide-react";
import { RepayLoanDialog } from "@/components/RepayLoanDialog";
import { AddSalaryDialog } from "@/components/AddSalaryDialog";
import { PayCreditBillDialog } from "@/components/PayCreditBillDialog";
import { format } from "date-fns";

const ASSET_CLASSES: Record<string, string[]> = {
  "Equity": ["Stocks", "ETFs", "ESOPs"],
  "Mutual Funds": ["Equity", "Debt", "Hybrid", "Index", "Commodities"],
  "Fixed Income": ["FD", "RD", "Bonds"],
  "Government": ["PPF", "NPS", "NSC", "SCSS"],
  "Gold": ["Physical", "ETF", "SGB"],
  "Real Estate": ["Property", "REIT"],
  "Alternative": ["Crypto", "P2P", "AIF", "Private Equity"]
};

function getOrdinalSuffix(i: number) {
  const j = i % 10, k = i % 100;
  if (j == 1 && k != 11) return i + "st";
  if (j == 2 && k != 12) return i + "nd";
  if (j == 3 && k != 13) return i + "rd";
  return i + "th";
}

export default function AccountsPage() {
  const { data: summary, isLoading: loadingSummary } = useSWR('/finance/summary', fetcher);
  const { data: user, isLoading: loadingUser } = useSWR('/users/me', fetcher);
  const { data: recurring = [], isLoading: loadingRecurring } = useSWR('/recurring', fetcher);

  const loading = loadingSummary || loadingUser || loadingRecurring;
  const accounts = summary?.accounts || [];
  const currency = user?.currency || "USD";

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency,
    }).format(amount);
  };

  const deleteAccount = async (id: number) => {
    if (!confirm("Are you sure you want to delete this account? All associated transactions will also be permanently deleted.")) return;
    try {
      await api.delete(`/accounts/${id}`);
      mutate('/accounts');
      mutate('/finance/summary');
      mutate('/transactions');
    } catch (err) {
      console.error(err);
      alert("Failed to delete account");
    }
  };


  if (loading) return <div className="p-8">Loading accounts...</div>;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Your Accounts</h1>
          <p className="text-muted-foreground mt-1">Manage your bank accounts, wallets, and credit cards.</p>
        </div>
        <AddAccountDialog onAdd={() => {
          mutate('/accounts');
          mutate('/finance/summary');
          mutate('/recurring');
        }} accounts={accounts} />
      </div>
      
      <div className="space-y-8">
        {accounts.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground border border-dashed rounded-lg bg-secondary/10">
            <Landmark className="h-10 w-10 mx-auto mb-4 opacity-50" />
            <p>You don't have any accounts set up yet.</p>
          </div>
        ) : (
          <>
            {accounts.some((a: any) => ['bank', 'cash'].includes(a.type)) && (
              <div>
                <h2 className="text-lg font-semibold tracking-tight mb-4 flex items-center gap-2">
                  <Landmark className="h-5 w-5 text-emerald-500" /> Bank & Wallets
                </h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {accounts.filter((a: any) => ['bank', 'cash'].includes(a.type)).map((account: any) => (
                    <AccountCard key={account.id} account={account} recurring={recurring} deleteAccount={deleteAccount} accounts={accounts} formatCurrency={formatCurrency} />
                  ))}
                </div>
              </div>
            )}

            {accounts.some((a: any) => a.type === 'credit') && (
              <div>
                <h2 className="text-lg font-semibold tracking-tight mb-4 flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-orange-500" /> Credit Cards & Pay Later
                </h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {accounts.filter((a: any) => a.type === 'credit').map((account: any) => (
                    <AccountCard key={account.id} account={account} recurring={recurring} deleteAccount={deleteAccount} accounts={accounts} formatCurrency={formatCurrency} />
                  ))}
                </div>
              </div>
            )}
            
            {accounts.some((a: any) => a.type === 'investment') && (
              <div>
                <h2 className="text-lg font-semibold tracking-tight mb-4 flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-blue-500" /> Investments
                </h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {accounts.filter((a: any) => a.type === 'investment').map((account: any) => (
                    <AccountCard key={account.id} account={account} recurring={recurring} deleteAccount={deleteAccount} accounts={accounts} formatCurrency={formatCurrency} />
                  ))}
                </div>
              </div>
            )}

            {accounts.some((a: any) => a.type === 'borrower') && (
              <div>
                <h2 className="text-lg font-semibold tracking-tight mb-4 flex items-center gap-2">
                  <Users className="h-5 w-5 text-orange-500" /> Friends
                </h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {accounts.filter((a: any) => a.type === 'borrower').map((account: any) => (
                    <AccountCard key={account.id} account={account} recurring={recurring} deleteAccount={deleteAccount} accounts={accounts} formatCurrency={formatCurrency} />
                  ))}
                </div>
              </div>
            )}

            {accounts.some((a: any) => a.type === 'company') && (
              <div>
                <h2 className="text-lg font-semibold tracking-tight mb-4 flex items-center gap-2">
                  <Briefcase className="h-5 w-5 text-indigo-500" /> Companies
                </h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {accounts.filter((a: any) => a.type === 'company').map((account: any) => (
                    <AccountCard key={account.id} account={account} recurring={recurring} deleteAccount={deleteAccount} accounts={accounts} formatCurrency={formatCurrency} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function AccountCard({ account, recurring, deleteAccount, accounts, formatCurrency }: { account: any, recurring: any[], deleteAccount: (id: number) => void, accounts: any[], formatCurrency: (amt: number) => string }) {
  return (
    <Card className="hover:border-primary/50 transition-colors group">
      <CardHeader className="flex flex-row items-center gap-4 pb-4 relative">
        <div className="p-2 bg-secondary rounded-full">
          {account.type === 'bank' && <Landmark className="h-5 w-5 text-primary" />}
          {account.type === 'cash' && <Wallet className="h-5 w-5 text-emerald-500" />}
          {account.type === 'credit' && <CreditCard className="h-5 w-5 text-orange-500" />}
          {account.type === 'borrower' && <Users className="h-5 w-5 text-purple-500" />}
          {account.type === 'company' && <Briefcase className="h-5 w-5 text-indigo-500" />}
          {account.type === 'investment' && (
            <>
              {account.asset_class === 'Equity' && <TrendingUp className="h-5 w-5 text-blue-500" />}
              {account.asset_class === 'Mutual Funds' && <Pickaxe className="h-5 w-5 text-blue-500" />}
              {account.asset_class === 'Fixed Income' && <Shield className="h-5 w-5 text-blue-500" />}
              {account.asset_class === 'Government' && <Landmark className="h-5 w-5 text-blue-500" />}
              {account.asset_class === 'Gold' && <Coins className="h-5 w-5 text-yellow-500" />}
              {account.asset_class === 'Real Estate' && <Building2 className="h-5 w-5 text-blue-500" />}
              {account.asset_class === 'Alternative' && <Bitcoin className="h-5 w-5 text-orange-500" />}
              {!account.asset_class && <TrendingUp className="h-5 w-5 text-blue-500" />}
            </>
          )}
        </div>
        <div>
          <CardTitle className="text-lg">{account.name}</CardTitle>
          <CardDescription className="capitalize">
            {account.type === 'investment' && account.asset_class 
              ? `${account.asset_class}${account.asset_subclass ? ` • ${account.asset_subclass}` : ''}`
              : account.type === 'borrower' ? 'Friend / Contact' : account.type}
          </CardDescription>
        </div>
        
        <div className="flex-1" />
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <EditAccountDialog account={account} onEdit={() => {
              mutate('/accounts');
              mutate('/finance/summary');
              mutate('/recurring');
            }} accounts={accounts} />
            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => deleteAccount(account.id)}>
              <Trash2 className="h-4 w-4" />
            </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold">
          {formatCurrency(account.type === 'company' ? (account.total_income_given || 0) : account.balance)}
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          {account.type === 'company' ? 'Total Received' : (account.type === 'borrower' ? 'Amount Owed to You' : 'Current Balance')}
        </p>
        
        {account.type === 'credit' && account.credit_limit ? (
          <div className="mt-3 text-xs text-muted-foreground bg-secondary/30 p-2 rounded-md">
            <div className="flex justify-between mb-1">
              <span>Available Credit:</span>
              <span className="font-semibold text-foreground">{formatCurrency(account.credit_limit + account.balance)}</span>
            </div>
            <div className="flex justify-between">
              <span>Total Limit:</span>
              <span>{formatCurrency(account.credit_limit)}</span>
            </div>
          </div>
        ) : null}

        {account.type === 'investment' && account.asset_subclass === 'FD' && (account.interest_rate || account.maturity_date) ? (
          <div className="mt-3 text-xs text-muted-foreground bg-secondary/30 p-2 rounded-md">
            {account.interest_rate && (
              <div className="flex justify-between mb-1">
                <span>Interest Rate:</span>
                <span className="font-semibold text-emerald-500">{account.interest_rate}% p.a.</span>
              </div>
            )}
            {account.maturity_date && (
              <div className="flex justify-between">
                <span>Maturity:</span>
                <span className="font-semibold text-foreground">{new Date(account.maturity_date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
              </div>
            )}
          </div>
        ) : null}



        {(() => {
          const sip = recurring.find((r: any) => r.to_account_id === account.id && r.is_active && r.type === 'investment');
          if (!sip) return null;
          const sipDay = new Date(sip.next_run_date).getDate();
          return (
            <div className="mt-3 inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold bg-secondary text-secondary-foreground">
              SIP: {formatCurrency(sip.amount)} / month 
              <span className="ml-1 text-muted-foreground font-normal">(on the {getOrdinalSuffix(sipDay)})</span>
            </div>
          );
        })()}



        {(account.type === 'borrower' || account.type === 'company') && account.balance !== 0 && (
          <RepayLoanDialog 
            borrowerAccount={account} 
            onRepay={() => {
              mutate('/accounts');
              mutate('/finance/summary');
            }} 
          />
        )}
        
        {account.type === 'credit' && account.balance < 0 && (
          <PayCreditBillDialog 
            creditAccount={account} 
            onPay={() => {
              mutate('/accounts');
              mutate('/finance/summary');
            }} 
          />
        )}

        {account.type === 'company' && (
          <AddSalaryDialog 
            companyAccount={account} 
            accounts={accounts}
            onAdd={() => {
              mutate('/accounts');
              mutate('/finance/summary');
              mutate('/transactions');
            }}
          />
        )}
      </CardContent>
    </Card>
  );
}

function AddAccountDialog({ onAdd, accounts }: { onAdd: () => void, accounts: any[] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("bank");
  const [initialBalance, setInitialBalance] = useState("");
  const [assetClass, setAssetClass] = useState("");
  const [assetSubclass, setAssetSubclass] = useState("");
  const [creditLimit, setCreditLimit] = useState("");
  const [salaryAmount, setSalaryAmount] = useState("");
  const [salaryAccountId, setSalaryAccountId] = useState("");
  const [interestRate, setInterestRate] = useState("");
  const [maturityDate, setMaturityDate] = useState("");
  
  // FD specific states
  const [fdSourceAccountId, setFdSourceAccountId] = useState("");
  const [fdDate, setFdDate] = useState("");
  const [fdYears, setFdYears] = useState("");
  const [fdMonths, setFdMonths] = useState("");
  const [fdDays, setFdDays] = useState("");
  
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setFdDate(format(new Date(), "yyyy-MM-dd'T'HH:mm"));
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return; // Prevent submission if bank is not selected
    setLoading(true);
    try {
      const payload: any = { name, type };
      if (type === "investment" && assetClass) {
        payload.asset_class = assetClass;
        if (assetSubclass) {
          payload.asset_subclass = assetSubclass;
          if (assetSubclass === "FD") {
            if (interestRate) payload.interest_rate = parseFloat(interestRate) || null;
            if (fdDate && (fdYears || fdMonths || fdDays)) {
              const dateObj = new Date(fdDate);
              if (fdYears) dateObj.setFullYear(dateObj.getFullYear() + parseInt(fdYears));
              if (fdMonths) dateObj.setMonth(dateObj.getMonth() + parseInt(fdMonths));
              if (fdDays) dateObj.setDate(dateObj.getDate() + parseInt(fdDays));
              payload.maturity_date = dateObj.toISOString();
            } else if (maturityDate) {
              payload.maturity_date = maturityDate;
            }
          }
        }
      }
      if (type === "credit" && creditLimit) {
        payload.credit_limit = parseFloat(creditLimit) || null;
      }
      if (type === "company") {
        if (salaryAmount) payload.salary_amount = parseFloat(salaryAmount) || null;
        if (salaryAccountId) payload.salary_account_id = parseInt(salaryAccountId) || null;
      }
      const accountRes = await api.post("/accounts", payload);
      
      const balance = parseFloat(initialBalance);
      if (balance > 0) {
        if (type === "investment" && assetSubclass === "FD" && fdSourceAccountId && fdSourceAccountId !== "none") {
          await api.post("/transfers", {
            from_account_id: parseInt(fdSourceAccountId),
            to_account_id: accountRes.data.id,
            amount: balance,
            category: "Fixed Deposit",
            description: `FD Investment in ${name}`,
            date: fdDate.length === 16 ? `${fdDate}:00` : fdDate
          });
        } else {
          // Automatically create the initial balance transaction
          await api.post("/transactions", {
            type: "opening_balance", // Treated as an inflow
            amount: balance,
            category: "Initial Balance",
            description: "Starting balance for " + name,
            date: (type === "investment" && assetSubclass === "FD" && fdDate) ? (fdDate.length === 16 ? `${fdDate}:00` : fdDate) : "2000-01-01T00:00:00Z",
            account_id: accountRes.data.id
          });
        }
      }
      
      setOpen(false);
      setName("");
      setType("bank");
      setInitialBalance("");
      setAssetClass("");
      setAssetSubclass("");
      setCreditLimit("");
      setSalaryAmount("");
      setSalaryAccountId("");
      setInterestRate("");
      setMaturityDate("");
      setFdSourceAccountId("");
      setFdYears("");
      setFdMonths("");
      setFdDays("");
      onAdd();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="gap-2" />}>
        <PlusCircle className="w-4 h-4" /> Add Account
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add New Account</DialogTitle>
          <DialogDescription>
            Create a new bank account, cash wallet, or credit card.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label>Account / Fund Name</Label>
            <Input 
              value={name} 
              onChange={(e) => setName(e.target.value)} 
              placeholder="e.g. HDFC Bank, Groww, Motilal Oswal SIP" 
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Type</Label>
            <Select value={type} onValueChange={(val) => { if (val) setType(val); }}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bank">Bank Account</SelectItem>
                <SelectItem value="cash">Cash Wallet</SelectItem>
                <SelectItem value="credit">Credit Card</SelectItem>
                <SelectItem value="borrower">Friend / Contact</SelectItem>
                <SelectItem value="company">Company</SelectItem>
                <SelectItem value="investment">Investment / Brokerage</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {type !== "credit" && type !== "company" && !(type === "investment" && assetSubclass === "FD") && (
            <>
              <div className="space-y-2">
                <Label>Starting Balance (Optional)</Label>
                <Input 
                  type="number" 
                  step="0.01" 
                  value={initialBalance} 
                  onChange={(e) => setInitialBalance(e.target.value)} 
                  placeholder="e.g. 1500" 
                />
              </div>
              
              {initialBalance && (
                <p className="text-xs text-muted-foreground mt-1 pb-2">
                  This will automatically log an 'Initial Balance' transaction today.
                </p>
              )}
            </>
          )}

          {type === "credit" && (
            <div className="space-y-2 border-t pt-4 mt-2">
              <Label>Credit Limit (Optional)</Label>
              <Input 
                type="number" 
                step="0.01" 
                value={creditLimit} 
                onChange={(e) => setCreditLimit(e.target.value)} 
                placeholder="e.g. 50000" 
              />
            </div>
          )}

          {type === "investment" && (
            <div className="space-y-4 border-t pt-4 mt-2">
              <div className="space-y-2">
                <Label>Asset Class</Label>
                <Select value={assetClass} onValueChange={(val) => { 
                  if (val) {
                    setAssetClass(val);
                    setAssetSubclass(""); // reset subclass when class changes
                  }
                }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select asset class" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.keys(ASSET_CLASSES).map(ac => (
                      <SelectItem key={ac} value={ac}>{ac}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {assetClass && (
                <div className="space-y-2">
                  <Label>Asset Subclass</Label>
                  <Select value={assetSubclass} onValueChange={(val) => { if (val) setAssetSubclass(val); }}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select subclass" />
                    </SelectTrigger>
                    <SelectContent>
                      {ASSET_CLASSES[assetClass]?.map(sub => (
                        <SelectItem key={sub} value={sub}>{sub}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              
              {assetSubclass === "FD" && (
                <>
                  <div className="space-y-2">
                    <Label>Invested Amount</Label>
                    <Input 
                      type="number" 
                      step="0.01" 
                      value={initialBalance} 
                      onChange={(e) => setInitialBalance(e.target.value)} 
                      placeholder="e.g. 50000" 
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Deduct From Account</Label>
                    <Select value={fdSourceAccountId} onValueChange={(val) => { if (val) setFdSourceAccountId(val); }}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select source account">
                          {fdSourceAccountId === "none" ? "None (Already Deducted)" : fdSourceAccountId ? accounts.find(a => a.id.toString() === fdSourceAccountId)?.name : "Select source account"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None (Already Deducted)</SelectItem>
                        {accounts.filter(a => a.type === 'bank' || a.type === 'cash').map(acc => (
                          <SelectItem key={acc.id} value={acc.id.toString()}>{acc.name} (₹{acc.balance.toFixed(2)})</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Investment Date & Time</Label>
                    <Input 
                      type="datetime-local" 
                      value={fdDate} 
                      onChange={(e) => setFdDate(e.target.value)} 
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Duration</Label>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <Input type="number" placeholder="Years" value={fdYears} onChange={e => setFdYears(e.target.value)} />
                      </div>
                      <div className="flex-1">
                        <Input type="number" placeholder="Months" value={fdMonths} onChange={e => setFdMonths(e.target.value)} />
                      </div>
                      <div className="flex-1">
                        <Input type="number" placeholder="Days" value={fdDays} onChange={e => setFdDays(e.target.value)} />
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Interest Rate (%)</Label>
                    <Input 
                      type="number" 
                      step="0.01" 
                      value={interestRate} 
                      onChange={(e) => setInterestRate(e.target.value)} 
                      placeholder="e.g. 8.1" 
                    />
                  </div>
                </>
              )}


            </div>
          )}

          {type === "company" && (
            <div className="space-y-4 border-t pt-4 mt-2">
              <div className="space-y-2">
                <Label>Monthly Salary Amount (Optional)</Label>
                <Input 
                  type="number" 
                  step="0.01" 
                  value={salaryAmount} 
                  onChange={(e) => setSalaryAmount(e.target.value)} 
                  placeholder="e.g. 50000" 
                />
              </div>
              <div className="space-y-2">
                <Label>Destination Bank Account (Optional)</Label>
                <Select value={salaryAccountId} onValueChange={(val) => { if (val) setSalaryAccountId(val); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select account">
                      {accounts.find(a => a.id.toString() === salaryAccountId)?.name || "Select account"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.filter(a => a.type === 'bank' || a.type === 'cash').map((acc: any) => (
                      <SelectItem key={acc.id} value={acc.id.toString()}>{acc.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Saving..." : "Create Account"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditAccountDialog({ account, onEdit, accounts }: { account: any, onEdit: () => void, accounts: any[] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(account.name);
  const [type, setType] = useState(account.type);
  const [balance, setBalance] = useState(account.balance ? account.balance.toString() : "0");
  const [assetClass, setAssetClass] = useState(account.asset_class || "");
  const [assetSubclass, setAssetSubclass] = useState(account.asset_subclass || "");
  const [creditLimit, setCreditLimit] = useState(account.credit_limit ? account.credit_limit.toString() : "");
  const [salaryAmount, setSalaryAmount] = useState(account.salary_amount ? account.salary_amount.toString() : "");
  const [salaryAccountId, setSalaryAccountId] = useState(account.salary_account_id ? account.salary_account_id.toString() : "");
  
  const [loading, setLoading] = useState(false);

  // Sync state when dialog opens
  useEffect(() => {
    if (open) {
      setName(account.name);
      setType(account.type);
      setBalance(account.balance ? account.balance.toString() : "0");
      setAssetClass(account.asset_class || "");
      setAssetSubclass(account.asset_subclass || "");
      setCreditLimit(account.credit_limit ? account.credit_limit.toString() : "");
      setSalaryAmount(account.salary_amount ? account.salary_amount.toString() : "");
      setSalaryAccountId(account.salary_account_id ? account.salary_account_id.toString() : "");
    }
  }, [open, account]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;
    setLoading(true);
    try {
      const payload: any = { 
        name, 
        type,
        balance: parseFloat(balance) || 0,
        balance_date: new Date().toISOString()
      };
      if (type === "investment" && assetClass) {
        payload.asset_class = assetClass;
        if (assetSubclass) payload.asset_subclass = assetSubclass;
      }
      if (type === "credit") {
        payload.credit_limit = creditLimit ? parseFloat(creditLimit) : null;
      }
      if (type === "company") {
        payload.salary_amount = salaryAmount ? parseFloat(salaryAmount) : null;
        payload.salary_account_id = salaryAccountId ? parseInt(salaryAccountId) : null;
      }
      await api.put(`/accounts/${account.id}`, payload);
      
      setOpen(false);
      onEdit();
    } catch (err) {
      console.error(err);
      alert("Failed to update account");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-muted hover:text-foreground">
          <Edit className="h-4 w-4" />
        </Button>
      } />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Account</DialogTitle>
          <DialogDescription>
            Update account details.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label>Account Name</Label>
            <Input 
              value={name} 
              onChange={(e) => setName(e.target.value)} 
              required
            />
          </div>
          {type !== "credit" && type !== "company" && (
            <div className="space-y-2">
              <Label>{type === 'company' ? 'Reimbursements Owed by Company (₹)' : (type === 'borrower' ? 'Amount Owed to You (₹)' : 'Current Balance')}</Label>
              <Input 
                type="number"
                step="0.01"
                value={balance} 
                onChange={(e) => setBalance(e.target.value)} 
                required
              />
            </div>
          )}

          <div className="space-y-2">
            <Label>Type</Label>
            <Select value={type} onValueChange={(val) => { if (val) setType(val); }}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bank">Bank Account</SelectItem>
                <SelectItem value="cash">Cash Wallet</SelectItem>
                <SelectItem value="credit">Credit Card</SelectItem>
                <SelectItem value="borrower">Friend / Contact</SelectItem>
                <SelectItem value="company">Company</SelectItem>
                <SelectItem value="investment">Investment / Brokerage</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {type === "credit" && (
            <div className="space-y-2 border-t pt-4 mt-2">
              <Label>Credit Limit (Optional)</Label>
              <Input 
                type="number" 
                step="0.01" 
                value={creditLimit} 
                onChange={(e) => setCreditLimit(e.target.value)} 
                placeholder="e.g. 50000" 
              />
            </div>
          )}

          {type === "investment" && (
            <div className="space-y-4 border-t pt-4 mt-2">
              <div className="space-y-2">
                <Label>Asset Class</Label>
                <Select value={assetClass} onValueChange={(val) => { 
                  if (val) {
                    setAssetClass(val);
                    setAssetSubclass("");
                  }
                }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select asset class" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.keys(ASSET_CLASSES).map(ac => (
                      <SelectItem key={ac} value={ac}>{ac}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {assetClass && (
                <div className="space-y-2">
                  <Label>Asset Subclass</Label>
                  <Select value={assetSubclass} onValueChange={(val) => { if (val) setAssetSubclass(val); }}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select subclass" />
                    </SelectTrigger>
                    <SelectContent>
                      {ASSET_CLASSES[assetClass]?.map(sub => (
                        <SelectItem key={sub} value={sub}>{sub}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}


            </div>
          )}

          {type === "company" && (
            <div className="space-y-4 border-t pt-4 mt-2">
              <div className="space-y-2">
                <Label>Monthly Salary Amount (Optional)</Label>
                <Input 
                  type="number" 
                  step="0.01" 
                  value={salaryAmount} 
                  onChange={(e) => setSalaryAmount(e.target.value)} 
                  placeholder="e.g. 50000" 
                />
              </div>
              <div className="space-y-2">
                <Label>Destination Bank Account (Optional)</Label>
                <Select value={salaryAccountId} onValueChange={(val) => { if (val) setSalaryAccountId(val); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select account">
                      {accounts.find(a => a.id.toString() === salaryAccountId)?.name || "Select account"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.filter(a => a.type === 'bank' || a.type === 'cash').map((acc: any) => (
                      <SelectItem key={acc.id} value={acc.id.toString()}>{acc.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Saving..." : "Save Changes"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
