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
import { Wallet, Landmark, CreditCard, PlusCircle, TrendingUp, Pickaxe, Coins, Building2, Shield, Bitcoin, Edit, Trash2 } from "lucide-react";

const ASSET_CLASSES: Record<string, string[]> = {
  "Equity": ["Stocks", "ETFs", "ESOPs"],
  "Mutual Funds": ["Equity", "Debt", "Hybrid", "Index"],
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
    <div className="max-w-6xl space-y-8">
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
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {accounts.length === 0 ? (
          <div className="col-span-full py-12 text-center text-muted-foreground border border-dashed rounded-lg bg-secondary/10">
            <Landmark className="h-10 w-10 mx-auto mb-4 opacity-50" />
            <p>You don't have any accounts set up yet.</p>
          </div>
        ) : (
          accounts.map((account: any) => (
            <Card key={account.id} className="hover:border-primary/50 transition-colors group">
              <CardHeader className="flex flex-row items-center gap-4 pb-4 relative">
                <div className="p-2 bg-secondary rounded-full">
                  {account.type === 'bank' && <Landmark className="h-5 w-5 text-primary" />}
                  {account.type === 'cash' && <Wallet className="h-5 w-5 text-emerald-500" />}
                  {account.type === 'credit' && <CreditCard className="h-5 w-5 text-orange-500" />}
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
                      : account.type}
                  </CardDescription>
                </div>
                
                <div className="flex-1" />
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                   <EditAccountDialog account={account} onEdit={() => {
                     mutate('/accounts');
                     mutate('/finance/summary');
                     mutate('/recurring');
                   }} accounts={accounts} recurring={recurring} />
                   <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => deleteAccount(account.id)}>
                     <Trash2 className="h-4 w-4" />
                   </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{formatCurrency(account.balance)}</div>
                <p className="text-xs text-muted-foreground mt-1">Current Balance</p>
                {(() => {
                  const sip = recurring.find((r: any) => r.to_account_id === account.id && r.is_active);
                  if (!sip) return null;
                  const sipDay = new Date(sip.next_run_date).getDate();
                  return (
                    <div className="mt-3 inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold bg-secondary text-secondary-foreground">
                      SIP: {formatCurrency(sip.amount)} / month 
                      <span className="ml-1 text-muted-foreground font-normal">(on the {getOrdinalSuffix(sipDay)})</span>
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

function AddAccountDialog({ onAdd, accounts }: { onAdd: () => void, accounts: any[] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("bank");
  const [initialBalance, setInitialBalance] = useState("");
  const [initialBalanceDate, setInitialBalanceDate] = useState("");
  const [assetClass, setAssetClass] = useState("");
  const [assetSubclass, setAssetSubclass] = useState("");
  const [investmentStyle, setInvestmentStyle] = useState("lumpsum");
  const [sipAmount, setSipAmount] = useState("");
  const [sipSourceAccount, setSipSourceAccount] = useState("");
  const [sipStartDate, setSipStartDate] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      const today = new Date();
      setInitialBalanceDate(new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().split('T')[0]);
      
      const nextMonth = new Date();
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      setSipStartDate(new Date(nextMonth.getTime() - nextMonth.getTimezoneOffset() * 60000).toISOString().split('T')[0]);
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
        if (assetSubclass) payload.asset_subclass = assetSubclass;
      }
      const accountRes = await api.post("/accounts", payload);
      
      const balance = parseFloat(initialBalance);
      if (balance > 0) {
        // Automatically create the initial balance transaction
        await api.post("/transactions", {
          type: "opening_balance", // Treated as an inflow
          amount: balance,
          category: "Initial Balance",
          description: "Starting balance for " + name,
          date: new Date(initialBalanceDate).toISOString(),
          account_id: accountRes.data.id
        });
      }

      if (type === "investment" && investmentStyle === "sip" && sipAmount && sipSourceAccount && sipStartDate) {
        await api.post("/recurring", {
          amount: parseFloat(sipAmount),
          type: "transfer",
          category: "Internal Transfer",
          description: `Monthly SIP to ${name}`,
          frequency: "monthly",
          next_run_date: new Date(sipStartDate).toISOString(),
          account_id: parseInt(sipSourceAccount),
          to_account_id: accountRes.data.id
        });
      }
      
      setOpen(false);
      setName("");
      setType("bank");
      setInitialBalance("");
      setInitialBalanceDate(new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0]);
      setAssetClass("");
      setAssetSubclass("");
      setInvestmentStyle("lumpsum");
      setSipAmount("");
      setSipSourceAccount("");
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
                <SelectItem value="investment">Investment / Brokerage</SelectItem>
              </SelectContent>
            </Select>
          </div>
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
            <div className="space-y-2">
              <Label>As Of Date</Label>
              <Input 
                type="date"
                value={initialBalanceDate}
                onChange={(e) => setInitialBalanceDate(e.target.value)}
                required
              />
              <p className="text-xs text-muted-foreground mt-1">
                This will automatically log an 'Initial Balance' transaction on this date.
              </p>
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

              <div className="space-y-2 border-t pt-4">
                <Label>Investment Style</Label>
                <Select value={investmentStyle} onValueChange={(val) => { if (val) setInvestmentStyle(val); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select style" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lumpsum">Lumpsum (One-time)</SelectItem>
                    <SelectItem value="sip">SIP (Recurring Monthly)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {investmentStyle === "sip" && (
                <>
                  <div className="space-y-2">
                    <Label>Monthly SIP Amount</Label>
                    <Input 
                      type="number" 
                      step="0.01" 
                      min="0.01"
                      value={sipAmount} 
                      onChange={(e) => setSipAmount(e.target.value)} 
                      placeholder="e.g. 5000" 
                      required={investmentStyle === "sip"}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Deduct SIP From</Label>
                    <Select value={sipSourceAccount} onValueChange={(val) => { if (val) setSipSourceAccount(val); }} required={investmentStyle === "sip"}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select Bank Account">
                           {accounts.find(a => a.id.toString() === sipSourceAccount)?.name}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {accounts.filter(a => a.type === 'bank').map(acc => (
                          <SelectItem key={acc.id} value={acc.id.toString()}>{acc.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>First SIP Date (Deducted on this exact date every month)</Label>
                    <Input 
                      type="date"
                      value={sipStartDate} 
                      onChange={(e) => setSipStartDate(e.target.value)} 
                      required={investmentStyle === "sip"}
                    />
                  </div>
                </>
              )}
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

function EditAccountDialog({ account, onEdit, accounts, recurring }: { account: any, onEdit: () => void, accounts: any[], recurring: any[] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(account.name);
  const [type, setType] = useState(account.type);
  const [balance, setBalance] = useState(account.balance ? account.balance.toString() : "0");
  const [balanceDate, setBalanceDate] = useState(new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0]);
  const [assetClass, setAssetClass] = useState(account.asset_class || "");
  const [assetSubclass, setAssetSubclass] = useState(account.asset_subclass || "");
  
  const existingSip = recurring.find(r => r.to_account_id === account.id && r.is_active);
  const [investmentStyle, setInvestmentStyle] = useState(existingSip ? "sip" : "lumpsum");
  const [sipAmount, setSipAmount] = useState(existingSip ? existingSip.amount.toString() : "");
  const [sipSourceAccount, setSipSourceAccount] = useState(existingSip ? existingSip.account_id.toString() : "");
  const [sipStartDate, setSipStartDate] = useState(existingSip ? existingSip.next_run_date.split('T')[0] : "");

  const [loading, setLoading] = useState(false);

  // Sync state if account prop changes (though usually dialog is unmounted)
  useEffect(() => {
    setName(account.name);
    setType(account.type);
    setBalance(account.balance ? account.balance.toString() : "0");
    setAssetClass(account.asset_class || "");
    setAssetSubclass(account.asset_subclass || "");
    
    setInvestmentStyle(existingSip ? "sip" : "lumpsum");
    setSipAmount(existingSip ? existingSip.amount.toString() : "");
    setSipSourceAccount(existingSip ? existingSip.account_id.toString() : "");
    setSipStartDate(existingSip ? existingSip.next_run_date.split('T')[0] : "");
    
    if (open && !existingSip && investmentStyle === "sip" && !sipStartDate) {
      const nextMonth = new Date();
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      setSipStartDate(new Date(nextMonth.getTime() - nextMonth.getTimezoneOffset() * 60000).toISOString().split('T')[0]);
    }
  }, [account, open, existingSip, investmentStyle, sipStartDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;
    setLoading(true);
    try {
      const payload: any = { 
        name, 
        type,
        balance: parseFloat(balance) || 0,
        balance_date: new Date(balanceDate).toISOString()
      };
      if (type === "investment" && assetClass) {
        payload.asset_class = assetClass;
        if (assetSubclass) payload.asset_subclass = assetSubclass;
      }
      await api.put(`/accounts/${account.id}`, payload);
      
      if (type === "investment") {
        if (investmentStyle === "sip" && sipAmount && sipSourceAccount && sipStartDate) {
          if (existingSip) {
            await api.delete(`/recurring/${existingSip.id}`);
          }
          await api.post("/recurring", {
            amount: parseFloat(sipAmount),
            type: "transfer",
            category: "Internal Transfer",
            description: `Monthly SIP to ${name}`,
            frequency: "monthly",
            next_run_date: new Date(sipStartDate).toISOString(),
            account_id: parseInt(sipSourceAccount),
            to_account_id: account.id
          });
        } else if (investmentStyle === "lumpsum" && existingSip) {
          await api.delete(`/recurring/${existingSip.id}`);
        }
      }
      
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
          <div className="space-y-2">
            <Label>Current Balance</Label>
            <Input 
              type="number"
              step="0.01"
              value={balance} 
              onChange={(e) => setBalance(e.target.value)} 
              required
            />
          </div>
          <div className="space-y-2">
            <Label>As Of Date</Label>
            <Input 
              type="date"
              value={balanceDate} 
              onChange={(e) => setBalanceDate(e.target.value)} 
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
                <SelectItem value="investment">Investment / Brokerage</SelectItem>
              </SelectContent>
            </Select>
          </div>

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

              <div className="space-y-2 border-t pt-4">
                <Label>Investment Style</Label>
                <Select value={investmentStyle} onValueChange={(val) => { if (val) setInvestmentStyle(val); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select style" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lumpsum">Lumpsum (One-time)</SelectItem>
                    <SelectItem value="sip">SIP (Recurring Monthly)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {investmentStyle === "sip" && (
                <>
                  <div className="space-y-2">
                    <Label>Monthly SIP Amount</Label>
                    <Input 
                      type="number" 
                      step="0.01" 
                      min="0.01"
                      value={sipAmount} 
                      onChange={(e) => setSipAmount(e.target.value)} 
                      placeholder="e.g. 5000" 
                      required={investmentStyle === "sip"}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Deduct SIP From</Label>
                    <Select value={sipSourceAccount} onValueChange={(val) => { if (val) setSipSourceAccount(val); }} required={investmentStyle === "sip"}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select Bank Account">
                           {accounts.find(a => a.id.toString() === sipSourceAccount)?.name}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {accounts.filter(a => a.type === 'bank').map(acc => (
                          <SelectItem key={acc.id} value={acc.id.toString()}>{acc.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>First SIP Date (Deducted on this exact date every month)</Label>
                    <Input 
                      type="date"
                      value={sipStartDate} 
                      onChange={(e) => setSipStartDate(e.target.value)} 
                      required={investmentStyle === "sip"}
                    />
                  </div>
                </>
              )}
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
