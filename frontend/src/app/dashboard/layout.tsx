"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { Home, Wallet, Plus, BarChart2, User } from "lucide-react";
import api from "@/lib/api";
import "../preview.css";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const response = await api.get("/users/me");
        setUser(response.data);
      } catch (error) {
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
        <div className="brand"><img src="/icon-192x192.png" alt="Monevo" className="w-8 h-8 rounded shadow-sm mr-1 object-contain" /><span>monevo</span></div>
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

      <main className="pb-[100px] md:pb-0">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-[90px] bg-[#0c0f10] border-t border-[#1f2622] flex items-center justify-around px-1 pb-6 pt-3 z-50 rounded-t-[24px]">
        
        <Link href="/dashboard" className={`relative flex flex-col items-center gap-1.5 transition-all ${pathname === '/dashboard' ? 'text-[#a8ff2b]' : 'text-[#777e91]'}`}>
          <Home className="w-[24px] h-[24px]" strokeWidth={pathname === '/dashboard' ? 2 : 1.5} />
          <span className="text-[10px] font-medium tracking-wide">Home</span>
          {pathname === '/dashboard' && (
            <div className="absolute -bottom-[14px] w-[20px] h-[3px] bg-[#a8ff2b] rounded-full shadow-[0_0_8px_rgba(168,255,43,0.8)]" />
          )}
        </Link>

        <Link href="/dashboard/accounts" className={`relative flex flex-col items-center gap-1.5 transition-all ${pathname === '/dashboard/accounts' ? 'text-[#a8ff2b]' : 'text-[#777e91]'}`}>
          <Wallet className="w-[24px] h-[24px]" strokeWidth={pathname === '/dashboard/accounts' ? 2 : 1.5} />
          <span className="text-[10px] font-medium tracking-wide">Accounts</span>
        </Link>

        {/* Center FAB */}
        <div className="relative -top-8 cursor-pointer">
          <div className="relative w-[58px] h-[58px] bg-[#a8ff2b] rounded-full flex items-center justify-center shadow-[0_4px_20px_rgba(168,255,43,0.4)] hover:scale-105 transition-transform active:scale-95">
            <Plus className="w-8 h-8 text-[#0a0a0a]" strokeWidth={2.5} />
          </div>
        </div>

        <Link href="/dashboard/investments" className={`relative flex flex-col items-center gap-1.5 transition-all ${pathname === '/dashboard/investments' ? 'text-[#a8ff2b]' : 'text-[#777e91]'}`}>
          <BarChart2 className="w-[24px] h-[24px]" strokeWidth={pathname === '/dashboard/investments' ? 2 : 1.5} />
          <span className="text-[10px] font-medium tracking-wide">Insights</span>
        </Link>

        <Link href="/dashboard/profile" className={`relative flex flex-col items-center gap-1.5 transition-all ${pathname === '/dashboard/profile' ? 'text-[#a8ff2b]' : 'text-[#777e91]'}`}>
          <User className="w-[24px] h-[24px]" strokeWidth={pathname === '/dashboard/profile' ? 2 : 1.5} />
          <span className="text-[10px] font-medium tracking-wide">Profile</span>
        </Link>

      </nav>
    </div>
  );
}
