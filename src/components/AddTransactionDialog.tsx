/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import api from "@/lib/api";
import { PlusCircle } from "lucide-react";
import { getCategoriesForType, getCategoryVisuals3D } from "@/lib/categories";

export function AddTransactionDialog({ onAdd, children, inline, defaultAccountId }: { onAdd: () => void, children?: React.ReactNode, inline?: boolean, defaultAccountId?: string }) {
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
  const [category, setCategory] = useState("Food");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(getLocalDatetime());
  const [accountId, setAccountId] = useState(defaultAccountId || "");
  const [toAccountId, setToAccountId] = useState("");
  const [accounts, setAccounts] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  
  const [splitWithBorrower, setSplitWithBorrower] = useState(false);
  const [splitMode, setSplitMode] = useState<"equal" | "custom">("equal");
  const [selectedBorrowers, setSelectedBorrowers] = useState<string[]>([]);
  const [customSplits, setCustomSplits] = useState<Record<string, string>>({});

  useEffect(() => {
    const fetchAccounts = async () => {
      setError(null);
      try {
        const res = await api.get("/accounts");
        setAccounts(res.data);
        if (res.data.length > 0) {
          const preferredDefault =
            res.data.find((a: { id: number; type: string }) => ['savings', 'cash'].includes(a.type)) ||
            res.data.find((a: { id: number; type: string }) => a.type !== 'investment') ||
            res.data[0];
          setAccountId(prev => {
            if (prev) {
              const prevAcc = res.data.find((a: { id: number; type: string }) => a.id.toString() === prev);
              if (prevAcc && (type === 'initial_investment' ? prevAcc.type === 'investment' : prevAcc.type !== 'investment')) {
                return prev;
              }
            }
            return defaultAccountId || preferredDefault.id.toString();
          });
          if (type === 'investment') {
            const invAccounts = res.data.filter((a: { id: number; type: string }) => a.type === 'investment');
            setToAccountId(invAccounts.length > 0 ? invAccounts[0].id.toString() : "none");
          } else {
            setToAccountId("none");
          }
        }
      } catch (err) {
        console.error(err);
      }
    };
    if (open || inline) fetchAccounts();
  }, [open, inline]);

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
        await api.post("/transactions", {
          type,
          amount: totalAmount,
          category: finalCategory,
          description,
          date: date,
          account_id: accountId ? parseInt(accountId) : null,
          to_account_id: (type === 'investment' || type === 'transfer' || type === 'loan_given' || type === 'loan_repaid' || type === 'reimbursable_expense' || type === 'reimbursement_received' || type === 'income') && toAccountId && toAccountId !== 'none' ? parseInt(toAccountId) : null,
        });
      }
      
      setOpen(false);
      onAdd();
      setAmount("");
      setCategory(getCategoriesForType(type)[0] || "Food");
      setDescription("");
      setSplitWithBorrower(false);
      setSelectedBorrowers([]);
      setCustomSplits({});
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.detail || err.message || "Failed to add transaction. Please try again.");
    }
  };

  const formContent = (
    <form onSubmit={handleSubmit} className={inline ? "space-y-4" : "space-y-4 pt-4"}>
          <div className="space-y-2">
            <Label htmlFor="type">Type</Label>
            <Select
              value={type}
              onValueChange={(val) => {
                if (!val) return;
                setType(val);
                const validCats = getCategoriesForType(val);
                if (!validCats.includes(category)) {
                  setCategory(validCats[0] || "Other");
                }
                if (accounts.length > 0 && !defaultAccountId) {
                  const currentAcc = accounts.find(a => a.id.toString() === accountId);
                  if (val === 'initial_investment' && currentAcc?.type !== 'investment') {
                    const inv = accounts.find(a => a.type === 'investment');
                    if (inv) setAccountId(inv.id.toString());
                  } else if (val !== 'initial_investment' && currentAcc?.type === 'investment') {
                    const nonInv = accounts.find(a => ['savings', 'cash'].includes(a.type)) || accounts.find(a => a.type !== 'investment');
                    if (nonInv) setAccountId(nonInv.id.toString());
                  }
                }
                if (val === 'investment') {
                  const inv = accounts.find(a => a.type === 'investment');
                  setToAccountId(inv ? inv.id.toString() : "none");
                } else if (val === 'reimbursable_expense' || val === 'reimbursement_received') {
                  const comp = accounts.find(a => a.type === 'company');
                  setToAccountId(comp ? comp.id.toString() : "none");
                } else {
                  setToAccountId("none");
                }
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="expense">Expense</SelectItem>
                <SelectItem value="income">Income</SelectItem>
                <SelectItem value="investment">Investment</SelectItem>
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
          
          {(type === 'investment' || type === 'transfer' || type === 'loan_given' || type === 'loan_repaid' || type === 'reimbursable_expense' || type === 'reimbursement_received' || type === 'income') && (
            <div className="space-y-2">
              <Label htmlFor="to_account">
                {type === 'income' ? 'Source Entity (Optional)' : (type === 'loan_repaid' || type === 'reimbursement_received' ? 'From' : 'Destination Account')}
              </Label>
              <Select value={toAccountId} onValueChange={(val) => { if (val) setToAccountId(val); }}>
                <SelectTrigger>
                  <SelectValue placeholder={type === 'income' ? 'None (Optional)' : 'Select destination'}>
                    {toAccountId === "none" ? "None" : accounts.find(a => a.id.toString() === toAccountId)?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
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
            <Select value={category} onValueChange={(val) => { if (val) setCategory(val); }}>
              <SelectTrigger id="category">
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
            <Label htmlFor="description">Description (Optional)</Label>
            <Input id="description" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          {type === 'expense' && (() => {
            const selectedAccount = accounts.find(a => a.id.toString() === accountId);
            const isExcludedAccount = ['borrower', 'company', 'investment'].includes(selectedAccount?.type);
            return !isExcludedAccount;
          })() && (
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
          <Button type="submit" className="w-full">Add Transaction</Button>
        </form>
  );

  if (inline) {
    return formContent;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger nativeButton={true} render={
        children ? (children as React.ReactElement) : <Button className="gap-2" />
      }>
        {!children && <><PlusCircle className="w-4 h-4" /> Add Transaction</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Add Transaction</DialogTitle>
          <DialogDescription>
            Record a new income or expense.
          </DialogDescription>
        </DialogHeader>
        {formContent}
      </DialogContent>
    </Dialog>
  );
}
