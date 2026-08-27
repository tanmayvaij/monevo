import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Wallet } from "lucide-react";

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen bg-background">
      <header className="px-6 h-16 flex items-center justify-between border-b bg-background sticky top-0 w-full z-50">
        <div className="flex items-center gap-2 text-primary font-bold text-xl">
          <Wallet className="w-6 h-6" />
          <span>Monevo</span>
        </div>
        <nav className="flex gap-4">
          <Link href="/login">
            <Button variant="ghost">Login</Button>
          </Link>
          <Link href="/register">
            <Button>Get Started</Button>
          </Link>
        </nav>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center text-center px-4 pt-16">
        <div className="max-w-3xl space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-1000">
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-foreground">
            Master Your Finances with <span className="text-primary">Monevo</span>
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Take control of your money. Track your expenses, set budgets, and achieve your financial goals with our intuitive and beautiful personal finance manager.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-8">
            <Link href="/register">
              <Button size="lg" className="h-14 px-8 text-lg rounded-full">
                Start for Free
              </Button>
            </Link>
          </div>
        </div>
      </main>

      <footer className="py-6 text-center border-t text-muted-foreground">
        <p>© {new Date().getFullYear()} Monevo. All rights reserved.</p>
      </footer>
    </div>
  );
}
