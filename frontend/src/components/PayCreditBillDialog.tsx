"use client";

import { useState, useMemo } from "react";
import useSWR, { mutate } from "swr";
import fetcher from "@/lib/fetcher";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import api from "@/lib/api";
import { CreditCard, Calendar, CheckCircle2, AlertCircle } from "lucide-react";
import { format } from "date-fns";

interface AccountItem {
  id: number;
  name: string;
  type: string;
  balance?: number;
  billing_date?: number;
  due_date?: number;
}

interface TransactionItem {
  id: number;
  amount: number;
  type: string;
  category?: string;
  account_id?: number | null;
  to_account_id?: number | null;
  date: string;
}

interface UserProfile {
  id: number;
  email: string;
  currency?: string;
}

export function PayCreditBillDialog({ 
  creditAccount, 
  onPay, 
  inline 
}: { 
  creditAccount: AccountItem; 
  onPay: () => void; 
  inline?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const displayBalance = Math.abs(creditAccount?.balance || 0);

  const { data: allAccounts = [] } = useSWR<AccountItem[]>('/accounts', fetcher);
  const { data: allTransactions = [] } = useSWR<TransactionItem[]>('/transactions', fetcher);
  const { data: user } = useSWR<UserProfile>('/users/me', fetcher);

  const bankAccounts = useMemo(() => {
    return allAccounts.filter((a) => ['savings', 'cash'].includes(a.type));
  }, [allAccounts]);

  // Compute billing cycle details
  const billingCycleInfo = useMemo(() => {
    if (!creditAccount?.billing_date || !creditAccount?.due_date) {
      return null;
    }

    const billingDay = Number(creditAccount.billing_date);
    const dueDay = Number(creditAccount.due_date);
    if (!billingDay || !dueDay) return null;

    const now = new Date();
    const nowYear = now.getFullYear();
    const nowMonth = now.getMonth(); // 0-indexed
    const nowDay = now.getDate();

    // 1. Determine last statement date
    let lastBillYear = nowYear;
    let lastBillMonth = nowMonth;
    if (nowDay < billingDay) {
      lastBillMonth -= 1;
      if (lastBillMonth < 0) {
        lastBillMonth = 11;
        lastBillYear -= 1;
      }
    }

    const daysInLastBillMonth = new Date(lastBillYear, lastBillMonth + 1, 0).getDate();
    const actualBillingDay = Math.min(billingDay, daysInLastBillMonth);
    const lastBillDate = new Date(lastBillYear, lastBillMonth, actualBillingDay, 23, 59, 59, 999);

    // 2. Cycle start date for the last statement bill
    let prevBillYear = lastBillYear;
    let prevBillMonth = lastBillMonth - 1;
    if (prevBillMonth < 0) {
      prevBillMonth = 11;
      prevBillYear -= 1;
    }
    const daysInPrevBillMonth = new Date(prevBillYear, prevBillMonth + 1, 0).getDate();
    const actualPrevBillingDay = Math.min(billingDay, daysInPrevBillMonth);
    const lastCycleStartDate = new Date(prevBillYear, prevBillMonth, Math.min(actualPrevBillingDay + 1, daysInPrevBillMonth), 0, 0, 0, 0);

    // 3. Due date for the last statement bill
    const dueMonthOffset = dueDay <= billingDay ? 1 : 0;
    let dueYear = lastBillYear;
    let dueMonth = lastBillMonth + dueMonthOffset;
    if (dueMonth > 11) {
      dueYear += Math.floor(dueMonth / 12);
      dueMonth = dueMonth % 12;
    }
    const daysInDueMonth = new Date(dueYear, dueMonth + 1, 0).getDate();
    const actualDueDay = Math.min(dueDay, daysInDueMonth);
    const lastBillDueDate = new Date(dueYear, dueMonth, actualDueDay, 23, 59, 59, 999);

    // 4. Calculate statement debt as of lastBillDate
    const aid = creditAccount.id;
    let debtAtLastBill = 0;
    for (const t of allTransactions) {
      const tDate = new Date(t.date);
      if (tDate <= lastBillDate) {
        if (t.account_id === aid && ['expense', 'transfer', 'reimbursable_expense', 'opening_balance'].includes(t.type)) {
          debtAtLastBill += Number(t.amount) || 0;
        } else if (t.to_account_id === aid && ['transfer', 'reimbursement_received', 'loan_repaid'].includes(t.type)) {
          debtAtLastBill -= Number(t.amount) || 0;
        } else if (t.account_id === aid && ['income'].includes(t.type)) {
          debtAtLastBill -= Number(t.amount) || 0;
        }
      }
    }

    // 5. Payments made AFTER lastBillDate
    let paymentsAfterLastBill = 0;
    for (const t of allTransactions) {
      const tDate = new Date(t.date);
      if (tDate > lastBillDate) {
        if (t.to_account_id === aid && ['transfer', 'reimbursement_received', 'loan_repaid'].includes(t.type)) {
          paymentsAfterLastBill += Number(t.amount) || 0;
        } else if (t.account_id === aid && ['income'].includes(t.type)) {
          paymentsAfterLastBill += Number(t.amount) || 0;
        }
      }
    }

    const unpaidStatementBalance = Math.max(0, debtAtLastBill - paymentsAfterLastBill);

    // 6. Current (active) cycle:
    // Runs from day after lastBillDate to nextBillDate
    const currentCycleStartDate = new Date(lastBillYear, lastBillMonth, Math.min(actualBillingDay + 1, daysInLastBillMonth), 0, 0, 0, 0);
    let nextBillYear = lastBillYear;
    let nextBillMonth = lastBillMonth + 1;
    if (nextBillMonth > 11) {
      nextBillYear += Math.floor(nextBillMonth / 12);
      nextBillMonth = nextBillMonth % 12;
    }
    const daysInNextBillMonth = new Date(nextBillYear, nextBillMonth + 1, 0).getDate();
    const actualNextBillingDay = Math.min(billingDay, daysInNextBillMonth);
    const nextBillDate = new Date(nextBillYear, nextBillMonth, actualNextBillingDay, 23, 59, 59, 999);

    let nextDueYear = nextBillYear;
    let nextDueMonth = nextBillMonth + dueMonthOffset;
    if (nextDueMonth > 11) {
      nextDueYear += Math.floor(nextDueMonth / 12);
      nextDueMonth = nextDueMonth % 12;
    }
    const daysInNextDueMonth = new Date(nextDueYear, nextDueMonth + 1, 0).getDate();
    const actualNextDueDay = Math.min(dueDay, daysInNextDueMonth);
    const nextBillDueDate = new Date(nextDueYear, nextDueMonth, actualNextDueDay, 23, 59, 59, 999);

    return {
      hasBillingCycle: true,
      lastBillDate,
      lastBillDueDate,
      lastCycleStartDate,
      unpaidStatementBalance: Math.round(unpaidStatementBalance * 100) / 100,
      currentCycleStartDate,
      nextBillDate,
      nextBillDueDate,
    };
  }, [creditAccount, allTransactions]);

  const [selectedBankId, setSelectedBankId] = useState<string>("");
  const [selectedMode, setSelectedMode] = useState<"statement" | "full" | "custom" | null>(null);
  const [customAmount, setCustomAmount] = useState<string>("");
  const [date, setDate] = useState<string>(() => format(new Date(), "yyyy-MM-dd'T'HH:mm"));
  const [loading, setLoading] = useState(false);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: user?.currency || "INR",
      maximumFractionDigits: 2,
    }).format(val);
  };

  const effectiveBankId = selectedBankId || (bankAccounts[0]?.id ? String(bankAccounts[0].id) : "");
  const hasUnpaidStatement = Boolean(billingCycleInfo && billingCycleInfo.unpaidStatementBalance > 0);
  const effectiveMode = selectedMode ?? (hasUnpaidStatement ? "statement" : "full");

  const effectiveAmount = useMemo(() => {
    if (effectiveMode === "statement" && billingCycleInfo) {
      return billingCycleInfo.unpaidStatementBalance;
    }
    if (effectiveMode === "full") {
      return Math.round(displayBalance * 100) / 100;
    }
    if (effectiveMode === "custom") {
      return parseFloat(customAmount) || 0;
    }
    return 0;
  }, [effectiveMode, billingCycleInfo, displayBalance, customAmount]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveBankId || effectiveAmount <= 0) return;
    
    setLoading(true);
    try {
      const payload = {
        from_account_id: parseInt(effectiveBankId),
        to_account_id: creditAccount.id,
        amount: effectiveAmount,
        category: "Credit Card Bill",
        description: `Paid ${creditAccount.name} bill`,
        date: date.length === 16 ? `${date}:00` : date
      };
      
      await api.post("/transfers", payload);
      mutate('/accounts');
      mutate('/finance/summary');
      mutate('/transactions');
      setOpen(false);
      onPay();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const formContent = (
    <div className="pt-2">
      {bankAccounts.length === 0 ? (
        <div className="py-4 text-center text-muted-foreground text-sm">
          You need a bank or cash account to process a bill payment.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className={inline ? "space-y-4" : "space-y-4 pt-4"}>
          {/* Billing cycle & due date info summary */}
          {billingCycleInfo && (
            <div className="bg-[#f8faf9] border border-[#e4ebe7] rounded-xl p-3 text-xs space-y-2">
              <div className="flex items-center justify-between text-[#64748b]">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#64748b]" />
                  Active Cycle
                </span>
                <span className="text-[#111827] font-medium">
                  {format(billingCycleInfo.currentCycleStartDate, 'd MMM')} – {format(billingCycleInfo.nextBillDate, 'd MMM yyyy')}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#64748b]">
                <span>Payment Due Date</span>
                <span className="text-[#d97706] font-medium">
                  {format(billingCycleInfo.unpaidStatementBalance > 0 ? billingCycleInfo.lastBillDueDate : billingCycleInfo.nextBillDueDate, 'd MMM yyyy')}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1.5 border-t border-[#e4ebe7]">
                <span className="text-[#64748b]">
                  {billingCycleInfo.unpaidStatementBalance > 0 ? "Billed Amount Due" : "Last Statement Status"}
                </span>
                {billingCycleInfo.unpaidStatementBalance > 0 ? (
                  <span className="text-[#f0444f] font-semibold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {formatCurrency(billingCycleInfo.unpaidStatementBalance)}
                  </span>
                ) : (
                  <span className="text-[#12b76a] font-medium flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Paid in full
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label>Paid From Account</Label>
            <Select 
              value={effectiveBankId} 
              onValueChange={(val) => { if (val) setSelectedBankId(val); }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select account">
                  {bankAccounts.find(a => a.id.toString() === effectiveBankId)?.name}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {bankAccounts.map(acc => (
                  <SelectItem key={acc.id} value={acc.id.toString()}>{acc.name} ({acc.type})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3">
            <Label>Payment Amount</Label>
            <RadioGroup 
              value={effectiveMode} 
              onValueChange={(v) => setSelectedMode(v as "statement" | "full" | "custom")} 
              className="flex flex-col space-y-2 mb-2"
            >
              {/* Option 1: Statement Bill (if unpaid statement bill exists) */}
              {billingCycleInfo && billingCycleInfo.unpaidStatementBalance > 0 && (
                <div className={`flex items-start space-x-2.5 p-2.5 rounded-xl border transition-all ${
                  effectiveMode === "statement" ? "bg-[#e2f5eb]/60 border-[#f2a51a]/40" : "bg-[#f8faf9] border-[#e4ebe7]"
                }`}>
                  <RadioGroupItem value="statement" id="r-statement" className="mt-0.5" />
                  <Label htmlFor="r-statement" className="font-normal cursor-pointer flex-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-foreground">Statement Bill</span>
                      <span className="font-bold text-[#d97706]">{formatCurrency(billingCycleInfo.unpaidStatementBalance)}</span>
                    </div>
                    <p className="text-[11px] text-[#64748b] mt-0.5">
                      Billed on {format(billingCycleInfo.lastBillDate, 'd MMM')} • Due by {format(billingCycleInfo.lastBillDueDate, 'd MMM yyyy')}
                    </p>
                  </Label>
                </div>
              )}

              {/* Option 2: Full / Current Cycle Outstanding */}
              <div className={`flex items-start space-x-2.5 p-2.5 rounded-xl border transition-all ${
                effectiveMode === "full" ? "bg-[#e2f5eb]/60 border-[#388bfd]/40" : "bg-[#f8faf9] border-[#e4ebe7]"
              }`}>
                <RadioGroupItem value="full" id="r-full" className="mt-0.5" />
                <Label htmlFor="r-full" className="font-normal cursor-pointer flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground">
                      {billingCycleInfo && billingCycleInfo.unpaidStatementBalance <= 0 
                        ? "Current Cycle Balance" 
                        : "Total Outstanding"}
                    </span>
                    <span className="font-bold text-[#111827]">{formatCurrency(displayBalance)}</span>
                  </div>
                  {billingCycleInfo && (
                    <p className="text-[11px] text-[#64748b] mt-0.5">
                      {billingCycleInfo.unpaidStatementBalance <= 0 
                        ? `Cycle: ${format(billingCycleInfo.currentCycleStartDate, 'd MMM')} – ${format(billingCycleInfo.nextBillDate, 'd MMM yyyy')} • Due ${format(billingCycleInfo.nextBillDueDate, 'd MMM')}`
                        : "Clears total balance including unbilled transactions"}
                    </p>
                  )}
                </Label>
              </div>

              {/* Option 3: Custom Amount */}
              <div className={`flex items-center space-x-2.5 p-2.5 rounded-xl border transition-all ${
                effectiveMode === "custom" ? "bg-[#e2f5eb]/60 border-[#388bfd]/40" : "bg-[#f8faf9] border-[#e4ebe7]"
              }`}>
                <RadioGroupItem value="custom" id="r-custom" />
                <Label htmlFor="r-custom" className="font-normal cursor-pointer text-foreground">Custom Amount</Label>
              </div>
            </RadioGroup>
            
            {effectiveMode === "custom" && (
              <Input 
                type="number" 
                step="0.01" 
                min="0.01" 
                value={customAmount} 
                onChange={(e) => setCustomAmount(e.target.value)} 
                required 
                placeholder="Enter amount to pay"
                className="mt-2"
              />
            )}
          </div>

          <div className="space-y-2">
            <Label>Date & Time</Label>
            <Input 
              type="datetime-local" 
              value={date} 
              onChange={(e) => setDate(e.target.value)} 
              required 
            />
          </div>
          
          <Button 
            type="submit" 
            className="w-full bg-[#109958] hover:bg-[#0d854b] text-white font-bold" 
            disabled={loading || !effectiveBankId || effectiveAmount <= 0}
          >
            {loading ? "Processing..." : `Confirm Payment (${formatCurrency(effectiveAmount)})`}
          </Button>
        </form>
      )}
    </div>
  );

  if (inline) {
    return formContent;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger nativeButton={true} render={
        <Button variant="outline" size="sm" className="gap-1 mt-3 w-full border-blue-500/30 text-blue-500 hover:bg-blue-500/10">
          <CreditCard className="w-4 h-4" /> Pay Bill
        </Button>
      } />
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Pay Credit Bill</DialogTitle>
          <DialogDescription>
            Record a bill payment to {creditAccount?.name}.
          </DialogDescription>
        </DialogHeader>
        {formContent}
      </DialogContent>
    </Dialog>
  );
}
