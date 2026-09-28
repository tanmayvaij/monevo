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
  const getLocalDatetime = (dateStr?: string) => {
    const d = dateStr ? new Date(dateStr) : new Date();
    if (isNaN(d.getTime())) {
      const fallback = new Date();
      const pad = (n: number) => n.toString().padStart(2, '0');
      return `${fallback.getFullYear()}-${pad(fallback.getMonth() + 1)}-${pad(fallback.getDate())}T${pad(fallback.getHours())}:${pad(fallback.getMinutes())}:00`;
    }
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
  };

  const [open, setOpen] = useState(false);
  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(getLocalDatetime());
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [accounts, setAccounts] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  
  const [splitWithBorrower, setSplitWithBorrower] = useState(false);
  const [splits, setSplits] = useState([{ borrowerId: "", amount: "" }]);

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
    
    let finalCategory = category;
    if (!finalCategory) {
      if (type === 'initial_investment') finalCategory = 'Historical SIP';
      if (type === 'initial_loan_given') finalCategory = 'Past Udhari';
    }

    try {
      const totalAmount = parseFloat(amount);
      
      const validSplits = splits.filter(s => s.borrowerId && s.amount);
      if (type === 'expense' && splitWithBorrower && validSplits.length > 0) {
        let totalBorrowerShare = 0;
        validSplits.forEach(s => totalBorrowerShare += parseFloat(s.amount));
        
        const myShare = totalAmount - totalBorrowerShare;
        
        if (myShare < 0) throw new Error("Total borrower shares cannot exceed total amount.");
        
        if (myShare > 0) {
          await api.post("/transactions", {
            type: "expense",
            amount: myShare,
            category: finalCategory || "Split Expense",
            description: description ? `${description} (My Share)` : "Split Expense (My Share)",
            date: date,
            account_id: accountId ? parseInt(accountId) : null,
          });
        }
        
        for (const split of validSplits) {
          const borrowerName = accounts.find(a => a.id.toString() === split.borrowerId)?.name || "Borrower";
          await api.post("/transfers", {
            from_account_id: accountId ? parseInt(accountId) : null,
            to_account_id: parseInt(split.borrowerId),
            amount: parseFloat(split.amount),
            category: "Loan Given",
            description: description ? `${description} (${borrowerName}'s Share)` : `Split Expense (${borrowerName}'s Share)`,
            date: date,
          });
        }
      } else {
        await api.post("/transactions", {
          type,
          amount: totalAmount,
          category: finalCategory,
          description,
          date: date,
          account_id: accountId ? parseInt(accountId) : null,
          to_account_id: (type === 'investment' || type === 'transfer') && toAccountId ? parseInt(toAccountId) : null,
        });
      }
      
      setOpen(false);
      onAdd();
      setAmount("");
      setCategory("");
      setDescription("");
      setSplitWithBorrower(false);
      setSplits([{ borrowerId: "", amount: "" }]);
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.detail || err.message || "Failed to add transaction. Please try again.");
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
            <input 
              id="date" 
              type="datetime-local" 
              step="1"
              className="flex h-10 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
              defaultValue={date} 
              onChange={(e) => setDate(e.target.value)} 
              required 
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="category">Category</Label>
            <Input id="category" value={category} onChange={(e) => setCategory(e.target.value)} required={!type.startsWith('initial_')} placeholder="e.g., Groceries, Salary" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Description (Optional)</Label>
            <Input id="description" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          {type === 'expense' && (
            <div className="pt-2 pb-2 rounded-lg border border-border p-3 space-y-4 bg-muted/20">
              <div className="flex items-center space-x-2">
                <input 
                  type="checkbox" 
                  id="split" 
                  checked={splitWithBorrower} 
                  onChange={(e) => setSplitWithBorrower(e.target.checked)}
                  className="rounded border-gray-300 w-4 h-4 text-orange-600 focus:ring-orange-500"
                />
                <Label htmlFor="split" className="cursor-pointer font-medium text-orange-600">
                  Split bill with a borrower?
                </Label>
              </div>
              
              {splitWithBorrower && (
                <div className="space-y-4 pl-6 border-l-2 border-orange-200 mt-2">
                  {splits.map((split, index) => (
                    <div key={index} className="flex gap-2 items-end">
                      <div className="space-y-2 flex-1">
                        {index === 0 && <Label>Select Borrower</Label>}
                        <Select 
                          value={split.borrowerId} 
                          onValueChange={(val) => {
                            const newSplits = [...splits];
                            newSplits[index].borrowerId = val;
                            setSplits(newSplits);
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Who are you splitting with?">
                              {accounts.find(a => a.id.toString() === split.borrowerId)?.name}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {accounts
                              .filter(acc => acc.type === 'borrower')
                              .map(acc => (
                                <SelectItem key={acc.id} value={acc.id.toString()}>{acc.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2 w-32">
                        {index === 0 && <Label>Share (₹)</Label>}
                        <Input 
                          type="number" 
                          step="0.01" 
                          placeholder="e.g. 500"
                          value={split.amount} 
                          onChange={(e) => {
                            const newSplits = [...splits];
                            newSplits[index].amount = e.target.value;
                            setSplits(newSplits);
                          }} 
                        />
                      </div>
                      {splits.length > 1 && (
                        <Button 
                          type="button" 
                          variant="ghost" 
                          size="icon" 
                          className="h-10 w-10 text-muted-foreground hover:text-destructive shrink-0"
                          onClick={() => {
                            const newSplits = splits.filter((_, i) => i !== index);
                            setSplits(newSplits);
                          }}
                        >
                          ×
                        </Button>
                      )}
                    </div>
                  ))}
                  <div className="flex justify-between items-center pt-2">
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm" 
                      className="text-xs h-7"
                      onClick={() => setSplits([...splits, { borrowerId: "", amount: "" }])}
                    >
                      + Add another person
                    </Button>
                    <p className="text-xs font-medium text-orange-600 bg-orange-100 px-2 py-1 rounded">
                      Your share: ₹{(parseFloat(amount || "0") - splits.reduce((acc, curr) => acc + parseFloat(curr.amount || "0"), 0)).toFixed(2)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && <p className="text-sm text-destructive font-medium">{error}</p>}
          <Button type="submit" className="w-full">Add Transaction</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
