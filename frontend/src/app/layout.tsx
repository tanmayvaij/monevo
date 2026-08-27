import type { Metadata } from "next";
import { Didact_Gothic } from "next/font/google";
import "./globals.css";

const didactGothic = Didact_Gothic({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "Monevo - Personal Finance",
  description: "Manage your personal finances efficiently with Monevo.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${didactGothic.variable} h-full antialiased dark`}
    >
      <body className={`min-h-full flex flex-col ${didactGothic.className}`}>{children}</body>
    </html>
  );
}
