"use client";

import React, { useState, useEffect } from "react";
import { 
  Bell, 
  Settings, 
  Search,
  Clock,
  User,
  ShieldCheck,
  Search as SearchIcon,
  HelpCircle,
  LogOut
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";

import ThemeToggle from "@/components/ui/ThemeToggle";

export default function CommandCenter() {
  const [time, setTime] = useState("");
  const { user, signOut } = useAuth();

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date().toLocaleTimeString('es-CL', { hour12: false }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="h-24 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between px-10 relative z-40 shadow-sm transition-colors duration-300">
      
      {/* Global Search Portal */}
      <div className="flex-1 max-w-xl">
        <div className="relative group">
          <SearchIcon className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-engineering-navy dark:group-focus-within:text-blue-400 transition-colors" size={18} />
          <input 
            type="text" 
            placeholder="Buscar proyectos, normativas o herramientas..." 
            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-2xl py-3.5 pl-14 pr-6 text-sm font-bold text-slate-700 dark:text-slate-350 outline-none focus:border-engineering-navy/20 dark:focus:border-blue-500/30 focus:bg-white dark:focus:bg-slate-900 transition-all shadow-sm"
          />
        </div>
      </div>

      {/* Institutional Telemetry & Actions */}
      <div className="flex items-center gap-10 ml-10">
        
        {/* Time Hub */}
        <div className="hidden xl:flex items-center gap-4 px-6 py-2.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800">
           <Clock size={16} className="text-slate-400 dark:text-slate-500" />
           <span className="text-sm font-black text-engineering-navy dark:text-slate-300 tracking-widest tabular-nums">{time}</span>
         </div>

        <div className="flex items-center gap-4">
           <ThemeToggle />
           <button className="p-3 text-slate-400 dark:text-slate-500 hover:text-engineering-navy dark:hover:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-all relative">
              <Bell size={20} />
              <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-engineering-red rounded-full border-2 border-white dark:border-slate-900" />
           </button>
           <button className="p-3 text-slate-400 dark:text-slate-500 hover:text-engineering-navy dark:hover:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-all">
              <HelpCircle size={20} />
           </button>
        </div>

        <div className="h-10 w-px bg-slate-100 dark:bg-slate-800" />

        {/* User Identity Cluster */}
        <div className="flex items-center gap-5 group cursor-pointer">
           <div className="text-right hidden sm:block">
              <span className="text-sm font-black text-engineering-navy dark:text-slate-200 tracking-tight block">{user?.displayName || "Operador"}</span>
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Auditor Senior</p>
           </div>
           <div className="w-12 h-12 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 flex items-center justify-center shadow-sm transition-all group-hover:border-engineering-navy/20 dark:group-hover:border-blue-500/30 group-hover:shadow-md">
              <User size={22} className="text-slate-400 dark:text-slate-550 group-hover:text-engineering-navy dark:group-hover:text-blue-400 transition-colors" />
           </div>
        </div>
      </div>
    </header>
  );
}
