/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Lock, User as UserIcon, Loader2, ShieldCheck } from "lucide-react";
import api from "@/lib/api";

export default function LandingPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) return;
    api.get("/users/me")
      .then(() => router.push("/dashboard"))
      .catch(() => {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
      });
  }, [router]);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLoggingIn) return;

    const formData = new FormData(e.currentTarget);
    const u = (username || String(formData.get("username") || "")).trim();
    const p = password || String(formData.get("password") || "");

    if (!u || !p) {
      setError("Please enter both username and password.");
      return;
    }

    setError(null);
    setIsLoggingIn(true);
    try {
      const response = await api.post("/auth/login", {
        username: u,
        password: p,
      });
      localStorage.setItem("access_token", response.data.access_token);
      if (response.data.refresh_token) {
        localStorage.setItem("refresh_token", response.data.refresh_token);
      }
      router.push("/dashboard");
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(detail || "Invalid username or password. Please try again.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <main className="min-h-screen bg-white text-[#111827] relative overflow-x-hidden font-sans">
      <div className="relative w-full max-w-6xl mx-auto px-5 sm:px-8 min-h-screen flex flex-col justify-between py-6">
        {/* Top Nav */}
        <nav className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#e3f6eb] border border-[#c5ebd7] flex items-center justify-center p-1.5">
              <img src="/icons_3d/networth.png" alt="VittOS" className="w-full h-full object-contain" />
            </div>
            <span className="text-xl font-semibold tracking-tight text-[#111827]">VittOS</span>
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#109958] bg-[#e3f6eb] border border-[#c5ebd7] px-3 py-1 rounded-full">
            <ShieldCheck className="w-3.5 h-3.5" />
            Personal Finance OS
          </span>
        </nav>

        {/* Main Hero + Login Grid */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center py-8 sm:py-12">
          {/* Left Column: Value Prop & Pastel Feature Cards */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#fef5e7] border border-[#faddb5] w-fit">
              <img src="/icons_3d/sun.png" alt="" className="w-4 h-4 object-contain" />
              <span className="text-xs font-medium text-[#b45309]">Clarity for every rupee</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-semibold tracking-tight text-[#111827] leading-[1.08]">
              Your Wealth, <br />
              <span className="text-[#109958]">Organized Effortlessly.</span>
            </h1>

            <p className="text-sm sm:text-base text-[#64748b] leading-relaxed max-w-xl">
              Track liquid bank balances, credit card billing cycles, mutual funds, split settlements, and cash flow health in one unified workspace.
            </p>

            {/* 3 Pastel Feature Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="rounded-2xl bg-gradient-to-br from-[#e7f7ee] to-[#d9f3e4] p-4 flex flex-col gap-2">
                <img src="/icons_3d/networth.png" alt="Net Worth" className="w-7 h-7 object-contain" />
                <div>
                  <h3 className="text-xs font-semibold text-[#111827]">Net Worth Pulse</h3>
                  <p className="text-[11px] text-[#475569] mt-0.5">Live trajectory across all assets &amp; liabilities.</p>
                </div>
              </div>

              <div className="rounded-2xl bg-gradient-to-br from-[#edf4fe] to-[#e2edfd] p-4 flex flex-col gap-2">
                <img src="/icons_3d/liquid.png" alt="Accounts" className="w-7 h-7 object-contain" />
                <div>
                  <h3 className="text-xs font-semibold text-[#111827]">Smart Accounts</h3>
                  <p className="text-[11px] text-[#475569] mt-0.5">Banks, billing cycles, SIPs &amp; friend splits.</p>
                </div>
              </div>

              <div className="rounded-2xl bg-gradient-to-br from-[#f3edfe] to-[#eae1fd] p-4 flex flex-col gap-2">
                <img src="/icons_3d/invested.png" alt="Insights" className="w-7 h-7 object-contain" />
                <div>
                  <h3 className="text-xs font-semibold text-[#111827]">AI Finance Advisor</h3>
                  <p className="text-[11px] text-[#475569] mt-0.5">Ask questions, log spends &amp; manage tasks.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Sign In Card */}
          <div className="lg:col-span-5 w-full max-w-md mx-auto lg:ml-auto">
            <div className="bg-white border border-[#e4ebe7] rounded-2xl p-6 sm:p-8 shadow-[0_10px_36px_rgba(15,23,42,0.06)]">
              <div className="mb-6">
                <h2 className="text-xl font-semibold text-[#111827] tracking-tight">Sign in to VittOS</h2>
                <p className="text-xs text-[#64748b] mt-1">
                  Enter your username and password to access your dashboard.
                </p>
              </div>

              {error && (
                <div className="mb-4 rounded-xl bg-[#fdeeee] border border-[#f6c5c5] px-3.5 py-2.5 text-xs text-[#dc2626] font-medium">
                  {error}
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="username" className="text-xs font-medium text-[#334155] block">
                    Username
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Enter your username"
                      className="w-full h-10.5 pl-10 pr-3.5 rounded-xl border border-[#e4ebe7] bg-[#f8faf9] focus:bg-white focus:border-[#109958] focus:ring-2 focus:ring-[#109958]/15 text-sm text-[#111827] placeholder-[#94a3b8] outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="password" className="text-xs font-medium text-[#334155] block">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full h-10.5 pl-10 pr-10 rounded-xl border border-[#e4ebe7] bg-[#f8faf9] focus:bg-white focus:border-[#109958] focus:ring-2 focus:ring-[#109958]/15 text-sm text-[#111827] placeholder-[#94a3b8] outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#475569] cursor-pointer"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full h-11 rounded-xl bg-[#109958] hover:bg-[#0d854b] text-white font-medium text-sm flex items-center justify-center gap-2 transition-all shadow-xs disabled:opacity-60 cursor-pointer mt-2"
                >
                  {isLoggingIn ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="text-center sm:text-left text-[11px] text-[#94a3b8] pt-4 border-t border-[#eef2ef]">
          © {new Date().getFullYear()} VittOS. Personal Finance Operating System.
        </footer>
      </div>
    </main>
  );
}
