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
  const isOwedToUs = borrowerAccount.balance > 0;
  const displayBalance = Math.abs(borrowerAccount.balance);
  
  const [amount, setAmount] = useState(displayBalance ? displayBalance.toString() : "");
  const [description, setDescription] = useState(isOwedToUs ? `Settlement from ${borrowerAccount.name}` : `Settlement to ${borrowerAccount.name}`);
  const [date, setDate] = useState("");
  const [bankAccountId, setBankAccountId] = useState("");
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setAmount(displayBalance ? displayBalance.toString() : "");
      setDescription(isOwedToUs ? `Settlement from ${borrowerAccount.name}` : `Settlement to ${borrowerAccount.name}`);
      setDate(format(new Date(), "yyyy-MM-dd'T'HH:mm"));
      const fetchAccounts = async () => {
        try {
          const res = await api.get("/accounts");
          const bankAccounts = res.data.filter((a: any) => ['bank', 'cash'].includes(a.type));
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
  }, [open, borrowerAccount, isOwedToUs, displayBalance]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankAccountId) return;
    
    setLoading(true);
    try {
      const numAmount = parseFloat(amount);
      const payload = isOwedToUs ? {
        from_account_id: borrowerAccount.id,
        to_account_id: parseInt(bankAccountId),
        amount: numAmount,
        category: "Settlement (Received)",
        description,
        date: date.length === 16 ? `${date}:00` : date
      } : {
        from_account_id: parseInt(bankAccountId),
        to_account_id: borrowerAccount.id,
        amount: numAmount,
        category: "Settlement (Paid)",
        description,
        date: date.length === 16 ? `${date}:00` : date
      };
      
      await api.post("/transfers", payload);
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
          <CheckCircle2 className="w-4 h-4" /> Settle Up
        </Button>
      } />
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Settle Up</DialogTitle>
          <DialogDescription>
            {isOwedToUs ? `Record money received from ${borrowerAccount.name}.` : `Record money paid to ${borrowerAccount.name}.`}
          </DialogDescription>
        </DialogHeader>
        
        {accounts.length === 0 ? (
          <div className="py-4 text-center text-muted-foreground text-sm">
            You need a bank or cash account to process a settlement.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label>{isOwedToUs ? "Received Into Account" : "Paid From Account"}</Label>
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

            <div className="space-y-2">
              <Label>Amount</Label>
              <Input 
                type="number" 
                step="0.01" 
                min="0.01" 
                max={displayBalance > 0 ? displayBalance : undefined}
                value={amount} 
                onChange={(e) => setAmount(e.target.value)} 
                required 
              />
              <p className="text-xs text-muted-foreground">
                {isOwedToUs ? `${borrowerAccount.name} owes you ₹${displayBalance}` : `You owe ${borrowerAccount.name} ₹${displayBalance}`}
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
            
            <Button type="submit" className="w-full bg-orange-600 hover:bg-orange-700 text-white" disabled={loading || !bankAccountId}>
              {loading ? "Processing..." : "Confirm Settlement"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
