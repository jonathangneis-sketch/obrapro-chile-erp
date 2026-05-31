"use client";

import React from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      type="button"
      className="relative flex items-center justify-between w-16 h-8 p-1 bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-full cursor-pointer transition-all duration-300 ease-in-out focus:outline-none"
      aria-label="Toggle Theme"
    >
      <div className="absolute left-2 text-amber-500 dark:text-slate-500 transition-colors">
        <Sun size={14} className="stroke-[2.5]" />
      </div>
      <div className="absolute right-2 text-slate-400 dark:text-blue-400 transition-colors">
        <Moon size={14} className="stroke-[2.5]" />
      </div>

      <div
        className={`w-6 h-6 bg-white dark:bg-slate-950 border border-slate-250 dark:border-slate-750 rounded-full shadow-sm transition-transform duration-300 ease-in-out transform ${
          theme === "dark" ? "translate-x-8" : "translate-x-0"
        }`}
      />
    </button>
  );
}
