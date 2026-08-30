"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import api from "@/lib/api";
import { PlusCircle } from "lucide-react";

export function AddTransactionDialog({ onAdd }: { onAdd: () => void }) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0]);
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [accounts, setAccounts] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAccounts = async () => {
      setError(null);
      try {
        const res = await api.get("/accounts");
        setAccounts(res.data);
        if (res.data.length > 0) {
          setAccountId(res.data[0].id.toString());
          const invAccounts = res.data.filter((a: any) => a.type === 'investment');
          if (invAccounts.length > 0) {
            setToAccountId(invAccounts[0].id.toString());
          }
        }
      } catch (err) {
        console.error(err);
      }
    };
    if (open) fetchAccounts();
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    // Auto-fill category if it's an initial balance type and the user left it blank
    let finalCategory = category;
    if (!finalCategory) {
      if (type === 'initial_investment') finalCategory = 'Historical SIP';
      if (type === 'initial_loan_given') finalCategory = 'Past Udhari';
    }

    try {
      await api.post("/transactions", {
        type,
        amount: parseFloat(amount),
        category: finalCategory,
        description,
        date: new Date(date).toISOString(),
        account_id: accountId ? parseInt(accountId) : null,
        to_account_id: (type === 'investment' || type === 'transfer') && toAccountId ? parseInt(toAccountId) : null,
      });
      setOpen(false);
      onAdd();
      setAmount("");
      setCategory("");
      setDescription("");
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.detail || "Failed to add transaction. Please try again.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="gap-2" />}>
        <PlusCircle className="w-4 h-4" /> Add Transaction
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Add Transaction</DialogTitle>
          <DialogDescription>
            Record a new income or expense.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="type">Type</Label>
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
              </SelectContent>
            </Select>
          </div>
          {accounts.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="account">Account</Label>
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
              <Label htmlFor="to_account">Destination Account</Label>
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
            <Label htmlFor="amount">Amount</Label>
            <Input id="amount" type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="date">Date</Label>
            <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="category">Category</Label>
            <Input id="category" value={category} onChange={(e) => setCategory(e.target.value)} required={!type.startsWith('initial_')} placeholder="e.g., Groceries, Salary" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Description (Optional)</Label>
            <Input id="description" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          {error && <p className="text-sm text-destructive font-medium">{error}</p>}
          <Button type="submit" className="w-full">Add Transaction</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
