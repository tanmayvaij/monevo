"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import api from "@/lib/api";
import useSWR, { mutate } from "swr";
import fetcher from "@/lib/fetcher";
import { HandCoins, PlusCircle, CheckCircle, Trash2, Edit } from "lucide-react";

export default function LentMoneyPage() {
  const { data: user, isLoading: loadingUser } = useSWR('/users/me', fetcher);
  const { data: lentMoneys = [], isLoading: loadingLent } = useSWR('/lent-money', fetcher);

  const loading = loadingUser || loadingLent;
  const currency = user?.currency || "USD";

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency,
    }).format(amount);
  };

  const deleteRecord = async (id: number) => {
    if (!confirm("Are you sure you want to delete this record?")) return;
    try {
      await api.delete(`/lent-money/${id}`);
      mutate('/lent-money');
      mutate('/finance/summary');
    } catch (err) {
      console.error(err);
      alert("Failed to delete record");
    }
  };

  const markAsPaid = async (id: number) => {
    try {
      await api.put(`/lent-money/${id}`, { status: "paid" });
      mutate('/lent-money');
      mutate('/finance/summary');
    } catch (err) {
      console.error(err);
      alert("Failed to mark as paid");
    }
  };

  if (loading) return <div className="p-8">Loading lent money records...</div>;

  const totalActive = lentMoneys.filter((l: any) => l.status !== "paid").reduce((acc: number, curr: any) => acc + curr.amount, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Lent Money</h1>
          <p className="text-muted-foreground mt-1">Track money you have lent to friends and family.</p>
        </div>
        <AddLentMoneyDialog onAdd={() => {
          mutate('/lent-money');
          mutate('/finance/summary');
        }} />
      </div>

      <div className="bg-secondary/20 p-4 rounded-lg flex items-center gap-4">
        <HandCoins className="h-8 w-8 text-primary" />
        <div>
          <p className="text-sm text-muted-foreground">Total Active Lent Money</p>
          <p className="text-2xl font-bold">{formatCurrency(totalActive)}</p>
        </div>
      </div>
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {lentMoneys.length === 0 ? (
          <div className="col-span-full py-12 text-center text-muted-foreground border border-dashed rounded-lg bg-secondary/10">
            <HandCoins className="h-10 w-10 mx-auto mb-4 opacity-50" />
            <p>You haven't lent money to anyone yet.</p>
          </div>
        ) : (
          lentMoneys.map((record: any) => (
            <Card key={record.id} className={`hover:border-primary/50 transition-colors group ${record.status === 'paid' ? 'opacity-60' : ''}`}>
              <CardHeader className="flex flex-row items-center gap-4 pb-4 relative">
                <div className={`p-2 rounded-full ${record.status === 'paid' ? 'bg-emerald-500/20 text-emerald-500' : 'bg-orange-500/20 text-orange-500'}`}>
                  {record.status === 'paid' ? <CheckCircle className="h-5 w-5" /> : <HandCoins className="h-5 w-5" />}
                </div>
                <div>
                  <CardTitle className="text-lg">{record.person_name}</CardTitle>
                  <CardDescription className="capitalize">
                    {record.status} • Lent on {new Date(record.date_lent).toLocaleDateString()}
                  </CardDescription>
                </div>
                
                <div className="flex-1" />
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                   <EditLentMoneyDialog record={record} onEdit={() => {
                     mutate('/lent-money');
                     mutate('/finance/summary');
                   }} />
                   <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => deleteRecord(record.id)}>
                     <Trash2 className="h-4 w-4" />
                   </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{formatCurrency(record.amount)}</div>
                {record.notes && <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{record.notes}</p>}
                
                {record.due_date && record.status !== 'paid' && (
                  <div className="mt-3 inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold bg-secondary text-secondary-foreground">
                    Due: {new Date(record.due_date).toLocaleDateString()}
                  </div>
                )}
                
                {record.status !== 'paid' && (
                  <div className="mt-4 pt-4 border-t">
                    <Button variant="outline" className="w-full gap-2 text-emerald-500 hover:text-emerald-600 hover:bg-emerald-50" onClick={() => markAsPaid(record.id)}>
                      <CheckCircle className="h-4 w-4" /> Mark as Paid
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

function AddLentMoneyDialog({ onAdd }: { onAdd: () => void }) {
  const [open, setOpen] = useState(false);
  const [personName, setPersonName] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!personName || !amount) return;
    setLoading(true);
    try {
      const payload: any = { 
        person_name: personName, 
        amount: parseFloat(amount),
        notes: notes || undefined,
        due_date: dueDate ? new Date(dueDate).toISOString() : undefined
      };
      
      await api.post("/lent-money", payload);
      
      setOpen(false);
      setPersonName("");
      setAmount("");
      setNotes("");
      setDueDate("");
      onAdd();
    } catch (err) {
      console.error(err);
      alert("Failed to save record");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="gap-2" />}>
        <PlusCircle className="w-4 h-4" /> New Lent Record
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Lent Money Record</DialogTitle>
          <DialogDescription>
            Record money you have lent to someone.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label>Person's Name</Label>
            <Input 
              value={personName} 
              onChange={(e) => setPersonName(e.target.value)} 
              placeholder="e.g. John Doe" 
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Amount</Label>
            <Input 
              type="number" 
              step="0.01" 
              value={amount} 
              onChange={(e) => setAmount(e.target.value)} 
              placeholder="e.g. 500" 
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Due Date (Optional)</Label>
            <Input 
              type="date"
              value={dueDate} 
              onChange={(e) => setDueDate(e.target.value)} 
            />
          </div>
          <div className="space-y-2">
            <Label>Notes (Optional)</Label>
            <Textarea
              value={notes} 
              onChange={(e) => setNotes(e.target.value)} 
              placeholder="Any details about this loan..." 
            />
          </div>
          
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Saving..." : "Save Record"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditLentMoneyDialog({ record, onEdit }: { record: any, onEdit: () => void }) {
  const [open, setOpen] = useState(false);
  const [personName, setPersonName] = useState(record.person_name);
  const [amount, setAmount] = useState(record.amount.toString());
  const [notes, setNotes] = useState(record.notes || "");
  const [dueDate, setDueDate] = useState(record.due_date ? new Date(record.due_date).toISOString().split('T')[0] : "");
  const [status, setStatus] = useState(record.status);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!personName || !amount) return;
    setLoading(true);
    try {
      const payload: any = { 
        person_name: personName, 
        amount: parseFloat(amount),
        notes: notes || null,
        due_date: dueDate ? new Date(dueDate).toISOString() : null,
        status: status
      };
      
      await api.put(`/lent-money/${record.id}`, payload);
      
      setOpen(false);
      onEdit();
    } catch (err) {
      console.error(err);
      alert("Failed to update record");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-muted hover:text-foreground">
          <Edit className="h-4 w-4" />
        </Button>
      } />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Lent Money</DialogTitle>
          <DialogDescription>
            Update details for this lent money record.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label>Person's Name</Label>
            <Input 
              value={personName} 
              onChange={(e) => setPersonName(e.target.value)} 
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Amount</Label>
            <Input 
              type="number" 
              step="0.01" 
              value={amount} 
              onChange={(e) => setAmount(e.target.value)} 
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={status} onValueChange={(val) => setStatus(val)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="partially_paid">Partially Paid</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Due Date (Optional)</Label>
            <Input 
              type="date"
              value={dueDate} 
              onChange={(e) => setDueDate(e.target.value)} 
            />
          </div>
          <div className="space-y-2">
            <Label>Notes (Optional)</Label>
            <Textarea
              value={notes} 
              onChange={(e) => setNotes(e.target.value)} 
            />
          </div>
          
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Saving..." : "Save Changes"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
