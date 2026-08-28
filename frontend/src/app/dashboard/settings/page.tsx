"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import api from "@/lib/api";

const CURRENCIES = [
  { code: "USD", name: "US Dollar ($)" },
  { code: "EUR", name: "Euro (€)" },
  { code: "GBP", name: "British Pound (£)" },
  { code: "INR", name: "Indian Rupee (₹)" },
  { code: "JPY", name: "Japanese Yen (¥)" },
  { code: "AUD", name: "Australian Dollar (A$)" },
  { code: "CAD", name: "Canadian Dollar (C$)" },
];

export default function SettingsPage() {
  const [currency, setCurrency] = useState("");
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(true);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await api.get("/users/me");
        setCurrency(res.data.currency || "USD");
        setEmailNotificationsEnabled(res.data.email_notifications_enabled ?? true);
      } catch (err) {
        console.error(err);
      } finally {
        setInitialLoading(false);
      }
    };
    fetchUser();
  }, []);

  const handleSave = async () => {
    setLoading(true);
    setSuccess(false);
    try {
      await api.patch("/users/me/preferences", { 
        currency,
        email_notifications_enabled: emailNotificationsEnabled
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
      
      // Force reload to update global formats or use a context (reloading is simpler here)
      window.location.reload();
    } catch (error) {
      console.error("Failed to update currency", error);
    } finally {
      setLoading(false);
    }
  };

  if (initialLoading) {
    return <div className="text-muted-foreground">Loading settings...</div>;
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-bold tracking-tight mb-8">Settings</h1>
      
      <Card>
        <CardHeader>
          <CardTitle>Preferences</CardTitle>
          <CardDescription>Update your regional and application preferences.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label>Display Currency</Label>
            <Select value={currency} onValueChange={(val) => { if (val) setCurrency(val); }}>
              <SelectTrigger>
                <SelectValue placeholder="Select a currency" />
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              This will update how amounts are formatted across the entire dashboard.
            </p>
          </div>
          
          <div className="flex items-center justify-between border rounded-lg p-4">
            <div className="space-y-0.5">
              <Label className="text-base">Email Notifications</Label>
              <p className="text-sm text-muted-foreground">
                Receive daily task reminders and weekly financial summaries.
              </p>
            </div>
            <Switch 
              checked={emailNotificationsEnabled} 
              onCheckedChange={setEmailNotificationsEnabled} 
            />
          </div>
          
          <Button onClick={handleSave} disabled={loading}>
            {loading ? "Saving..." : "Save Preferences"}
          </Button>
          
          {success && <span className="ml-4 text-emerald-500 text-sm">Saved successfully!</span>}
        </CardContent>
      </Card>
    </div>
  );
}
