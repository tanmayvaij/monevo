"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Wallet, LineChart, Sparkles, Target, Activity, CreditCard, Landmark, Star, Lightbulb, Shield, Calendar, Building2, Loader2 } from "lucide-react";
import Image from "next/image";
import { auth, googleProvider } from "@/lib/firebase";
import { signInWithPopup, onAuthStateChanged } from "firebase/auth";
import api from "@/lib/api";

export default function LandingPage() {
  const router = useRouter();
  const [isHovered, setIsHovered] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user && localStorage.getItem("access_token")) {
        router.push("/dashboard");
      }
    });
    return () => unsubscribe();
  }, [router]);

  const handleGoogleLogin = async () => {
    if (isLoggingIn) return;
    try {
      setIsLoggingIn(true);
      const result = await signInWithPopup(auth, googleProvider);
      const token = await result.user.getIdToken();
      
      const response = await api.post("/auth/firebase", { token });
      localStorage.setItem("access_token", response.data.access_token);
      localStorage.setItem("refresh_token", response.data.refresh_token);
      
      router.push("/dashboard");
    } catch (error) {
      console.error("Failed to sign in with Google:", error);
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#070b08] text-white relative overflow-x-hidden font-sans selection:bg-[#a8ff2b] selection:text-black">
      {/* Background Orbits */}
      <div className="absolute top-[10%] right-[10%] w-[60vw] h-[60vw] border border-[#a8ff2b]/20 rounded-full pointer-events-none opacity-50 hidden md:block animate-[spin_60s_linear_infinite]" />
      <div className="absolute top-[15%] right-[15%] w-[50vw] h-[50vw] border border-[#a8ff2b]/10 rounded-full pointer-events-none opacity-50 hidden md:block animate-[spin_40s_linear_infinite_reverse]" />
      
      {/* Container */}
      <div className="relative w-full mx-auto px-6 md:px-[6vw] lg:px-[8vw] min-h-screen flex flex-col pb-4">
        
        {/* Nav */}
        <nav className="flex items-center justify-center md:justify-between py-4 md:py-6">
          <div className="flex items-center gap-3">
            <img src="/icon-512x512.png" alt="VittOS" className="w-10 h-10 mix-blend-screen" />
            <span className="text-2xl font-bold tracking-tight">VittOS</span>
          </div>
        </nav>

        {/* Main Content */}
        <div className="flex-1 flex flex-col md:grid md:grid-cols-2 gap-2 md:gap-8 items-center mt-0">
          
          {/* Left Column (Text & Desktop CTA) */}
          <div className="flex flex-col gap-3 md:gap-6 z-10 w-full">
            
            <div className="hidden md:inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#111c14] border border-[#a8ff2b]/30 w-fit">
              <Sparkles className="w-4 h-4 text-[#a8ff2b]" />
              <span className="text-xs font-semibold text-[#a8ff2b]">Your Personal Finance Companion</span>
            </div>
            
            <h1 className="text-[52px] leading-[1.0] md:text-[60px] lg:text-[76px] font-bold md:leading-[1.05] tracking-tight text-center md:text-left mt-2 md:mt-0">
              Your Money <br />
              <span className="text-[#a8ff2b]">
                in One Place
              </span>
            </h1>
            
            <p className="text-lg md:text-xl text-white/60 leading-relaxed max-w-[540px] text-center md:text-left mx-auto md:mx-0">
              Track accounts, expenses, investments and more with AI-driven insights.
            </p>

            {/* Mobile Hero Visual (Rendered between text and features on mobile) */}
            <div className="relative w-full flex justify-center z-20 md:hidden py-10">
              <img 
                src="/hero-mockup.png" 
                alt="VittOS App Mockup Mobile" 
                className="w-full max-w-[115%] h-auto object-contain transition-transform duration-1000 scale-[1.05]" 
              />
            </div>

            {/* Mobile Features Grid (3 Columns) */}
            <div className="grid grid-cols-3 gap-2 w-full md:hidden px-1">
              {[
                { icon: Activity, title: "Automated\nTracking" },
                { icon: LineChart, title: "Smart\nInvesting" },
                { icon: Shield, title: "Bank-grade\nSecurity" }
              ].map((f, i) => (
                <div key={i} className="flex flex-col items-center text-center gap-2">
                  <div className="w-10 h-10 rounded-xl bg-transparent border border-[#2a3f2b] flex items-center justify-center mb-1">
                    <f.icon className="w-5 h-5 text-[#a8ff2b]" />
                  </div>
                  <span className="text-[11px] font-medium text-white/80 whitespace-pre-line leading-tight">{f.title}</span>
                </div>
              ))}
            </div>

            {/* Mobile Bottom CTA */}
            <button 
              onClick={handleGoogleLogin}
              disabled={isLoggingIn}
              className="flex md:hidden w-full py-4 rounded-[20px] bg-[#a8ff2b] text-black font-bold text-[17px] justify-center items-center gap-2 mt-4 mb-4 hover:bg-[#92e620] active:scale-95 transition-transform disabled:opacity-70 disabled:active:scale-100"
            >
              {isLoggingIn ? "Signing in..." : "Get Started Free"}
              {isLoggingIn ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
            </button>
            
            {/* Desktop-only Action Buttons */}
            <div className="hidden md:flex flex-col sm:flex-row items-start sm:items-center gap-5 pt-2">
              <button 
                onClick={handleGoogleLogin}
                disabled={isLoggingIn}
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
                className="group flex items-center justify-center gap-2 px-8 py-4 rounded-full bg-[#a8ff2b] text-black font-bold text-lg transition-transform hover:scale-[1.02] disabled:opacity-70 disabled:hover:scale-100"
              >
                {isLoggingIn ? "Signing in..." : "Get Started Free"}
                {isLoggingIn ? (
                  <Loader2 className={`w-5 h-5 animate-spin`} />
                ) : (
                  <ArrowRight className={`w-5 h-5 transition-transform duration-300 ${isHovered ? 'translate-x-1' : ''}`} />
                )}
              </button>
            </div>

            {/* Desktop-only Social Proof */}
            <div className="hidden md:flex flex-col sm:flex-row items-start sm:items-center gap-6 pt-4">
              <div className="flex -space-x-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="w-10 h-10 rounded-full border-2 border-[#070b08] bg-gray-600 overflow-hidden">
                    <img src={`https://i.pravatar.cc/100?img=${i + 10}`} alt="User" />
                  </div>
                ))}
                <div className="w-10 h-10 rounded-full border-2 border-[#070b08] bg-[#1a2b1f] text-[#a8ff2b] text-xs font-bold flex items-center justify-center">
                  +5k
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} className="w-4 h-4 fill-yellow-500 text-yellow-500" />
                  ))}
                </div>
                <span className="text-sm font-medium text-white/70">Trusted by 5,000+ users</span>
              </div>
            </div>

            {/* Desktop-only Feature Mini Row */}
            <div className="hidden md:grid grid-cols-2 sm:grid-cols-4 gap-4 lg:gap-6 pt-4 lg:pt-8 mt-auto">
              {[
                { icon: Landmark, title: "Automated Tracking", desc: "Syncs 10,000+ banks" },
                { icon: LineChart, title: "Smart Investing", desc: "Optimize your portfolio" },
                { icon: Lightbulb, title: "AI Insights", desc: "Personalized recommendations" },
                { icon: Shield, title: "Bank-grade Security", desc: "Your data stays safe" }
              ].map((f, i) => (
                <div key={i} className="flex flex-col gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#111c14] border border-[#1a2b1f] flex items-center justify-center shrink-0">
                    <f.icon className="w-5 h-5 text-[#a8ff2b]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white/90 leading-tight mb-1">{f.title}</h3>
                    <p className="text-[11px] text-white/50 leading-snug">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>

          </div>

          {/* Right Column (Hero Visual - Desktop) */}
          <div className="relative w-full h-full hidden md:flex items-center justify-center z-20">
            <img 
              src="/hero-mockup.png" 
              alt="VittOS App Mockup" 
              className="w-full max-w-[110%] h-auto object-contain transition-transform duration-1000 hover:scale-[1.03] animate-[fade-in_1s_ease-out]" 
            />
          </div>
        </div>
      </div>
    </main>
  );
}
