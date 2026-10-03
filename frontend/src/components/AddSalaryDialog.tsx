import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CalendarIcon, Briefcase } from "lucide-react";
import api from "@/lib/api";

export function AddSalaryDialog({ companyAccount, accounts, onAdd, inline }: { companyAccount: any, accounts: any[], onAdd: () => void, inline?: boolean }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(companyAccount.salary_amount ? companyAccount.salary_amount.toString() : "");
  const [accountId, setAccountId] = useState(companyAccount.salary_account_id ? companyAccount.salary_account_id.toString() : "");
  const [date, setDate] = useState(() => {
    const now = new Date();
    const tzOffset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - tzOffset).toISOString().slice(0, 16);
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !accountId || !date) return;
    
    const parsedAmount = parseFloat(amount);
    if (parsedAmount <= 0) return;

    try {
      await api.post("/transactions", {
        type: 'income',
        amount: parsedAmount,
        category: 'Salary',
        description: `Salary from ${companyAccount.name}`,
        date: new Date(date).toISOString(),
        account_id: parseInt(accountId),
        to_account_id: companyAccount.id
      });

      onAdd();
      setOpen(false);
    } catch (error) {
      console.error("Failed to log salary", error);
    }
  };

  const formContent = (
    <div className="pt-2">
      <form onSubmit={handleSubmit} className={inline ? "space-y-4" : "space-y-4 pt-4"}>
        <div className="space-y-1 bg-secondary/20 p-3 rounded-md border border-border/50">
          <Label className="text-xs text-muted-foreground uppercase tracking-wider">Salary Amount</Label>
          <div className="font-medium text-lg">
            {amount ? `₹${parseFloat(amount).toLocaleString("en-IN")}` : "Not set in account"}
          </div>
        </div>
        <div className="space-y-1 bg-secondary/20 p-3 rounded-md border border-border/50">
          <Label className="text-xs text-muted-foreground uppercase tracking-wider">Deposited To Bank</Label>
          <div className="font-medium">
            {accountId ? (accounts.find(a => a.id.toString() === accountId)?.name || accountId) : "Not set in account"}
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="date">Salary Date</Label>
          <div className="relative">
            <Input 
              id="date" 
              type="datetime-local" 
              value={date} 
              onChange={(e) => setDate(e.target.value)} 
              required 
              className="pl-10"
            />
            <CalendarIcon className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          </div>
        </div>
        <div className={inline ? "mt-4 pt-2" : "mt-6"}>
          <Button type="submit" className="w-full">Log Salary</Button>
        </div>
      </form>
    </div>
  );

  if (inline) {
    return formContent;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger nativeButton={true} render={<Button variant="outline" size="sm" className="w-full mt-4 text-emerald-500 border-emerald-500/30 hover:bg-emerald-500/10" />}>
        <Briefcase className="w-4 h-4 mr-2" /> Log Salary
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Log Salary</DialogTitle>
          <DialogDescription>
            Log a salary payment received from {companyAccount.name}.
          </DialogDescription>
        </DialogHeader>
        {formContent}
      </DialogContent>
    </Dialog>
  );
}
