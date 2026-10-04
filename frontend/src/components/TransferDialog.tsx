"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import api from "@/lib/api";
import { ArrowRightLeft } from "lucide-react";
import { format } from "date-fns";

export function TransferDialog({ onTransfer, inline, children, defaultFromAccountId, defaultToAccountId, fixedAmount, fixedFromAccountId }: { onTransfer: () => void, inline?: boolean, children?: React.ReactNode, defaultFromAccountId?: string, defaultToAccountId?: string, fixedAmount?: number, fixedFromAccountId?: string }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(fixedAmount ? fixedAmount.toString() : "");
  const [description, setDescription] = useState(fixedAmount ? "Monthly Investment (SIP)" : "");
  const [date, setDate] = useState("");
  const [fromAccountId, setFromAccountId] = useState(fixedFromAccountId || "");
  const [toAccountId, setToAccountId] = useState("");
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const isFixed = !!(fixedAmount && fixedFromAccountId);

  const getAccountLabel = (id: string) => {
    const acc = accounts.find(a => a.id.toString() === id);
    return acc ? `${acc.name} (${acc.type})` : undefined;
  };

  useEffect(() => {
    if (open || inline) {
      setDate(format(new Date(), "yyyy-MM-dd'T'HH:mm"));
      if (fixedAmount) setAmount(fixedAmount.toString());
      if (fixedFromAccountId) setFromAccountId(fixedFromAccountId);
      
      const fetchAccounts = async () => {
        try {
          const res = await api.get("/accounts");
          setAccounts(res.data);
          if (res.data.length >= 2) {
            // Find a savings/cash account for fallback
            const savingsAcc = res.data.find((a: any) => a.type === 'savings' || a.type === 'cash');
            const fallbackAccId = savingsAcc ? savingsAcc.id.toString() : res.data[0].id.toString();
            
            const defaultFrom = fixedFromAccountId || defaultFromAccountId || (fallbackAccId === defaultToAccountId ? (res.data.find((a: any) => a.id.toString() !== defaultToAccountId)?.id.toString() || res.data[1].id.toString()) : fallbackAccId);
            setFromAccountId(defaultFrom);
            
            const defaultTo = defaultToAccountId || (res.data[0].id.toString() === defaultFrom ? res.data[1].id.toString() : res.data[0].id.toString());
            setToAccountId(defaultTo);
          } else if (res.data.length === 1) {
            setFromAccountId(fixedFromAccountId || defaultFromAccountId || res.data[0].id.toString());
            setToAccountId(defaultToAccountId || "");
          }
        } catch (err) {
          console.error(err);
        }
      };
      fetchAccounts();
    }
  }, [open, inline, defaultFromAccountId, defaultToAccountId, fixedAmount, fixedFromAccountId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromAccountId || !toAccountId || fromAccountId === toAccountId) return;
    
    setLoading(true);
    try {
      await api.post("/transfers", {
        from_account_id: parseInt(fromAccountId),
        to_account_id: parseInt(toAccountId),
        amount: parseFloat(amount),
        description: description || (isFixed ? "Monthly Investment (SIP)" : undefined),
        date: date.length === 16 ? `${date}:00` : date
      });
      setOpen(false);
      onTransfer();
      if (!fixedAmount) {
        setAmount("");
        setDescription("");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const formContent = (
    <>
        {accounts.length < 2 ? (
          <div className="py-4 text-center text-muted-foreground text-sm">
            You need at least 2 accounts to make a transfer.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className={inline ? "space-y-4" : "space-y-4 pt-4"}>
            {!isFixed && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="fromAccount">From Account</Label>
                  <Select value={fromAccountId} onValueChange={(val) => { if (val) setFromAccountId(val); }}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select account">
                        {getAccountLabel(fromAccountId)}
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
                  <Label htmlFor="toAccount">To Account</Label>
                  <Select value={toAccountId} onValueChange={(val) => { if (val) setToAccountId(val); }}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select account">
                        {getAccountLabel(toAccountId)}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {accounts.filter(a => a.id.toString() !== fromAccountId).map(acc => (
                        <SelectItem key={acc.id} value={acc.id.toString()}>{acc.name} ({acc.type})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
      
                <div className="space-y-2">
                  <Label htmlFor="amount">Amount</Label>
                  <Input id="amount" type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="description">Description (Optional)</Label>
                  <Input id="description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. SIP deposit" />
                </div>
              </>
            )}

            {isFixed && (
              <div className="rounded-lg bg-green-500/10 border border-green-500/20 p-4 mb-4">
                <p className="text-sm text-green-500 font-semibold mb-2">Fixed SIP Investment</p>
                <div className="mt-2 text-sm text-muted-foreground flex flex-col gap-1">
                  <span><strong className="font-medium text-foreground">Amount:</strong> ₹{fixedAmount}</span>
                  <span><strong className="font-medium text-foreground">From:</strong> {getAccountLabel(fromAccountId)}</span>
                  <span><strong className="font-medium text-foreground">To:</strong> {getAccountLabel(toAccountId)}</span>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>Date & Time</Label>
              <Input 
                type="datetime-local" 
                value={date} 
                onChange={(e) => setDate(e.target.value)} 
                required 
              />
            </div>
            
            <Button type="submit" className="w-full" disabled={loading || fromAccountId === toAccountId}>
              {loading ? "Processing..." : (isFixed ? "Log Investment" : "Confirm Transfer")}
            </Button>
          </form>
        )}
    </>
  );

  if (inline) {
    return formContent;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger nativeButton={true} render={
        children ? (children as React.ReactElement) : <Button variant="outline" className="gap-2 h-9" style={{ fontSize: '10px' }} />
      }>
        {children || <><ArrowRightLeft className="w-4 h-4" /> Transfer</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Transfer Funds</DialogTitle>
          <DialogDescription>
            Move money between your accounts or investments.
          </DialogDescription>
        </DialogHeader>
        {formContent}
      </DialogContent>
    </Dialog>
  );
}
