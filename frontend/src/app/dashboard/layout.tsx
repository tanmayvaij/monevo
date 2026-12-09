"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
  Home,
  Wallet,
  ArrowLeftRight,
  CheckSquare,
  Mail,
  Sparkles,
  Settings,
  LogOut,
} from "lucide-react";
import api from "@/lib/api";
import "../preview.css";

interface User {
  name?: string;
  full_name?: string;
  email?: string;
  currency?: string;
  [key: string]: unknown;
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const response = await api.get("/users/me");
        setUser(response.data);
      } catch {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        router.push("/");
      }
    };
    fetchUser();
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    router.push("/");
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white text-[#64748b] text-sm">
        Loading VittOS...
      </div>
    );
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <nav className="flex flex-col flex-1 relative z-10">
          <Link className={`nav ${pathname === "/dashboard" ? "active" : ""}`} href="/dashboard">
            <span className="navicon"><Home className="w-4 h-4" /></span>
            <span>Overview</span>
          </Link>
          <Link className={`nav ${pathname === "/dashboard/transactions" ? "active" : ""}`} href="/dashboard/transactions">
            <span className="navicon"><ArrowLeftRight className="w-4 h-4" /></span>
            <span>Transactions</span>
          </Link>
          <Link className={`nav ${pathname === "/dashboard/accounts" ? "active" : ""}`} href="/dashboard/accounts">
            <span className="navicon"><Wallet className="w-4 h-4" /></span>
            <span>Accounts</span>
          </Link>
          <Link className={`nav ${pathname === "/dashboard/tasks" ? "active" : ""}`} href="/dashboard/tasks">
            <span className="navicon"><CheckSquare className="w-4 h-4" /></span>
            <span>Tasks</span>
          </Link>
          <Link className={`nav ${pathname === "/dashboard/mail" ? "active" : ""}`} href="/dashboard/mail">
            <span className="navicon"><Mail className="w-4 h-4" /></span>
            <span>Mailbox</span>
          </Link>
          <Link className={`nav ${pathname === "/dashboard/assistant" ? "active" : ""}`} href="/dashboard/assistant">
            <span className="navicon"><Sparkles className="w-4 h-4" /></span>
            <span>AI Assistant</span>
          </Link>
          <Link className={`nav ${pathname === "/dashboard/settings" ? "active" : ""}`} href="/dashboard/settings">
            <span className="navicon"><Settings className="w-4 h-4" /></span>
            <span>Settings</span>
          </Link>
          <button
            type="button"
            className="nav text-left w-full cursor-pointer border-0 bg-transparent"
            onClick={handleLogout}
          >
            <span className="navicon"><LogOut className="w-4 h-4" /></span>
            <span>Logout</span>
          </button>
        </nav>
      </aside>

      <main className="overflow-x-hidden">
        <div className="relative z-10">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-[64px] bg-white/95 backdrop-blur-lg border-t border-[#e4ebe7] flex items-center justify-around px-3 z-50 rounded-t-[16px] shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
        <Link href="/dashboard" className={`relative flex flex-col items-center gap-1 transition-all ${pathname === "/dashboard" ? "text-[#109958]" : "text-[#64748b] hover:text-[#111827]"}`}>
          <Home className="w-[20px] h-[20px]" strokeWidth={pathname === "/dashboard" ? 2.2 : 1.7} />
          <span className="text-[10px] font-medium tracking-wide">Overview</span>
          {pathname === "/dashboard" && (
            <div className="absolute -bottom-1.5 w-[16px] h-[2.5px] bg-[#109958] rounded-full" />
          )}
        </Link>

        <Link href="/dashboard/accounts" className={`relative flex flex-col items-center gap-1 transition-all ${pathname === "/dashboard/accounts" ? "text-[#109958]" : "text-[#64748b] hover:text-[#111827]"}`}>
          <Wallet className="w-[20px] h-[20px]" strokeWidth={pathname === "/dashboard/accounts" ? 2.2 : 1.7} />
          <span className="text-[10px] font-medium tracking-wide">Accounts</span>
          {pathname === "/dashboard/accounts" && (
            <div className="absolute -bottom-1.5 w-[16px] h-[2.5px] bg-[#109958] rounded-full" />
          )}
        </Link>

        <Link href="/dashboard/transactions" className={`relative flex flex-col items-center gap-1 transition-all ${pathname === "/dashboard/transactions" ? "text-[#109958]" : "text-[#64748b] hover:text-[#111827]"}`}>
          <ArrowLeftRight className="w-[20px] h-[20px]" strokeWidth={pathname === "/dashboard/transactions" ? 2.2 : 1.7} />
          <span className="text-[10px] font-medium tracking-wide">Ledger</span>
          {pathname === "/dashboard/transactions" && (
            <div className="absolute -bottom-1.5 w-[16px] h-[2.5px] bg-[#109958] rounded-full" />
          )}
        </Link>

        <Link href="/dashboard/assistant" className={`relative flex flex-col items-center gap-1 transition-all ${pathname === "/dashboard/assistant" ? "text-[#109958]" : "text-[#64748b] hover:text-[#111827]"}`}>
          <Sparkles className="w-[20px] h-[20px]" strokeWidth={pathname === "/dashboard/assistant" ? 2.2 : 1.7} />
          <span className="text-[10px] font-medium tracking-wide">Advisor</span>
          {pathname === "/dashboard/assistant" && (
            <div className="absolute -bottom-1.5 w-[16px] h-[2.5px] bg-[#109958] rounded-full" />
          )}
        </Link>
      </nav>
    </div>
  );
}
