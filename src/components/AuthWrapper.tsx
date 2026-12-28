"use client";

import React, { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/lib/AuthContext';

import Sidebar from "@/components/Sidebar";
import TopNav from "@/components/TopNav";
import TermsModal from "@/components/TermsModal";

// Pages anyone can open without an account.
const PUBLIC_ROUTES = ['/', '/login', '/privacy', '/terms', '/about', '/demo'];

export default function AuthWrapper({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, user } = useAuth();
  // Open beside the page on a laptop, closed on a phone where it would cover the page.
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => typeof window === 'undefined' || window.innerWidth >= 1024);
  const [showTcs, setShowTcs] = useState(false);

  useEffect(() => {
    if (window.innerWidth < 1024) setIsSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    // Strict Global Auth Enforcement
    if (isAuthenticated === false && !PUBLIC_ROUTES.includes(pathname)) {
       router.push('/login');
    } else if (isAuthenticated === true && pathname === '/login') {
       router.push('/dashboard');
    }

    // Evaluate Terms of Service visibility state upon auth confirming
    if (isAuthenticated && user) {
       const userAcceptedTcs = user.user_metadata?.tcs_accepted;
       const localAcceptedTcs = localStorage.getItem('axis_tcs_accepted');
       
       if (!userAcceptedTcs && localAcceptedTcs !== 'true') {
         setShowTcs(true);
       }
    }
  }, [isAuthenticated, pathname, router, user]);

  // Don't render protected branches until auth state resolves to prevent flashes
  if (isAuthenticated === null && !PUBLIC_ROUTES.includes(pathname)) {
    return <div className="h-screen w-screen bg-[#000000]" />; 
  }

  // Prevent flash of dashboard while redirecting authenticated users from login
  if (isAuthenticated === true && pathname === '/login') {
    return <div className="h-screen w-screen bg-[#000000]" />;
  }

  // Pure isolated view for Public Pages (Login, Privacy, Terms, About, and Landing)
  if (PUBLIC_ROUTES.includes(pathname)) {
     return <>{children}</>;
  }

  // Signed-in view
  return (
      <div className={`grid min-h-screen bg-[#000000] selection:bg-[#34d74a]/30 transition-all duration-300 grid-cols-1 lg:grid-cols-[auto_1fr]`}>
      {showTcs && <TermsModal onAccept={() => setShowTcs(false)} />}
      <Sidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />
      <div className="flex flex-col min-w-0 relative bg-[#000000] w-full max-w-[100vw]">
        <TopNav onMenuToggle={() => setIsSidebarOpen(!isSidebarOpen)} isSidebarOpen={isSidebarOpen} />
        <main className="flex-1 overflow-x-hidden overflow-y-auto p-4 sm:p-6 lg:p-10 relative" style={{ WebkitOverflowScrolling: 'touch' }}>
          <div className="max-w-[1600px] mx-auto w-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
