import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Edit, PlusCircle } from "lucide-react";
import { format } from "date-fns";
import api from "@/lib/api";

const ASSET_CLASSES: Record<string, string[]> = {
  "Mutual Funds": ["Equity", "Debt", "Hybrid", "Index", "Commodities"],
  "Stocks": ["Large Cap", "Mid Cap", "Small Cap", "Dividend", "Growth"],
  "Fixed Income": ["FD", "Bonds", "PPF", "EPF"],
  "Alternative": ["Crypto", "Gold", "Real Estate"]
};

export function AccountDialog({ 
  mode, 
  account, 
  accounts, 
  recurring = [], 
  onSuccess 
}: { 
  mode: 'add' | 'edit', 
  account?: any, 
  accounts: any[], 
  recurring?: any[], 
  onSuccess: () => void 
}) {
  const existingSip = useMemo(() => {
    if (mode === 'edit' && account) {
      return recurring.find((r: any) => r.to_account_id === account.id && r.is_active && r.type === 'investment');
    }
    return null;
  }, [recurring, account, mode]);

  const [open, setOpen] = useState(false);
  
  const [name, setName] = useState("");
  const [type, setType] = useState("bank");
  const [balance, setBalance] = useState("");
  const [assetClass, setAssetClass] = useState("");
  const [assetSubclass, setAssetSubclass] = useState("");
  const [creditLimit, setCreditLimit] = useState("");
  const [salaryAmount, setSalaryAmount] = useState("");
  const [salaryAccountId, setSalaryAccountId] = useState("");
  const [interestRate, setInterestRate] = useState("");
  const [maturityDate, setMaturityDate] = useState("");
  
  // SIP specific states
  const [sipAmount, setSipAmount] = useState("");
  const [sipDate, setSipDate] = useState("1");
  const [sipSourceAccountId, setSipSourceAccountId] = useState("");
  
  // FD specific states (only used in add mode for initial creation)
  const [fdSourceAccountId, setFdSourceAccountId] = useState("");
  const [fdDate, setFdDate] = useState("");
  const [fdYears, setFdYears] = useState("");
  const [fdMonths, setFdMonths] = useState("");
  const [fdDays, setFdDays] = useState("");
  
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      if (mode === 'edit' && account) {
        setName(account.name);
        setType(account.type);
        setBalance(account.balance ? account.balance.toString() : "0");
        setAssetClass(account.asset_class || "");
        setAssetSubclass(account.asset_subclass || "");
        setCreditLimit(account.credit_limit ? account.credit_limit.toString() : "");
        setSalaryAmount(account.salary_amount ? account.salary_amount.toString() : "");
        setSalaryAccountId(account.salary_account_id ? account.salary_account_id.toString() : "");
        setInterestRate(account.interest_rate != null ? account.interest_rate.toString() : "");
        
        setSipAmount(existingSip ? existingSip.amount.toString() : "");
        setSipDate(existingSip ? new Date(existingSip.next_run_date).getDate().toString() : "1");
        setSipSourceAccountId(existingSip && existingSip.account_id ? existingSip.account_id.toString() : "");

        if (account.asset_subclass === "FD" && account.maturity_date) {
          // Fetch the first transaction to find the investment date and source account
          api.get('/transactions').then(res => {
            const txs = res.data.filter((t: any) => t.account_id === account.id || t.to_account_id === account.id);
            txs.sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());
            
            if (txs.length > 0) {
              const firstTx = txs[0];
              if (firstTx.type === 'transfer' && firstTx.to_account_id === account.id) {
                setFdSourceAccountId(firstTx.account_id.toString());
              } else {
                setFdSourceAccountId("none");
              }
            } else {
              setFdSourceAccountId("none");
            }
            
            let startDate = txs.length > 0 ? new Date(txs[0].date) : new Date();
            // Try to match the exact time if possible
            const matDate = new Date(account.maturity_date);
            
            setFdDate(format(startDate, "yyyy-MM-dd'T'HH:mm"));
            
            // Approximate duration
            let diffMonths = (matDate.getFullYear() - startDate.getFullYear()) * 12 + (matDate.getMonth() - startDate.getMonth());
            let years = Math.floor(diffMonths / 12);
            let months = diffMonths % 12;
            let days = matDate.getDate() - startDate.getDate();
            if (days < 0) {
              months -= 1;
              const prevMonth = new Date(matDate.getFullYear(), matDate.getMonth(), 0);
              days += prevMonth.getDate();
              if (months < 0) {
                years -= 1;
                months += 12;
              }
            }
            setFdYears(years > 0 ? years.toString() : "");
            setFdMonths(months > 0 ? months.toString() : "");
            setFdDays(days > 0 ? days.toString() : "");
          }).catch(console.error);
        }
      } else {
        // Reset for add mode
        setName("");
        setType("bank");
        setBalance("");
        setAssetClass("");
        setAssetSubclass("");
        setCreditLimit("");
        setSalaryAmount("");
        setSalaryAccountId("");
        setInterestRate("");
        setMaturityDate("");
        setSipAmount("");
        setSipDate("1");
        setSipSourceAccountId("");
        setFdSourceAccountId("");
        setFdDate(format(new Date(), "yyyy-MM-dd'T'HH:mm"));
        setFdYears("");
        setFdMonths("");
        setFdDays("");
      }
    }
  }, [open, mode, account, existingSip]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;
    setLoading(true);
    try {
      const payload: any = { name, type };
      if (mode === 'edit') {
        payload.balance = parseFloat(balance) || 0;
        if (type === "investment" && assetSubclass === "FD") {
          if (fdDate) {
            payload.balance_date = fdDate.length === 16 ? `${fdDate}:00` : fdDate;
          }
          if (fdSourceAccountId && fdSourceAccountId !== "none") {
            payload.from_account_id = parseInt(fdSourceAccountId);
          } else {
            payload.from_account_id = null;
          }
        }
        // For non-FDs, we don't send balance_date so we don't overwrite the original opening balance date.
      }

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
            }
          }
        }
      }
      
      if (type === "credit") {
        payload.credit_limit = creditLimit ? parseFloat(creditLimit) : null;
      }
      if (type === "company") {
        payload.salary_amount = salaryAmount ? parseFloat(salaryAmount) : null;
        payload.salary_account_id = salaryAccountId ? parseInt(salaryAccountId) : null;
      }

      let accountId = account?.id;
      if (mode === 'add') {
        const res = await api.post("/accounts", payload);
        accountId = res.data.id;
        
        // Initial balance / FD transfer logic
        const initBal = parseFloat(balance);
        if (initBal > 0) {
          if (type === "investment" && assetSubclass === "FD" && fdSourceAccountId && fdSourceAccountId !== "none") {
            await api.post("/transfers", {
              from_account_id: parseInt(fdSourceAccountId),
              to_account_id: accountId,
              amount: initBal,
              category: "Fixed Deposit",
              description: `FD Investment in ${name}`,
              date: fdDate.length === 16 ? `${fdDate}:00` : fdDate
            });
          } else {
            await api.post("/transactions", {
              type: "opening_balance",
              amount: initBal,
              category: "Initial Balance",
              description: "Starting balance for " + name,
              date: (type === "investment" && assetSubclass === "FD" && fdDate) ? (fdDate.length === 16 ? `${fdDate}:00` : fdDate) : "2000-01-01T00:00:00Z",
              account_id: accountId
            });
          }
        }
      } else {
        await api.put(`/accounts/${accountId}`, payload);
      }
      
      // SIP logic (both Add & Edit)
      if (type === "investment" && assetSubclass !== "FD") {
        const s_amount = parseFloat(sipAmount);
        if (s_amount > 0) {
          const s_date = parseInt(sipDate) || 1;
          const nextRun = new Date();
          if (nextRun.getDate() >= s_date) {
              nextRun.setMonth(nextRun.getMonth() + 1);
          }
          nextRun.setDate(s_date);

          if (mode === 'edit' && existingSip) {
            await api.delete(`/recurring/${existingSip.id}`);
          }
          
          await api.post("/recurring", {
              amount: s_amount,
              type: "investment",
              category: "Investment SIP",
              description: `Monthly SIP for ${name}`,
              frequency: "monthly",
              next_run_date: nextRun.toISOString(),
              to_account_id: accountId,
              account_id: sipSourceAccountId && sipSourceAccountId !== "none" ? parseInt(sipSourceAccountId) : null,
          });
        } else if (mode === 'edit' && existingSip) {
          await api.delete(`/recurring/${existingSip.id}`);
        }
      }
      
      setOpen(false);
      onSuccess();
    } catch (err) {
      console.error(err);
      alert(`Failed to ${mode} account`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        mode === 'add' ? (
          <Button className="gap-2" />
        ) : (
          <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-muted hover:text-foreground" />
        )
      }>
        {mode === 'add' ? (
          <><PlusCircle className="w-4 h-4" /> Add Account</>
        ) : (
          <Edit className="h-4 w-4" />
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{mode === 'add' ? 'Add New Account' : 'Edit Account'}</DialogTitle>
          <DialogDescription>
            {mode === 'add' ? 'Create a new bank account, cash wallet, or credit card.' : 'Update account details.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label>Account Name</Label>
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

          {(type !== "credit" && type !== "company" && !(type === "investment" && assetSubclass === "FD")) && (
            <>
              <div className="space-y-2">
                <Label>{type === 'borrower' ? 'Amount Owed to You (₹)' : (mode === 'edit' ? 'Current Balance (₹)' : 'Starting Balance (₹)')}</Label>
                <Input 
                  type="number" 
                  step="0.01" 
                  value={balance} 
                  onChange={(e) => setBalance(e.target.value)} 
                  placeholder="e.g. 1500" 
                />
              </div>
              {(mode === 'add' && balance && parseFloat(balance) > 0) && (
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

              {assetSubclass && assetSubclass !== "FD" && (
                <div className="space-y-4 border-t pt-4 mt-2">
                  <h4 className="text-sm font-medium text-foreground">Monthly SIP Configuration (Optional)</h4>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>SIP Amount / Month</Label>
                      <Input 
                        type="number" 
                        step="0.01" 
                        value={sipAmount} 
                        onChange={(e) => setSipAmount(e.target.value)} 
                        placeholder="e.g. 5000" 
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>SIP Date (1-31)</Label>
                      <Input 
                        type="number" 
                        min="1" max="31"
                        value={sipDate} 
                        onChange={(e) => setSipDate(e.target.value)} 
                      />
                    </div>
                  </div>
                  
                  {sipAmount && (
                    <div className="space-y-2">
                      <Label>Deduct SIP From Account</Label>
                      <Select value={sipSourceAccountId} onValueChange={(val) => { if (val) setSipSourceAccountId(val); }}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select bank/cash account">
                            {sipSourceAccountId === "none" ? "None (External)" : sipSourceAccountId ? accounts.find(a => a.id.toString() === sipSourceAccountId)?.name : "Select source account"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None (External / Auto-deduct)</SelectItem>
                          {accounts.filter(a => a.type === 'bank' || a.type === 'cash').map(acc => (
                            <SelectItem key={acc.id} value={acc.id.toString()}>{acc.name} (₹{acc.balance.toFixed(2)})</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground mt-1 pb-2">
                        This will automatically log a recurring investment transaction on this date every month. {mode === 'edit' && "Set amount to 0 or leave empty to disable SIP."}
                      </p>
                    </div>
                  )}
                </div>
              )}
              
              {assetSubclass === "FD" && (
                <>
                  <div className="space-y-2">
                    <Label>Invested Amount</Label>
                    <Input 
                      type="number" 
                      step="0.01" 
                      value={balance} 
                      onChange={(e) => setBalance(e.target.value)} 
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
            {loading ? "Saving..." : (mode === 'add' ? "Create Account" : "Save Changes")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
