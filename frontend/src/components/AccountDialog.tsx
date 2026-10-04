import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Edit, PlusCircle, ArrowRightLeft, CreditCard } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TransferDialog } from "@/components/TransferDialog";
import { AddTransactionDialog } from "@/components/AddTransactionDialog";
import { PayCreditBillDialog } from "@/components/PayCreditBillDialog";
import { RepayLoanDialog } from "@/components/RepayLoanDialog";
import { AddSalaryDialog } from "@/components/AddSalaryDialog";
import { format } from "date-fns";
import api from "@/lib/api";
import { getAccountLogo } from "@/lib/utils";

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
  onSuccess,
  children
}: { 
  mode: 'add' | 'edit', 
  account?: any, 
  accounts: any[], 
  recurring?: any[], 
  onSuccess: () => void,
  children?: any
}) {
  const existingSip = useMemo(() => {
    if (mode === 'edit' && account) {
      return recurring.find((r: any) => r.to_account_id === account.id && r.is_active && r.type === 'investment');
    }
    return null;
  }, [recurring, account, mode]);

  const [open, setOpen] = useState(false);
  
  const [name, setName] = useState("");
  const [type, setType] = useState("savings");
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
  const [compoundingFrequency, setCompoundingFrequency] = useState("monthly");
  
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
        setCompoundingFrequency(account.compounding_frequency || "monthly");
        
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
        setType("savings");
        setBalance("");
        setAssetClass("");
        setAssetSubclass("");
        setCreditLimit("");
        setSalaryAmount("");
        setSalaryAccountId("");
        setInterestRate("");
        setCompoundingFrequency("monthly");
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
            if (compoundingFrequency) payload.compounding_frequency = compoundingFrequency;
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
      
      if (type === "loan") {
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
      <DialogTrigger nativeButton={!children} render={
        children || (
          <Button 
            className={mode === 'add' ? "gap-2" : "h-8 w-8 text-muted-foreground hover:bg-muted hover:text-foreground"}
            variant={mode === 'add' ? "default" : "ghost"}
            size={mode === 'add' ? "default" : "icon"}
          >
            {mode === 'add' ? (
              <><PlusCircle className="w-4 h-4" /> Add Account</>
            ) : (
              <Edit className="h-4 w-4" />
            )}
          </Button>
        )
      }>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{mode === 'add' ? 'Add New Account' : (account?.name || 'Account Details')}</DialogTitle>
          <DialogDescription>
            {mode === 'add' ? 'Create a new bank account, cash wallet, or credit card.' : 'Take actions or update account details.'}
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue={mode === 'edit' ? ((type === 'savings' || type === 'cash' || type === 'loan' || type === 'borrower') ? 'transaction' : (assetSubclass === 'FD' ? 'edit' : 'actions')) : 'edit'} className="w-full mt-2">
          {mode === 'edit' && account && (
            <TabsList className={`grid w-full mb-4 ${(type === 'savings' || type === 'cash' || type === 'loan' || type === 'borrower') ? 'grid-cols-3' : (assetSubclass === 'FD' ? 'grid-cols-1' : 'grid-cols-2')}`}>
              {(type === 'savings' || type === 'cash') ? (
                <>
                  <TabsTrigger value="transaction" className="text-xs sm:text-sm">Log Txn</TabsTrigger>
                  <TabsTrigger value="transfer" className="text-xs sm:text-sm">Transfer</TabsTrigger>
                </>
              ) : type === 'loan' ? (
                <>
                  <TabsTrigger value="transaction" className="text-xs sm:text-sm">Log Txn</TabsTrigger>
                  <TabsTrigger value="transfer" className="text-xs sm:text-sm">{assetClass === 'Credit Card' ? 'Pay Bill' : 'Repayment'}</TabsTrigger>
                </>
              ) : type === 'borrower' ? (
                <>
                  <TabsTrigger value="transaction" className="text-xs sm:text-sm">Log Txn</TabsTrigger>
                  <TabsTrigger value="transfer" className="text-xs sm:text-sm">Clear Split</TabsTrigger>
                </>
              ) : assetSubclass !== 'FD' ? (
                <TabsTrigger value="actions" className="text-xs sm:text-sm">{type === 'investment' ? 'Invest' : 'Take Action'}</TabsTrigger>
              ) : null}
              <TabsTrigger value="edit" className="text-xs sm:text-sm">Edit</TabsTrigger>
            </TabsList>
          )}

          {mode === 'edit' && account && (
            <>
              {(type === 'savings' || type === 'cash' || type === 'loan' || type === 'borrower') ? (
                <>
                  <TabsContent value="transaction" className="pt-2 pb-2">
                    <AddTransactionDialog inline={true} defaultAccountId={account?.id?.toString()} onAdd={() => { setOpen(false); onSuccess?.(); }} />
                  </TabsContent>
                  <TabsContent value="transfer" className="pt-2 pb-2">
                    {(type === 'savings' || type === 'cash') && (
                      <TransferDialog inline={true} defaultFromAccountId={account?.id?.toString()} onTransfer={() => { setOpen(false); onSuccess?.(); }} />
                    )}
                    {type === 'loan' && assetClass === 'Credit Card' && (
                      <PayCreditBillDialog inline={true} creditAccount={account} onPay={() => { setOpen(false); onSuccess?.(); }} />
                    )}
                    {type === 'loan' && assetClass !== 'Credit Card' && (
                      <TransferDialog inline={true} defaultToAccountId={account?.id?.toString()} onTransfer={() => { setOpen(false); onSuccess?.(); }} />
                    )}
                    {type === 'borrower' && (
                      <RepayLoanDialog inline={true} borrowerAccount={account} onRepay={() => { setOpen(false); onSuccess?.(); }} />
                    )}
                  </TabsContent>
                </>
              ) : (
                <TabsContent value="actions" className="pt-2 pb-2">
                  <div className="flex flex-col gap-3">
                    {type === 'investment' && assetSubclass !== 'FD' && (
                      <TransferDialog 
                        inline={true} 
                        defaultToAccountId={account?.id?.toString()} 
                        fixedAmount={existingSip ? existingSip.amount : undefined}
                        fixedFromAccountId={existingSip?.account_id ? existingSip.account_id.toString() : undefined}
                        onTransfer={() => { setOpen(false); onSuccess?.(); }} 
                      />
                    )}
                    {type === 'company' && (
                      <AddSalaryDialog inline={true} companyAccount={account} accounts={accounts} onAdd={() => { setOpen(false); onSuccess?.(); }} />
                    )}
                  </div>
                </TabsContent>
              )}
            </>
          )}

          <TabsContent value="edit" className="mt-0">
            <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Type</Label>
            <Select value={type} onValueChange={(val) => { 
              if (val) {
                setType(val);
                if (val === 'loan' && !assetClass) setAssetClass('Credit Card');
              } 
            }}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="savings">Savings Account</SelectItem>
                <SelectItem value="cash">Cash Wallet</SelectItem>
                <SelectItem value="loan">Loan / Credit Card</SelectItem>
                <SelectItem value="borrower">Friend / Contact</SelectItem>
                <SelectItem value="company">Company</SelectItem>
                <SelectItem value="investment">Investment / Brokerage</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {type === "loan" && (
            <div className="space-y-2">
              <Label>Loan Type</Label>
              <Select value={assetClass} onValueChange={(val) => { if (val) setAssetClass(val); }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Credit Card">Credit Card</SelectItem>
                  <SelectItem value="Consumer Loan">Consumer Loan</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label>{type === 'savings' ? 'Bank Name' : (type === 'loan' && assetClass === 'Credit Card' ? 'Credit Card' : 'Account Name')}</Label>
            {type === 'savings' ? (
              <Select value={name} onValueChange={(val) => setName(val || "")}>
                <SelectTrigger>
                  <SelectValue placeholder="Select Bank">
                    {name && (
                      <div className="flex items-center gap-2">
                        {getAccountLogo(name) ? (
                          <div className="w-5 h-5 flex items-center justify-center bg-white rounded-full overflow-hidden shrink-0">
                            <img src={getAccountLogo(name)!} alt="" className="w-full h-full object-contain p-[2px]" />
                          </div>
                        ) : (
                          <div className="w-5 h-5 flex items-center justify-center bg-muted text-muted-foreground rounded-full text-[8px] shrink-0">●</div>
                        )}
                        <span className="truncate">{name}</span>
                      </div>
                    )}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {[
                    "State Bank of India (SBI)", "HDFC Bank", "ICICI Bank", "Axis Bank", 
                    "Kotak Mahindra Bank", "Punjab National Bank (PNB)", "Bank of Baroda", 
                    "Canara Bank", "Union Bank of India", "IDFC First Bank", "IndusInd Bank", 
                    "Yes Bank", "Bank of India", "Central Bank of India", "Indian Bank", "UCO Bank",
                    "Slice Bank", "Jupiter", "Fi Money", "Paytm Payments Bank", "Airtel Payments Bank", "AU Small Finance Bank"
                  ].concat(
                    (mode === 'edit' && name && ![
                      "State Bank of India (SBI)", "HDFC Bank", "ICICI Bank", "Axis Bank", 
                      "Kotak Mahindra Bank", "Punjab National Bank (PNB)", "Bank of Baroda", 
                      "Canara Bank", "Union Bank of India", "IDFC First Bank", "IndusInd Bank", 
                      "Yes Bank", "Bank of India", "Central Bank of India", "Indian Bank", "UCO Bank",
                      "Slice Bank", "Jupiter", "Fi Money", "Paytm Payments Bank", "Airtel Payments Bank", "AU Small Finance Bank"
                    ].includes(name)) ? [name] : []
                  ).map(bank => (
                    <SelectItem key={bank} value={bank}>
                      <div className="flex items-center gap-2">
                        {getAccountLogo(bank) ? (
                          <div className="w-5 h-5 flex items-center justify-center bg-white rounded-full overflow-hidden shrink-0">
                            <img src={getAccountLogo(bank)!} alt="" className="w-full h-full object-contain p-[2px]" />
                          </div>
                        ) : (
                          <div className="w-5 h-5 flex items-center justify-center bg-muted text-muted-foreground rounded-full text-[8px] shrink-0">●</div>
                        )}
                        <span>{bank}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : type === 'loan' && assetClass === 'Credit Card' ? (
              <Select value={name} onValueChange={(val) => setName(val || "")}>
                <SelectTrigger>
                  <SelectValue placeholder="Select Credit Card">
                    {name && (
                      <div className="flex items-center gap-2">
                        {getAccountLogo(name) ? (
                          <div className="w-5 h-5 flex items-center justify-center bg-white rounded-full overflow-hidden shrink-0">
                            <img src={getAccountLogo(name)!} alt="" className="w-full h-full object-contain p-[2px]" />
                          </div>
                        ) : (
                          <div className="w-5 h-5 flex items-center justify-center bg-muted text-muted-foreground rounded-full text-[8px] shrink-0">●</div>
                        )}
                        <span className="truncate">{name}</span>
                      </div>
                    )}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {[
                    "Amazon Pay ICICI Credit Card", "Amazon Pay Later", "Slice Credit Card", "Stable Money Suryoday Credit Card",
                    "HDFC Millennia Credit Card", "HDFC Regalia Credit Card", "HDFC Credit Card", 
                    "SBI SimplyCLICK Credit Card", "SBI SimplySAVE Credit Card", "SBI Credit Card",
                    "ICICI Coral Credit Card", "ICICI Platinum Credit Card", "ICICI Credit Card", 
                    "Axis Flipkart Credit Card", "Axis Ace Credit Card", "Axis Credit Card",
                    "Kotak League Credit Card", "Kotak Credit Card", 
                    "IndusInd Tiger Credit Card", "IndusInd Legend Credit Card", "IndusInd Credit Card", 
                    "IDFC First Millennia Credit Card", "IDFC First Wealth Credit Card",
                    "OneCard", "CRED"
                  ].concat(
                    (mode === 'edit' && name && ![
                      "Amazon Pay ICICI Credit Card", "Amazon Pay Later", "Slice Credit Card", "Stable Money Suryoday Credit Card",
                      "HDFC Millennia Credit Card", "HDFC Regalia Credit Card", "HDFC Credit Card", 
                      "SBI SimplyCLICK Credit Card", "SBI SimplySAVE Credit Card", "SBI Credit Card",
                      "ICICI Coral Credit Card", "ICICI Platinum Credit Card", "ICICI Credit Card", 
                      "Axis Flipkart Credit Card", "Axis Ace Credit Card", "Axis Credit Card",
                      "Kotak League Credit Card", "Kotak Credit Card", 
                      "IndusInd Tiger Credit Card", "IndusInd Legend Credit Card", "IndusInd Credit Card", 
                      "IDFC First Millennia Credit Card", "IDFC First Wealth Credit Card",
                      "OneCard", "CRED"
                    ].includes(name)) ? [name] : []
                  ).map(cc => (
                    <SelectItem key={cc} value={cc}>
                      <div className="flex items-center gap-2">
                        {getAccountLogo(cc) ? (
                          <div className="w-5 h-5 flex items-center justify-center bg-white rounded-full overflow-hidden shrink-0">
                            <img src={getAccountLogo(cc)!} alt="" className="w-full h-full object-contain p-[2px]" />
                          </div>
                        ) : (
                          <div className="w-5 h-5 flex items-center justify-center bg-muted text-muted-foreground rounded-full text-[8px] shrink-0">●</div>
                        )}
                        <span>{cc}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input 
                value={name} 
                onChange={(e) => setName(e.target.value)} 
                placeholder="e.g. HDFC Bank, Groww, Motilal Oswal SIP"
                required
              />
            )}
          </div>

          {(type !== "loan" && type !== "company" && !(type === "investment" && assetSubclass === "FD")) && (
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

          {type === "loan" && (
            <div className="space-y-4 border-t pt-4 mt-2">
              <div className="space-y-2">
                <Label>Credit Limit (Optional)</Label>
                <Input 
                  type="number" 
                  step="0.01" 
                  value={creditLimit} 
                  onChange={(e) => setCreditLimit(e.target.value)} 
                  placeholder="e.g. 50000" 
                />
              </div>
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
                          {accounts.filter(a => a.type === 'savings' || a.type === 'cash').map(acc => (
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
                        {accounts.filter(a => a.type === 'savings' || a.type === 'cash').map(acc => (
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
                  
                  <div className="space-y-2">
                    <Label>Compounding</Label>
                    <Select value={compoundingFrequency} onValueChange={(val) => { if (val) setCompoundingFrequency(val); }}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select frequency" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="monthly">Monthly</SelectItem>
                        <SelectItem value="quarterly">Quarterly</SelectItem>
                        <SelectItem value="annually">Annually</SelectItem>
                        <SelectItem value="at_maturity">At Maturity</SelectItem>
                      </SelectContent>
                    </Select>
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
                    {accounts.filter(a => a.type === 'savings' || a.type === 'cash').map((acc: any) => (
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
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
