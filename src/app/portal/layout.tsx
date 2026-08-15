import React from "react";
import { Building2 } from "lucide-react";

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[var(--bg-base)] flex flex-col font-sans">
      <header className="bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[var(--primary)] text-white rounded-xl flex items-center justify-center shadow-[0_4px_12px_rgba(37,99,235,0.3)]">
              <Building2 size={20} />
            </div>
            <div>
              <h1 className="font-sora font-bold text-[16px] text-[var(--text-primary)] leading-tight">Portal del Trabajador</h1>
              <p className="text-[11px] text-[var(--text-muted)] font-medium">Desarrollado por ObraPro</p>
            </div>
          </div>
        </div>
      </header>
      <main className="flex-1 flex flex-col">
        {children}
      </main>
    </div>
  );
}
