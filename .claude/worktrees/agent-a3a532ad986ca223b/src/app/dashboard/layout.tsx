"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import Sidebar from "@/components/kernel/Sidebar";
import CommandCenter from "@/components/kernel/CommandCenter";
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
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar persistente con Glassmorphism */}
      <Sidebar />
      
      <main className="flex-1 flex flex-col min-w-0 relative bg-slate-950 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black text-slate-100 transition-colors duration-350">
        {/* Header de Mando */}
        <CommandCenter />
        
        {/* Área de Trabajo con Scroll Independiente */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 md:p-4 lg:p-6">
          <div className="w-full max-w-[1920px] mx-auto animate-in fade-in slide-in-from-bottom-4 duration-700">
            {children}
          </div>
        </div>
        
        {/* Decoración de fondo industrial */}
        <div className="absolute inset-0 pointer-events-none carbon-overlay mix-blend-overlay" />
      </main>
    </div>
  );
}
