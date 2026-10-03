"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import api from "@/lib/api";
import { CreditCard } from "lucide-react";
import { format } from "date-fns";

export function PayCreditBillDialog({ creditAccount, onPay, inline }: { creditAccount: any, onPay: () => void, inline?: boolean }) {
  const [open, setOpen] = useState(false);
  const displayBalance = Math.abs(creditAccount.balance);
  
  const [paymentMode, setPaymentMode] = useState<"full" | "custom">("full");
  const [amount, setAmount] = useState(displayBalance ? displayBalance.toString() : "");
  const [date, setDate] = useState("");
  const [bankAccountId, setBankAccountId] = useState("");
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open || inline) {
      setPaymentMode("full");
      setAmount(displayBalance ? displayBalance.toString() : "");
      setDate(format(new Date(), "yyyy-MM-dd'T'HH:mm"));
      const fetchAccounts = async () => {
        try {
          const res = await api.get("/accounts");
          const bankAccounts = res.data.filter((a: any) => ['savings', 'cash'].includes(a.type));
          setAccounts(bankAccounts);
          if (bankAccounts.length > 0) {
            setBankAccountId(bankAccounts[0].id.toString());
          }
        } catch (err) {
          console.error(err);
        }
      };
      fetchAccounts();
    }
  }, [open, inline, creditAccount, displayBalance]);

  const handleModeChange = (val: "full" | "custom") => {
    setPaymentMode(val);
    if (val === "full") {
      setAmount(displayBalance ? displayBalance.toString() : "");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankAccountId) return;
    
    setLoading(true);
    try {
      const numAmount = parseFloat(amount);
      const payload = {
        from_account_id: parseInt(bankAccountId),
        to_account_id: creditAccount.id,
        amount: numAmount,
        category: "Credit Card Bill",
        description: `Paid ${creditAccount.name} bill`,
        date: date.length === 16 ? `${date}:00` : date
      };
      
      await api.post("/transfers", payload);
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
        {accounts.length === 0 ? (
          <div className="py-4 text-center text-muted-foreground text-sm">
            You need a bank or cash account to process a bill payment.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className={inline ? "space-y-4" : "space-y-4 pt-4"}>
            <div className="space-y-2">
              <Label>Paid From Account</Label>
              <Select value={bankAccountId} onValueChange={(val) => { if (val) setBankAccountId(val); }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select account">
                    {accounts.find(a => a.id.toString() === bankAccountId)?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {accounts.map(acc => (
                    <SelectItem key={acc.id} value={acc.id.toString()}>{acc.name} ({acc.type})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              <Label>Payment Amount</Label>
              <RadioGroup value={paymentMode} onValueChange={(v) => handleModeChange(v as "full" | "custom")} className="flex flex-col space-y-1 mb-2">
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="full" id="r-full" />
                  <Label htmlFor="r-full" className="font-normal cursor-pointer">Full Payment (₹{displayBalance})</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="custom" id="r-custom" />
                  <Label htmlFor="r-custom" className="font-normal cursor-pointer">Custom Amount</Label>
                </div>
              </RadioGroup>
              
              {paymentMode === "custom" && (
                <Input 
                  type="number" 
                  step="0.01" 
                  min="0.01" 
                  value={amount} 
                  onChange={(e) => setAmount(e.target.value)} 
                  required 
                  placeholder="Enter amount paid"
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
            
            <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white" disabled={loading || !bankAccountId || !amount}>
              {loading ? "Processing..." : "Confirm Payment"}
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
            Record a bill payment to {creditAccount.name}.
          </DialogDescription>
        </DialogHeader>
        {formContent}
      </DialogContent>
    </Dialog>
  );
}
