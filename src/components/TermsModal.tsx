"use client";

import React, { useState, useRef, useEffect } from 'react';
import { Shield, ChevronDown, CheckCircle2, Lock } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { TERMS } from '@/lib/terms';

interface TermsModalProps {
  onAccept: () => void;
}

export default function TermsModal({ onAccept }: TermsModalProps) {
  const [canAccept, setCanAccept] = useState(false);
  const [isAccepting, setIsAccepting] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  const handleScroll = () => {
    if (contentRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = contentRef.current;
      // If user has scrolled to the bottom (allow 20px leeway)
      if (scrollHeight - scrollTop - clientHeight < 20) {
        setCanAccept(true);
      }
    }
  };

  // Short terms may already fit on the screen, with nothing to scroll.
  useEffect(() => { handleScroll(); }, []);

  const handleAccept = async () => {
    setIsAccepting(true);
    try {
      // 1. Save to Supabase user_metadata
      const { error } = await supabase.auth.updateUser({
        data: { tcs_accepted: true, tcs_accepted_at: new Date().toISOString() }
      });
      
      if (error) throw error;
      
      // 2. Save to localStorage for immediate UI persistence across sessions
      localStorage.setItem('axis_tcs_accepted', 'true');
      
      onAccept();
    } catch (err: any) {
      alert(`Error verifying agreement: ${err.message}. Please try again.`);
      setIsAccepting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-xl p-4">
      <div className="w-full max-w-2xl bg-[#0a0a0a] border border-[#262626] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-fade-in relative">
        {/* Header */}
        <div className="p-6 border-b border-[#262626] bg-[#111] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Shield className="text-[#d79734] w-8 h-8" />
            <div>
              <h2 className="text-xl font-black text-white tracking-widest uppercase">Terms</h2>
              <p className="text-xs font-bold text-gray-500 tracking-wider">AxisCap</p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-[#d79734]/10 border border-[#d79734]/30 px-3 py-1.5 rounded text-[#d79734] text-xs font-bold tracking-widest uppercase">
            <Lock size={14} /> Read before continuing
          </div>
        </div>

        {/* Scrollable Content */}
        <div 
          ref={contentRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 text-sm text-gray-400 custom-scrollbar relative"
        >
          {TERMS.map((t) => (
            <div key={t.title}>
              <h3 className="text-white font-semibold mb-1">{t.title}</h3>
              <p>{t.text}</p>
            </div>
          ))}

          {!canAccept && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 animate-bounce text-gray-500">
               <span className="text-[10px] uppercase font-bold tracking-widest">Scroll to bottom</span>
               <ChevronDown size={16} />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-6 border-t border-[#262626] bg-[#000] flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-gray-500 uppercase tracking-widest font-medium">
             {canAccept ? <span className="text-[#34d74a]">Thank you for reading</span> : <span className="text-gray-400">Scroll to the end to continue</span>}
          </p>
          <button 
             onClick={handleAccept}
             disabled={!canAccept || isAccepting}
             className={`px-8 py-3 rounded-lg font-black uppercase tracking-widest text-sm flex items-center gap-2 transition-all ${
               canAccept && !isAccepting 
                 ? "bg-gradient-to-r from-[#d79734] to-[#a67425] text-black shadow-[0_0_20px_rgba(215,151,52,0.3)] hover:opacity-90" 
                 : "bg-[#262626] text-gray-500 cursor-not-allowed"
             }`}
          >
             {isAccepting ? "Saving..." : "I Accept the Terms"}
             {canAccept && !isAccepting && <CheckCircle2 size={18} />}
          </button>
        </div>
      </div>
    </div>
  );
}
