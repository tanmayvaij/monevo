"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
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
        router.push("/login");
      }
    };
    fetchUser();
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    router.push("/login");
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

      <main>
        {children}
      </main>
    </div>
  );
}
