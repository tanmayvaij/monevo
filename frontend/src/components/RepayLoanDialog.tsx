"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import api from "@/lib/api";
import { CheckCircle2 } from "lucide-react";
import { format } from "date-fns";

export function RepayLoanDialog({ borrowerAccount, onRepay }: { borrowerAccount: any, onRepay: () => void }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(borrowerAccount.balance ? borrowerAccount.balance.toString() : "");
  const [description, setDescription] = useState(`Repayment from ${borrowerAccount.name}`);
  const [date, setDate] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setAmount(borrowerAccount.balance ? borrowerAccount.balance.toString() : "");
      setDescription(`Repayment from ${borrowerAccount.name}`);
      setDate(format(new Date(), "yyyy-MM-dd'T'HH:mm"));
      const fetchAccounts = async () => {
        try {
          const res = await api.get("/accounts");
          const bankAccounts = res.data.filter((a: any) => ['bank', 'cash'].includes(a.type));
          setAccounts(bankAccounts);
          if (bankAccounts.length > 0) {
            setToAccountId(bankAccounts[0].id.toString());
          }
        } catch (err) {
          console.error(err);
        }
      };
      fetchAccounts();
    }
  }, [open, borrowerAccount]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toAccountId) return;
    
    setLoading(true);
    try {
      await api.post("/transfers", {
        from_account_id: borrowerAccount.id,
        to_account_id: parseInt(toAccountId),
        amount: parseFloat(amount),
        category: "Loan Repayment",
        description,
        date: date.length === 16 ? `${date}:00` : date
      });
      setOpen(false);
      onRepay();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <Button variant="outline" size="sm" className="gap-1 mt-3 w-full border-orange-500/30 text-orange-500 hover:bg-orange-500/10">
          <CheckCircle2 className="w-4 h-4" /> Log Repayment
        </Button>
      } />
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Log Repayment</DialogTitle>
          <DialogDescription>
            Record money received back from {borrowerAccount.name}.
          </DialogDescription>
        </DialogHeader>
        
        {accounts.length === 0 ? (
          <div className="py-4 text-center text-muted-foreground text-sm">
            You need a bank or cash account to receive a repayment.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label>Received Into Account</Label>
              <Select value={toAccountId} onValueChange={(val) => { if (val) setToAccountId(val); }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select account">
                    {accounts.find(a => a.id.toString() === toAccountId)?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {accounts.map(acc => (
                    <SelectItem key={acc.id} value={acc.id.toString()}>{acc.name} ({acc.type})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Amount Received</Label>
              <Input 
                type="number" 
                step="0.01" 
                min="0.01" 
                max={borrowerAccount.balance > 0 ? borrowerAccount.balance : undefined}
                value={amount} 
                onChange={(e) => setAmount(e.target.value)} 
                required 
              />
              <p className="text-xs text-muted-foreground">
                Outstanding balance is {borrowerAccount.balance}
              </p>
            </div>
            
            <div className="space-y-2">
              <Label>Description (Optional)</Label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} />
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
            
            <Button type="submit" className="w-full bg-orange-600 hover:bg-orange-700 text-white" disabled={loading || !toAccountId}>
              {loading ? "Processing..." : "Confirm Repayment"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
