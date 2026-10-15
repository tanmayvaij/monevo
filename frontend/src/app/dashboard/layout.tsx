"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { Home, Wallet, Receipt, Sparkles } from "lucide-react";
import api from "@/lib/api";
<<<<<<< HEAD
import { AddTransactionDialog } from "@/components/AddTransactionDialog";
import { mutate } from "swr";
=======
import Image from "next/image";
>>>>>>> f0cd930 (feat: update global styles to use 'Outfit' font and adjust layout)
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

<<<<<<< HEAD
      <main className="pb-[140px] md:pb-0">
        {children}
      </main>

      {/* Mobile Bottom Navigation - Stuck to Screen Edges */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#121618]/95 backdrop-blur-xl border-t border-[#232b28] rounded-t-[24px] shadow-[0_-8px_32px_rgba(0,0,0,0.5)] pt-2.5 pb-5 px-3">
        <div className="grid grid-cols-5 items-center max-w-md mx-auto">
          
          {/* 1. Home */}
          <Link 
            href="/dashboard" 
            className={`flex flex-col items-center justify-center gap-1 py-1 transition-all ${
              pathname === '/dashboard' ? 'text-white' : 'text-[#727a85] hover:text-[#9ea7b3]'
            }`}
          >
            <Home className="w-[23px] h-[23px]" strokeWidth={pathname === '/dashboard' ? 2.2 : 1.6} />
            <span className={`text-[11px] tracking-tight ${pathname === '/dashboard' ? 'font-semibold text-white' : 'font-normal'}`}>
              Home
            </span>
          </Link>

          {/* 2. Accounts */}
          <Link 
            href="/dashboard/accounts" 
            className={`flex flex-col items-center justify-center gap-1 py-1 transition-all ${
              pathname === '/dashboard/accounts' ? 'text-white' : 'text-[#727a85] hover:text-[#9ea7b3]'
            }`}
          >
            <Wallet className="w-[23px] h-[23px]" strokeWidth={pathname === '/dashboard/accounts' ? 2.2 : 1.6} />
            <span className={`text-[11px] tracking-tight ${pathname === '/dashboard/accounts' ? 'font-semibold text-white' : 'font-normal'}`}>
              Accounts
            </span>
          </Link>

          {/* 3. Center Action Button - Vibrant Glowing Circle */}
          <div className="flex items-center justify-center">
            <AddTransactionDialog onAdd={() => {
              mutate('/finance/summary');
              mutate('/accounts');
              mutate('/transactions');
            }}>
              <button
                type="button"
                className="nav-fab-btn w-[52px] h-[52px] rounded-full flex items-center justify-center shadow-[0_4px_22px_rgba(168,255,43,0.45)] hover:scale-105 active:scale-95 transition-transform outline-none cursor-pointer"
                aria-label="Add Transaction"
                style={{ backgroundColor: '#a8ff2b', color: '#0a0e0b' }}
              >
                <Plus className="w-[26px] h-[26px] text-[#0a0e0b]" strokeWidth={2.8} />
              </button>
            </AddTransactionDialog>
          </div>

          {/* 4. Insights */}
          <Link 
            href="/dashboard/investments" 
            className={`flex flex-col items-center justify-center gap-1 py-1 transition-all ${
              pathname === '/dashboard/investments' ? 'text-white' : 'text-[#727a85] hover:text-[#9ea7b3]'
            }`}
          >
            <BarChart2 className="w-[23px] h-[23px]" strokeWidth={pathname === '/dashboard/investments' ? 2.2 : 1.6} />
            <span className={`text-[11px] tracking-tight ${pathname === '/dashboard/investments' ? 'font-semibold text-white' : 'font-normal'}`}>
              Insights
            </span>
          </Link>

          {/* 5. Profile */}
          <Link 
            href="/dashboard/profile" 
            className={`flex flex-col items-center justify-center gap-1 py-1 transition-all ${
              pathname === '/dashboard/profile' ? 'text-white' : 'text-[#727a85] hover:text-[#9ea7b3]'
            }`}
          >
            <User className="w-[23px] h-[23px]" strokeWidth={pathname === '/dashboard/profile' ? 2.2 : 1.6} />
            <span className={`text-[11px] tracking-tight ${pathname === '/dashboard/profile' ? 'font-semibold text-white' : 'font-normal'}`}>
              Profile
            </span>
          </Link>

        </div>
=======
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

>>>>>>> f0cd930 (feat: update global styles to use 'Outfit' font and adjust layout)
      </nav>
    </div>
  );
}
