"use client";

import React, { useEffect, useState, useRef } from 'react';
import { Globe, ChevronDown, Menu } from 'lucide-react';
import { useCurrency } from './CurrencyContext';
import { useAuth } from '@/lib/AuthContext';
import Link from 'next/link';

export default function TopNav({ onMenuToggle, isSidebarOpen }: { onMenuToggle?: () => void, isSidebarOpen?: boolean }) {
  const [time, setTime] = useState<Date | null>(null);
  const { currency, setCurrency } = useCurrency();
  const { user } = useAuth();
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const userName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || "AU";
  const initials = userName.substring(0, 2).toUpperCase();

  useEffect(() => {
    setTime(new Date());
    const interval = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setCurrencyOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const formatTime = (timeZone: string) => {
    if (!time) return "--:--:--";
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).format(time);
  };

  const zones = [
    { label: "NYC", tz: "America/New_York", color: "text-gray-400" },
    { label: "TOR", tz: "America/Toronto", color: "text-gray-400" },
    { label: "SAO", tz: "America/Sao_Paulo", color: "text-gray-400" },
    { label: "LON", tz: "Europe/London", color: "text-gray-400" },
    { label: "FRA", tz: "Europe/Berlin", color: "text-gray-400" },
    { label: "ZUR", tz: "Europe/Zurich", color: "text-gray-400" },
    { label: "DXB", tz: "Asia/Dubai", color: "text-gray-400" },
    { label: "MUM", tz: "Asia/Kolkata", color: "text-[#d76034] font-bold" },
    { label: "SGP", tz: "Asia/Singapore", color: "text-gray-400" },
    { label: "HKG", tz: "Asia/Hong_Kong", color: "text-gray-400" },
    { label: "TOK", tz: "Asia/Tokyo", color: "text-gray-400" },
    { label: "SYD", tz: "Australia/Sydney", color: "text-gray-400" }
  ];

  const currencies = ["USD", "EUR", "INR", "GBP", "JPY", "CAD"];

  return (
    <header className={`sticky top-0 w-full min-h-16 pt-[env(safe-area-inset-top)] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] bg-[#0a0a0a]/90 backdrop-blur-md border-b border-[#262626] flex items-center justify-between z-40 transition-all duration-300`}>
      
      {/* 12+ GLOBAL CLOCKS MARQUEE */}
      <div className="flex-1 flex items-center gap-4 sm:gap-6 text-sm font-medium overflow-x-auto no-scrollbar whitespace-nowrap pr-8 mask-image-linear-right">
        
        {/* Mobile Hamburger Anchor */}
        <button 
          onClick={onMenuToggle}
          aria-label="Open or close the menu"
          className="text-gray-400 hover:text-white mr-2"
        >
          <Menu size={24} />
        </button>

        <div className="flex items-center gap-2 mr-2 sticky left-0 bg-[#0a0a0a]/90 z-10 pr-2">
            <Globe className="text-gray-500" size={16} />
            <span className="text-gray-300 font-semibold tracking-wider text-xs">GLOBAL</span>
        </div>
        
        {zones.map(z => (
          <span key={z.label} className="flex items-center gap-2">
            <span className={`text-[10px] sm:text-xs uppercase ${z.color}`}>{z.label}</span> 
            <span className="text-white font-mono text-sm w-[68px]">{formatTime(z.tz)}</span> 
          </span>
        ))}
      </div>

      <div className="flex items-center gap-4 bg-[#0a0a0a] pl-4 z-20 shadow-[-10px_0_10px_#0a0a0a]">
        
        {/* CUSTOM DROPDOWN CURRENCY TOGGLE */}
        <div className="relative" ref={dropdownRef}>
          <div 
            onClick={() => setCurrencyOpen(!currencyOpen)}
            className="flex items-center border border-[#262626] rounded-md bg-[#111] px-3 py-1.5 cursor-pointer hover:border-[#34d74a] transition-all"
          >
             <span className="text-xs font-bold text-white mr-2">{currency}</span>
             <ChevronDown size={14} className="text-gray-400" />
          </div>
          
          {currencyOpen && (
            <div className="absolute top-full right-0 mt-1 w-24 bg-[#111] border border-[#262626] rounded-md shadow-xl overflow-hidden z-50">
              {currencies.map(c => (
                <div 
                  key={c}
                  onClick={() => { setCurrency(c); setCurrencyOpen(false); }}
                  className={`px-3 py-2 text-xs font-bold cursor-pointer hover:bg-[#1a1a1a] transition-colors ${currency === c ? 'text-[#34d74a] bg-[#1a1a1a]' : 'text-gray-400'}`}
                >
                  {c}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 pl-4 border-l border-[#262626] ml-2 relative" ref={profileRef}>
          <div 
            onClick={() => setProfileOpen(!profileOpen)}
            className="w-8 h-8 rounded-full bg-[#262626] flex items-center justify-center text-sm font-bold text-white border border-[#333] hover:border-[#34d74a] transition-all cursor-pointer shadow-[0_0_10px_rgba(52,215,74,0)] hover:shadow-[0_0_15px_rgba(52,215,74,0.3)] select-none"
            title={`${userName} - Manage Profile`}
          >
            {initials}
          </div>
          
          {profileOpen && (
             <div className="absolute top-full right-0 mt-3 w-48 bg-[#111] border border-[#262626] rounded-xl shadow-2xl overflow-hidden z-50 flex flex-col">
                <div className="px-4 py-3 border-b border-[#262626]">
                   <div className="text-white font-bold truncate">{userName}</div>
                   <div className="text-xs text-gray-500 truncate">{user?.email}</div>
                </div>
                <Link href="/profile" className="px-4 py-3 text-sm text-gray-300 hover:bg-[#1a1a1a] hover:text-[#34d74a] transition-colors cursor-pointer text-left w-full border-b border-[#262626]">
                   Profile Settings
                </Link>
                <button 
                  onClick={async () => {
                     const { supabase } = await import('@/lib/supabase');
                     await supabase.auth.signOut();
                     window.location.href = '/login';
                  }} 
                  className="px-4 py-3 text-sm text-[#d73434] hover:bg-[#1a1a1a] transition-colors cursor-pointer text-left w-full font-bold"
                >
                   Sign Out
                </button>
             </div>
          )}
        </div>
      </div>
    </header>
  );
}
