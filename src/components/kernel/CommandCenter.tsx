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
    <header className="h-24 bg-white border-b border-slate-100 flex items-center justify-between px-10 relative z-40 shadow-sm">
      
      {/* Global Search Portal */}
      <div className="flex-1 max-w-xl">
        <div className="relative group">
          <SearchIcon className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-engineering-navy transition-colors" size={18} />
          <input 
            type="text" 
            placeholder="Buscar proyectos, normativas o herramientas..." 
            className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-3.5 pl-14 pr-6 text-sm font-bold text-slate-700 outline-none focus:border-engineering-navy/20 focus:bg-white transition-all shadow-sm"
          />
        </div>
      </div>

      {/* Institutional Telemetry & Actions */}
      <div className="flex items-center gap-10 ml-10">
        
        {/* Time Hub */}
        <div className="hidden xl:flex items-center gap-4 px-6 py-2.5 bg-slate-50 rounded-2xl border border-slate-100">
           <Clock size={16} className="text-slate-400" />
           <span className="text-sm font-black text-engineering-navy tracking-widest tabular-nums">{time}</span>
        </div>

        <div className="flex items-center gap-3">
           <button className="p-3 text-slate-400 hover:text-engineering-navy hover:bg-slate-50 rounded-xl transition-all relative">
              <Bell size={20} />
              <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-engineering-red rounded-full border-2 border-white" />
           </button>
           <button className="p-3 text-slate-400 hover:text-engineering-navy hover:bg-slate-50 rounded-xl transition-all">
              <HelpCircle size={20} />
           </button>
        </div>

        <div className="h-10 w-px bg-slate-100" />

        {/* User Identity Cluster */}
        <div className="flex items-center gap-5 group cursor-pointer">
           <div className="text-right hidden sm:block">
              <span className="text-sm font-black text-engineering-navy tracking-tight block">{user?.displayName || "Operador"}</span>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Auditor Senior</p>
           </div>
           <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shadow-sm transition-all group-hover:border-engineering-navy/20 group-hover:shadow-md">
              <User size={22} className="text-slate-400 group-hover:text-engineering-navy transition-colors" />
           </div>
        </div>
      </div>
    </header>
  );
}
