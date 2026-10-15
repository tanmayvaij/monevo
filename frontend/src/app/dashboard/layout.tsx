"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { Home, Wallet, Receipt, Sparkles } from "lucide-react";
import api from "@/lib/api";
import Image from "next/image";
import "../preview.css";

interface User {
  name?: string;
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

  if (!user) return <div className="min-h-screen flex items-center justify-center bg-[#0b0e0f] text-[#8d9590]">Loading...</div>;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><Image src="/icon-192x192.png" alt="Monevo" width={32} height={32} className="w-8 h-8 rounded shadow-sm mr-1 object-contain" /><span>monevo</span></div>
        <div className="navlabel">Finance</div>
        <Link className={`nav ${pathname === '/dashboard' ? 'active' : ''}`} href="/dashboard"><span className="navicon">⌂</span><span>Overview</span></Link>
        <Link className={`nav ${pathname === '/dashboard/accounts' ? 'active' : ''}`} href="/dashboard/accounts"><span className="navicon">▣</span><span>Accounts</span></Link>
        <Link className={`nav ${pathname === '/dashboard/transactions' ? 'active' : ''}`} href="/dashboard/transactions"><span className="navicon">☷</span><span>Transactions</span></Link>
        <Link className={`nav ${pathname === '/dashboard/budgets' ? 'active' : ''}`} href="/dashboard/budgets"><span className="navicon">♧</span><span>Budgets</span></Link>
        <Link className={`nav ${pathname === '/dashboard/goals' ? 'active' : ''}`} href="/dashboard/goals"><span className="navicon">♡</span><span>Goals</span></Link>
        <Link className={`nav ${pathname === '/dashboard/investments' ? 'active' : ''}`} href="/dashboard/investments"><span className="navicon">⌁</span><span>Investments</span></Link>
        <div className="navlabel">Productivity</div>
        <Link className={`nav ${pathname === '/dashboard/tasks' ? 'active' : ''}`} href="/dashboard/tasks"><span className="navicon">✓</span><span>Tasks</span></Link>
        <Link className={`nav ${pathname === '/dashboard/mail' ? 'active' : ''}`} href="/dashboard/mail"><span className="navicon">✉</span><span>Mailbox</span></Link>
        <div className="navlabel">Workspace</div>
        <Link className={`nav ${pathname === '/dashboard/assistant' ? 'active' : ''}`} href="/dashboard/assistant"><span className="navicon">✦</span><span>AI Assistant</span></Link>
        <a className="nav cursor-pointer" onClick={handleLogout}><span className="navicon">⚙</span><span>Logout</span></a>
        <div className="profile">
          <div className="avatar">{user.name ? user.name.charAt(0).toUpperCase() : 'U'}</div>
          <div><b>{user.name || 'User'}</b><small>{user.email}</small></div>
        </div>
      </aside>

      <main className="pb-[84px] md:pb-0">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-[64px] bg-[#0c0f10]/95 backdrop-blur-lg border-t border-[#1f262b] flex items-center justify-around px-3 z-50 rounded-t-[16px]">
        
        <Link href="/dashboard" className={`relative flex flex-col items-center gap-1 transition-all ${pathname === '/dashboard' ? 'text-[#b7ff45]' : 'text-[#777e91] hover:text-[#f4f6f2]'}`}>
          <Home className="w-[20px] h-[20px]" strokeWidth={pathname === '/dashboard' ? 2.2 : 1.6} />
          <span className="text-[10px] font-semibold tracking-wide">Overview</span>
          {pathname === '/dashboard' && (
            <div className="absolute -bottom-1.5 w-[16px] h-[2.5px] bg-[#b7ff45] rounded-full shadow-[0_0_8px_rgba(183,255,69,0.8)]" />
          )}
        </Link>

        <Link href="/dashboard/accounts" className={`relative flex flex-col items-center gap-1 transition-all ${pathname === '/dashboard/accounts' ? 'text-[#b7ff45]' : 'text-[#777e91] hover:text-[#f4f6f2]'}`}>
          <Wallet className="w-[20px] h-[20px]" strokeWidth={pathname === '/dashboard/accounts' ? 2.2 : 1.6} />
          <span className="text-[10px] font-semibold tracking-wide">Accounts</span>
          {pathname === '/dashboard/accounts' && (
            <div className="absolute -bottom-1.5 w-[16px] h-[2.5px] bg-[#b7ff45] rounded-full shadow-[0_0_8px_rgba(183,255,69,0.8)]" />
          )}
        </Link>

        <Link href="/dashboard/transactions" className={`relative flex flex-col items-center gap-1 transition-all ${pathname === '/dashboard/transactions' ? 'text-[#b7ff45]' : 'text-[#777e91] hover:text-[#f4f6f2]'}`}>
          <Receipt className="w-[20px] h-[20px]" strokeWidth={pathname === '/dashboard/transactions' ? 2.2 : 1.6} />
          <span className="text-[10px] font-semibold tracking-wide">Ledger</span>
          {pathname === '/dashboard/transactions' && (
            <div className="absolute -bottom-1.5 w-[16px] h-[2.5px] bg-[#b7ff45] rounded-full shadow-[0_0_8px_rgba(183,255,69,0.8)]" />
          )}
        </Link>

        <Link href="/dashboard/assistant" className={`relative flex flex-col items-center gap-1 transition-all ${pathname === '/dashboard/assistant' ? 'text-[#b7ff45]' : 'text-[#777e91] hover:text-[#f4f6f2]'}`}>
          <Sparkles className="w-[20px] h-[20px]" strokeWidth={pathname === '/dashboard/assistant' ? 2.2 : 1.6} />
          <span className="text-[10px] font-semibold tracking-wide">Advisor</span>
          {pathname === '/dashboard/assistant' && (
            <div className="absolute -bottom-1.5 w-[16px] h-[2.5px] bg-[#b7ff45] rounded-full shadow-[0_0_8px_rgba(183,255,69,0.8)]" />
          )}
        </Link>

      </nav>
    </div>
  );
}
