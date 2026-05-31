"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import Sidebar from "@/components/kernel/Sidebar";
import CommandCenter from "@/components/kernel/CommandCenter";
import { ToastProvider } from "@/components/ui/Toast";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ShieldCheck } from "lucide-react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/");
    }
  }, [user, loading, router]);

  // Show loading screen while auth resolves
  if (loading || !user) {
    return (
      <div className="fixed inset-0 bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-6">
          <div className="w-16 h-16 bg-red-600 rounded-2xl flex items-center justify-center shadow-lg animate-pulse">
            <ShieldCheck className="text-white" size={32} />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-red-600 animate-bounce" style={{ animationDelay: "0ms" }} />
            <div className="w-2 h-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: "150ms" }} />
            <div className="w-2 h-2 rounded-full bg-slate-700 animate-bounce" style={{ animationDelay: "300ms" }} />
          </div>
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.5em]">Cargando Sistema...</p>
        </div>
      </div>
    );
  }

  return (
    <ThemeProvider>
      <ToastProvider>
      <div className="flex h-screen overflow-hidden">
        <Sidebar />
        <main
          className="flex-1 flex flex-col min-w-0 relative transition-colors duration-200"
          style={{ background: "var(--bg-base)", color: "var(--text-primary)" }}
        >
          <CommandCenter />
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-6 lg:p-8">
            <div className="w-full max-w-[1920px] mx-auto animate-in">
              {children}
            </div>
          </div>
        </main>
      </div>
    </ToastProvider>
    </ThemeProvider>
  );
}
