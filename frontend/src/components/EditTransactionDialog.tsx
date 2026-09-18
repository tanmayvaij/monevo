"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import api from "@/lib/api";
import { Edit2 } from "lucide-react";

interface EditTransactionDialogProps {
  transaction: any;
  onUpdate: () => void;
}

export function EditTransactionDialog({ transaction, onUpdate }: EditTransactionDialogProps) {
  const getLocalDatetime = (dateStr?: string) => {
    try {
      if (dateStr && typeof dateStr === 'string') {
        if (dateStr.includes('T')) {
          const sliced = dateStr.slice(0, 19); // YYYY-MM-DDThh:mm:ss
          if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(sliced)) {
            return sliced;
          }
          const sliced16 = dateStr.slice(0, 16);
          if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(sliced16)) {
            return sliced16 + ':00';
          }
        }
        const d = new Date(dateStr);
        if (!isNaN(d.getTime())) {
          const pad = (n: number) => n.toString().padStart(2, '0');
          return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
        }
      }
    } catch (e) {}
    const fallback = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${fallback.getFullYear()}-${pad(fallback.getMonth() + 1)}-${pad(fallback.getDate())}T${fallback.getHours().toString().padStart(2, '0')}:${fallback.getMinutes().toString().padStart(2, '0')}:00`;
  };

  const [open, setOpen] = useState(false);
  const [type, setType] = useState(transaction.type);
  const [amount, setAmount] = useState(transaction.amount.toString());
  const [category, setCategory] = useState(transaction.category);
  const [description, setDescription] = useState(transaction.description || "");
  const [date, setDate] = useState(getLocalDatetime(transaction.date));
  const [accountId, setAccountId] = useState(transaction.account_id?.toString() || "");
  const [toAccountId, setToAccountId] = useState(transaction.to_account_id?.toString() || "");
  const [accounts, setAccounts] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAccounts = async () => {
      try {
        const res = await api.get("/accounts");
        setAccounts(res.data);
      } catch (err) {
        console.error(err);
      }
    };
    if (open) fetchAccounts();
  }, [open]);

  useEffect(() => {
    setType(transaction.type);
    setAmount(transaction.amount.toString());
    setCategory(transaction.category);
    setDescription(transaction.description || "");
    setDate(getLocalDatetime(transaction.date));
    setAccountId(transaction.account_id?.toString() || "");
    setToAccountId(transaction.to_account_id?.toString() || "");
  }, [transaction, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.put(`/transactions/${transaction.id}`, {
        type,
        amount: parseFloat(amount),
        category,
        description,
        date: date,
        account_id: accountId ? parseInt(accountId) : null,
        to_account_id: (type === 'investment' || type === 'transfer') && toAccountId ? parseInt(toAccountId) : null,
      });
      setOpen(false);
      onUpdate();
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.detail || "Failed to update transaction. Please try again.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="ghost" size="icon" onClick={() => setOpen(true)} className="h-8 w-8 text-muted-foreground hover:text-foreground">
        <Edit2 className="h-4 w-4" />
      </Button>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Edit Transaction</DialogTitle>
          <DialogDescription>
            Modify the details of your transaction.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor={`type-${transaction.id}`}>Type</Label>
            <Select value={type} onValueChange={(val) => { if (val) setType(val); }}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="expense">Expense</SelectItem>
                <SelectItem value="income">Income</SelectItem>
                <SelectItem value="investment">Investment</SelectItem>
                <SelectItem value="initial_investment">Initial Investment</SelectItem>
                <SelectItem value="loan_given">Loan Given (Udhari)</SelectItem>
                <SelectItem value="initial_loan_given">Initial Loan Balance</SelectItem>
                <SelectItem value="loan_repaid">Loan Repaid</SelectItem>
                <SelectItem value="initial_balance">Initial Bank Balance</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {accounts.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor={`account-${transaction.id}`}>Account</Label>
              <Select value={accountId} onValueChange={(val) => { if (val) setAccountId(val); }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select account">
                    {accounts.find(a => a.id.toString() === accountId)?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {accounts
                    .filter(acc => type === 'initial_investment' ? acc.type === 'investment' : acc.type !== 'investment')
                    .map(acc => (
                      <SelectItem key={acc.id} value={acc.id.toString()}>{acc.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {(type === 'investment' || type === 'transfer') && (
            <div className="space-y-2">
              <Label htmlFor={`to_account-${transaction.id}`}>Destination Account</Label>
              <Select value={toAccountId} onValueChange={(val) => { if (val) setToAccountId(val); }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select destination">
                    {accounts.find(a => a.id.toString() === toAccountId)?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {accounts
                    .filter(acc => type === 'investment' ? acc.type === 'investment' : acc.id.toString() !== accountId)
                    .map(acc => (
                      <SelectItem key={acc.id} value={acc.id.toString()}>{acc.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor={`amount-${transaction.id}`}>Amount</Label>
            <Input id={`amount-${transaction.id}`} type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`date-${transaction.id}`}>Date</Label>
            <input 
              id={`date-${transaction.id}`} 
              type="datetime-local" 
              step="1"
              className="flex h-10 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
              value={date} 
              onChange={(e) => setDate(e.target.value)} 
              required 
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`category-${transaction.id}`}>Category</Label>
            <Input id={`category-${transaction.id}`} value={category} onChange={(e) => setCategory(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`description-${transaction.id}`}>Description (Optional)</Label>
            <Input id={`description-${transaction.id}`} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          {error && <p className="text-sm text-destructive font-medium">{error}</p>}
          <Button type="submit" className="w-full">Update Transaction</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
