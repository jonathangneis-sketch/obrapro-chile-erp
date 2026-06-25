"use client";

import React from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";

export default function ThemeToggle() {
  const { isDark, setTheme } = useTheme();

  const toggleTheme = () => {
    setTheme(isDark ? "light-enterprise" : "graphite");
  };

  return (
    <button 
      onClick={toggleTheme}
      className="relative flex items-center justify-between w-16 h-8 p-1 bg-slate-800 border border-slate-700 rounded-full cursor-pointer hover:bg-slate-700 transition-colors"
      aria-label="Alternar modo oscuro"
    >
      <Sun size={14} className={isDark ? "text-slate-600" : "text-amber-400"} />
      <Moon size={14} className={isDark ? "text-blue-400" : "text-slate-600"} />
      <div className={`absolute w-6 h-6 bg-slate-950 border border-slate-700 rounded-full shadow-sm transition-transform duration-300 ${isDark ? "translate-x-8" : "translate-x-0"}`} />
    </button>
  );
}
