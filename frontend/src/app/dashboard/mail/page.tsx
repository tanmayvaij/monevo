"use client";

import { useState } from "react";
import useSWR, { mutate } from "swr";
import api from "@/lib/api";
import fetcher from "@/lib/fetcher";
import { format } from "date-fns";
import { Plus, Mail, Sparkles, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface SentEmail {
  id: number;
  to_email: string;
  subject: string;
  body: string;
  sent_at: string;
}

export default function MailPage() {
  const { data: emails = [], isLoading } = useSWR<SentEmail[]>("/mail", fetcher);
  
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [toEmail, setToEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  const [isDrafting, setIsDrafting] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const handleDraftWithAI = async () => {
    if (!toEmail || !subject) {
      setErrorMsg("Please enter a recipient and a subject first.");
      return;
    }
    
    setErrorMsg(null);
    setIsDrafting(true);
    try {
      const res = await api.post("/mail/draft", {
        to_email: toEmail,
        subject: subject
      });
      
      setBody(res.data.content);
    } catch (error) {
      console.error("Failed to draft email", error);
      setErrorMsg("Failed to draft email with AI.");
    } finally {
      setIsDrafting(false);
    }
  };

  const handleSend = async () => {
    if (!toEmail || !subject || !body) return;
    
    setErrorMsg(null);
    setIsSending(true);
    try {
      // Replace newlines with <br> for HTML email
      const htmlBody = body.replace(/\n/g, "<br>");
      
      await api.post("/mail/send", {
        to_email: toEmail,
        subject,
        body: htmlBody
      });
      
      mutate("/mail");
      setIsComposeOpen(false);
      setToEmail("");
      setSubject("");
      setBody("");
    } catch (error) {
      console.error("Failed to send email", error);
      setErrorMsg("Failed to send email. Please check the recipient and try again.");
    } finally {
      setIsSending(false);
    }
  };

  if (isLoading) return <div className="p-8">Loading mailbox...</div>;

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Mailbox</h1>
          <p className="text-muted-foreground mt-1">View your sent emails and compose new ones.</p>
        </div>
        <Button onClick={() => setIsComposeOpen(true)} className="gap-2">
          <Plus className="w-4 h-4" /> Compose
        </Button>
      </div>

      <div className="space-y-4">
        {emails.length === 0 ? (
          <div className="text-center py-20 border rounded-lg bg-card text-muted-foreground flex flex-col items-center">
            <Mail className="w-12 h-12 opacity-20 mb-4" />
            <p>Your outbox is empty.</p>
            <p className="text-sm">Emails you send will appear here.</p>
          </div>
        ) : (
          emails.map((email) => (
            <Card key={email.id}>
              <CardHeader className="py-4">
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="text-lg">{email.subject}</CardTitle>
                    <CardDescription className="mt-1">
                      To: {email.to_email}
                    </CardDescription>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {format(new Date(email.sent_at), "MMM d, h:mm a")}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <div 
                  className="text-sm text-foreground bg-muted/30 p-4 rounded-md border"
                  dangerouslySetInnerHTML={{ __html: email.body }}
                />
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Dialog open={isComposeOpen} onOpenChange={setIsComposeOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Compose Email</DialogTitle>
            <DialogDescription>
              Send an email from your custom domain.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {errorMsg && (
              <div className="rounded-md bg-destructive/15 border border-destructive/30 px-3 py-2 text-xs text-destructive">
                {errorMsg}
              </div>
            )}
            <div className="space-y-2">
              <Label>To</Label>
              <Input 
                placeholder="recipient@example.com" 
                type="email"
                value={toEmail}
                onChange={(e) => setToEmail(e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label>Subject</Label>
              <Input 
                placeholder="Email subject..." 
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Message</Label>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="h-7 text-xs gap-1 border-blue-500/30 text-blue-500 hover:bg-blue-500/10 hover:text-blue-600"
                  onClick={handleDraftWithAI}
                  disabled={isDrafting}
                >
                  <Sparkles className="w-3 h-3" />
                  {isDrafting ? "Drafting..." : "Draft with AI"}
                </Button>
              </div>
              <Textarea 
                placeholder="Type your message here..." 
                className="min-h-[200px]"
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsComposeOpen(false)}>Cancel</Button>
            <Button onClick={handleSend} disabled={isSending || !toEmail || !subject || !body} className="gap-2">
              <Send className="w-4 h-4" />
              {isSending ? "Sending..." : "Send Email"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
