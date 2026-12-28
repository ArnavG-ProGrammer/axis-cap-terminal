"use client";

import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";

export default function PublicHeader() {
  const { isAuthenticated } = useAuth();
  return (
    <header className="border-b border-[#262626]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="font-bold text-lg tracking-tight text-white">Axis<span className="text-[#34d74a]">Cap</span></Link>
        <nav className="flex items-center gap-5 text-sm font-medium">
          <Link href="/demo" className="text-gray-300 hover:text-white">Demo</Link>
          <Link href={isAuthenticated ? "/dashboard" : "/login"} className="bg-[#34d74a] text-black font-semibold px-4 py-2 rounded-lg hover:bg-[#2bc43f]">
            {isAuthenticated ? "Dashboard" : "Sign in"}
          </Link>
        </nav>
      </div>
    </header>
  );
}
