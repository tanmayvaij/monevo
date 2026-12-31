/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import api from "@/lib/api";
import { Edit2 } from "lucide-react";
import { getCategoriesForType, getCategoryVisuals3D } from "@/lib/categories";

interface EditTransactionDialogProps {
  transaction: any;
  onUpdate: () => void;
  children?: React.ReactNode;
}

export function EditTransactionDialog({ transaction, onUpdate, children }: EditTransactionDialogProps) {
  const getLocalDatetime = (dateStr?: string) => {
    try {
      if (dateStr && typeof dateStr === 'string') {
        const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(dateStr.trim());
        if (!hasTz && dateStr.includes('T')) {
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

  const [splitWithBorrower, setSplitWithBorrower] = useState(false);
  const [splitMode, setSplitMode] = useState<"equal" | "custom">("equal");
  const [selectedBorrowers, setSelectedBorrowers] = useState<string[]>([]);
  const [customSplits, setCustomSplits] = useState<Record<string, string>>({});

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
      const totalAmount = parseFloat(amount);
      
      if (type === 'expense' && splitWithBorrower && selectedBorrowers.length > 0) {
        let totalBorrowerShare = 0;
        const shares: { id: string, amount: number }[] = [];
        
        if (splitMode === 'equal') {
          const perPerson = Math.floor((totalAmount / (selectedBorrowers.length + 1)) * 100) / 100;
          selectedBorrowers.forEach(id => {
            shares.push({ id, amount: perPerson });
            totalBorrowerShare += perPerson;
          });
        } else {
          selectedBorrowers.forEach(id => {
            const share = parseFloat(customSplits[id] || "0");
            shares.push({ id, amount: share });
            totalBorrowerShare += share;
          });
        }
        
        const myShare = totalAmount - totalBorrowerShare;
        if (myShare < 0) throw new Error("Total borrower shares cannot exceed total amount.");
        
        await api.put(`/transactions/${transaction.id}`, {
          type,
          amount: myShare,
          category: category || "Split Expense",
          description: description ? `${description} (My Share)` : "Split Expense (My Share)",
          date: date,
          account_id: accountId ? parseInt(accountId) : null,
          to_account_id: (type === 'investment' || type === 'transfer' || type === 'loan_given' || type === 'loan_repaid' || type === 'reimbursable_expense' || type === 'reimbursement_received' || type === 'income') && toAccountId ? parseInt(toAccountId) : null,
        });
        
        for (const split of shares) {
          if (split.amount <= 0) continue;
          const borrowerName = accounts.find(a => a.id.toString() === split.id)?.name || "Borrower";
          await api.post("/transfers", {
            from_account_id: accountId ? parseInt(accountId) : null,
            to_account_id: parseInt(split.id),
            amount: split.amount,
            category: "Split Shared",
            description: description ? `${description} (${borrowerName}'s Share)` : `Split Expense (${borrowerName}'s Share)`,
            date: date,
          });
        }
      } else {
        await api.put(`/transactions/${transaction.id}`, {
          type,
          amount: totalAmount,
          category,
          description,
          date: date,
          account_id: accountId ? parseInt(accountId) : null,
          to_account_id: (type === 'investment' || type === 'transfer' || type === 'loan_given' || type === 'loan_repaid' || type === 'reimbursable_expense' || type === 'reimbursement_received' || type === 'income') && toAccountId ? parseInt(toAccountId) : null,
        });
      }
      
      setOpen(false);
      onUpdate();
      setSplitWithBorrower(false);
      setSelectedBorrowers([]);
      setCustomSplits({});
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.detail || "Failed to update transaction. Please try again.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {children ? (
        <div onClick={() => setOpen(true)} className="contents cursor-pointer">
          {children}
        </div>
      ) : (
        <Button variant="ghost" size="icon" onClick={() => setOpen(true)} className="h-8 w-8 text-muted-foreground hover:text-foreground">
          <Edit2 className="h-4 w-4" />
        </Button>
      )}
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
                <SelectItem value="loan_given">Split Shared</SelectItem>
                <SelectItem value="initial_loan_given">Initial Loan Balance</SelectItem>
                <SelectItem value="loan_repaid">Split Clear</SelectItem>
                <SelectItem value="initial_balance">Initial Bank Balance</SelectItem>
                {accounts.some(a => a.type === 'company') && (
                  <>
                    <SelectItem value="reimbursable_expense">Reimbursable Expense</SelectItem>
                    <SelectItem value="reimbursement_received">Reimbursement Received</SelectItem>
                  </>
                )}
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

          {(type === 'investment' || type === 'transfer' || type === 'loan_given' || type === 'loan_repaid' || type === 'reimbursable_expense' || type === 'reimbursement_received' || type === 'income') && (
            <div className="space-y-2">
              <Label htmlFor={`to_account-${transaction.id}`}>
                {type === 'income' ? 'Source Entity (Optional)' : (type === 'loan_repaid' || type === 'reimbursement_received' ? 'From' : 'Destination Account')}
              </Label>
              <Select value={toAccountId} onValueChange={(val) => { if (val) setToAccountId(val); }}>
                <SelectTrigger>
                  <SelectValue placeholder={type === 'income' ? 'Select Company' : 'Select destination'}>
                    {accounts.find(a => a.id.toString() === toAccountId)?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {accounts
                    .filter(acc => {
                      if (type === 'income') return acc.type === 'company' || acc.type === 'borrower';
                      if (type === 'investment') return acc.type === 'investment';
                      if (type === 'loan_given' || type === 'loan_repaid') return acc.type === 'borrower';
                      if (type === 'reimbursable_expense' || type === 'reimbursement_received') return acc.type === 'company';
                      return acc.id.toString() !== accountId && acc.type !== 'investment';
                    })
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
            <Select value={category} onValueChange={(val) => { if (val) setCategory(val); }}>
              <SelectTrigger id={`category-${transaction.id}`}>
                <SelectValue placeholder="Select category">
                  {category && (
                    <span className="flex items-center gap-2">
                      <img src={getCategoryVisuals3D(category, type).iconSrc} alt="" className="w-4 h-4 object-contain" />
                      <span>{category}</span>
                    </span>
                  )}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {getCategoriesForType(type, category).map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    <span className="flex items-center gap-2">
                      <img src={getCategoryVisuals3D(cat, type).iconSrc} alt="" className="w-4 h-4 object-contain" />
                      <span>{cat}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`description-${transaction.id}`}>Description (Optional)</Label>
            <Input id={`description-${transaction.id}`} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          {type === 'expense' && (
            <div className="pt-2 pb-2 rounded-lg border border-border p-3 space-y-4 bg-muted/20">
              <div className="flex items-center space-x-2">
                <input 
                  type="checkbox" 
                  id={`split-${transaction.id}`} 
                  checked={splitWithBorrower} 
                  onChange={(e) => setSplitWithBorrower(e.target.checked)}
                  className="rounded border-gray-300 w-4 h-4 text-orange-600 focus:ring-orange-500"
                />
                <Label htmlFor={`split-${transaction.id}`} className="cursor-pointer font-medium text-orange-600">
                  Split bill with a friend?
                </Label>
              </div>
              
              {splitWithBorrower && (
                <div className="space-y-4 pl-6 border-l-2 border-orange-200 mt-2">
                  <div className="flex gap-2 mb-4">
                    <Button 
                      type="button" 
                      variant={splitMode === 'equal' ? 'default' : 'outline'} 
                      size="sm"
                      onClick={() => setSplitMode('equal')}
                      className="flex-1"
                    >
                      Split Equally
                    </Button>
                    <Button 
                      type="button" 
                      variant={splitMode === 'custom' ? 'default' : 'outline'} 
                      size="sm"
                      onClick={() => setSplitMode('custom')}
                      className="flex-1"
                    >
                      Custom Amounts
                    </Button>
                  </div>

                  <div className="space-y-2">
                    <Label>Who is splitting this with you?</Label>
                    <div className="space-y-2 max-h-[150px] overflow-y-auto pr-2">
                      {accounts.filter(a => a.type === 'borrower' || a.type === 'company').map(acc => {
                        const isSelected = selectedBorrowers.includes(acc.id.toString());
                        let displayShare = "0.00";
                        if (isSelected) {
                          if (splitMode === 'equal') {
                            displayShare = (parseFloat(amount || "0") / (selectedBorrowers.length + 1)).toFixed(2);
                          } else {
                            displayShare = customSplits[acc.id.toString()] || "0";
                          }
                        }

                        return (
                          <div key={acc.id} className="flex items-center justify-between p-2 rounded border bg-background">
                            <div className="flex items-center space-x-2 flex-1">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedBorrowers([...selectedBorrowers, acc.id.toString()]);
                                  } else {
                                    setSelectedBorrowers(selectedBorrowers.filter(id => id !== acc.id.toString()));
                                  }
                                }}
                                className="rounded border-gray-300 text-orange-600 focus:ring-orange-500 w-4 h-4"
                              />
                              <span className="font-medium text-sm">{acc.name}</span>
                            </div>
                            
                            {isSelected && splitMode === 'custom' && (
                              <Input
                                type="number"
                                step="0.01"
                                className="w-24 h-8 text-right"
                                placeholder="₹0"
                                value={customSplits[acc.id.toString()] || ""}
                                onChange={(e) => setCustomSplits({ ...customSplits, [acc.id.toString()]: e.target.value })}
                              />
                            )}
                            {isSelected && splitMode === 'equal' && (
                              <span className="text-sm font-medium text-muted-foreground">₹{displayShare}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {selectedBorrowers.length > 0 && (
                    <div className="flex justify-between items-center pt-2 border-t">
                      <span className="text-sm font-medium text-muted-foreground">Your share:</span>
                      <p className="text-sm font-medium text-orange-600 bg-orange-100 px-2 py-1 rounded">
                        ₹{(() => {
                          const t = parseFloat(amount || "0");
                          if (splitMode === 'equal') {
                            return (t - (Math.floor((t / (selectedBorrowers.length + 1)) * 100) / 100) * selectedBorrowers.length).toFixed(2);
                          }
                          const customTotal = selectedBorrowers.reduce((acc, id) => acc + parseFloat(customSplits[id] || "0"), 0);
                          return (t - customTotal).toFixed(2);
                        })()}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          {error && <p className="text-sm text-destructive font-medium">{error}</p>}
          <Button type="submit" className="w-full">Update Transaction</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
