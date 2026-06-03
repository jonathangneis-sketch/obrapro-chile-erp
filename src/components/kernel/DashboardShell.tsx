"use client";

// DashboardShell — client wrapper: auth guard + toast
// Separado del layout.tsx para que ese pueda ser Server Component y exportar metadata.

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { ToastProvider } from "@/components/ui/Toast";
import { ShieldCheck } from "lucide-react";

const BLUEPRINT_BG: React.CSSProperties = {
  backgroundColor: "#F4F6F9",
  backgroundImage:
    "linear-gradient(rgba(30,58,95,0.08) 1px, transparent 1px), " +
    "linear-gradient(90deg, rgba(30,58,95,0.08) 1px, transparent 1px)",
  backgroundSize: "24px 24px",
};

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/");
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      // fixed inset-0 z-[999]: cubre sidebar + main mientras autentica
      <div className="fixed inset-0 flex items-center justify-center" style={{ ...BLUEPRINT_BG, zIndex: 999 }}>
        <div className="flex flex-col items-center gap-5">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg"
            style={{ background: "linear-gradient(140deg, #2D6BE4, #1A4FC4)" }}
          >
            <ShieldCheck className="text-white" size={28} />
          </div>
          <div className="flex items-center gap-2">
            {[0, 150, 300].map((delay) => (
              <div
                key={delay}
                className="w-1.5 h-1.5 rounded-full animate-bounce"
                style={{
                  background: "#2D6BE4",
                  opacity: delay === 0 ? 1 : delay === 150 ? 0.5 : 0.25,
                  animationDelay: `${delay}ms`,
                }}
              />
            ))}
          </div>
          <p className="text-[10px] font-bold uppercase tracking-[0.4em]" style={{ color: "#94A3B8" }}>
            Cargando ObraPro...
          </p>
        </div>
      </div>
    );
  }

  return <ToastProvider>{children}</ToastProvider>;
}
