"use client";

import React, { useState, useEffect } from "react";
import Head from "next/head";
import { History, Search, ArrowUpRight, ArrowDownRight, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useCurrency } from "@/components/CurrencyContext";

export default function TransactionsPage() {
  const { getNativeCurrencySymbol } = useCurrency();
  const [transactions, setTransactions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    const fetchTransactions = async () => {
      setIsLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
         setIsLoading(false);
         return; // User is not logged in
      }

      try {
         // Query the newly built table
         const { data, error } = await supabase
           .from('user_transactions')
           .select('*')
           .eq('user_id', session.user.id)
           .order('timestamp', { ascending: false });

         if (error) throw error;

         setTransactions(data ?? []);
      } catch (err) {
         console.error("Could not load transactions", err);
         setLoadError(true);
      } finally {
         setIsLoading(false);
      }
    };
    
    fetchTransactions();
  }, []);

  const query = filter.trim().toLowerCase();
  const visible = transactions.filter((tx) =>
    !query || `${tx.symbol} ${tx.asset_name}`.toLowerCase().includes(query)
  );

  return (
    <>
      <Head>
        <title>Transactions | AXIS CAP</title>
      </Head>

      <div className="max-w-7xl mx-auto pb-20 space-y-6">
        
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <History className="text-[#34d74a]" size={24} /> Transactions
            </h1>
            <p className="text-gray-400 mt-1">Every holding you have added, imported or removed.</p>
          </div>
          <div className="relative">
             <Search className="absolute left-3 top-2 text-gray-500" size={16} />
             <input disabled={isLoading} type="text" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter by name or symbol" className="bg-[#111] border border-[#262626] rounded px-3 py-1.5 pl-9 text-white text-sm focus:border-[#34d74a] outline-none transition-colors" />
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-[#0a0a0a] border border-[#262626] rounded-xl overflow-x-auto no-scrollbar shadow-2xl relative">
           {isLoading && (
              <div className="absolute inset-0 bg-[#0a0a0a]/50 backdrop-blur-sm flex items-center justify-center z-10">
                 <Loader2 className="animate-spin text-[#34d74a]" />
              </div>
           )}
           <table className="w-full text-left text-sm text-gray-400 min-w-[800px]">
             <thead className="bg-[#111] border-b border-[#262626] text-xs uppercase font-semibold">
               <tr>
                 <th className="px-6 py-4">ID</th>
                 <th className="px-6 py-4">Asset</th>
                 <th className="px-6 py-4">Type</th>
                 <th className="px-6 py-4 text-right">Quantity</th>
                 <th className="px-6 py-4 text-right">Price</th>
                 <th className="px-6 py-4 text-right">Value</th>
                 <th className="px-6 py-4 text-right">Date</th>
               </tr>
             </thead>
             <tbody>
               {visible.map((tx, i) => {
                 const isBuy = tx.type === 'SIM_ADD' || tx.type === 'BUY';
                 const dateObj = new Date(tx.timestamp);
                 return (
                 <tr key={tx.id || i} className="border-b border-[#1a1a1a] last:border-0 hover:bg-[#111] transition-colors group">
                   <td className="px-6 py-4 font-mono text-xs text-gray-500">
                     {String(tx.id).substring(0,8)}
                   </td>
                   <td className="px-6 py-4">
                     <div className="font-bold text-white tracking-wider">{tx.symbol}</div>
                     <div className="text-[10px] text-gray-500 uppercase">{tx.asset_name}</div>
                   </td>
                   <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1 font-bold text-xs uppercase px-2 py-1 rounded border ${isBuy ? 'text-[#34d74a] bg-[#34d74a]/10 border-[#34d74a]/30' : 'text-[#d73434] bg-[#d73434]/10 border-[#d73434]/30'}`}>
                         {isBuy ? <ArrowUpRight size={14}/> : <ArrowDownRight size={14}/>} {tx.type}
                      </span>
                   </td>
                   <td className="px-6 py-4 font-mono text-right text-gray-300">
                     {tx.qty}
                   </td>
                   <td className="px-6 py-4 text-right font-medium text-gray-300">
                      {getNativeCurrencySymbol(tx.symbol)}{tx.execution_price.toLocaleString('en-US', {minimumFractionDigits: 2})}
                   </td>
                   <td className="px-6 py-4 text-right font-bold text-white">
                      {getNativeCurrencySymbol(tx.symbol)}{tx.total_value.toLocaleString('en-US', {minimumFractionDigits: 2})}
                   </td>
                   <td className="px-6 py-4 text-right text-gray-500 text-xs">
                      {dateObj.toLocaleDateString()} {dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                   </td>
                 </tr>
               )})}
               
               {visible.length === 0 && !isLoading && (
                 <tr>
                   <td colSpan={7} className="py-12 text-center text-gray-500 border-t border-[#262626]">
                     {loadError
                       ? "Your transactions could not be loaded. Refresh the page to try again."
                       : transactions.length > 0
                         ? "No transactions match that filter."
                         : "No transactions yet. Add a holding in Portfolio and it will appear here."}
                   </td>
                 </tr>
               )}
             </tbody>
           </table>
        </div>

      </div>
    </>
  );
}
