"use client";

import React from "react";
import { useRouter, useSearchParams } from "next/navigation";

const TABS = [
  { id: "todas", label: "Todas" },
  { id: "pendientes", label: "Pendientes de Aprobación" },
  { id: "aprobadas", label: "Aprobadas" },
  { id: "porrecibir", label: "Por recibir" },
  { id: "recibidas", label: "Recibidas" },
  { id: "rechazadas", label: "Anuladas" },
];

export function QuickFiltersBar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab") || "todas";

  const handleTabChange = (tabId: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tabId);
    router.push(`?${params.toString()}`);
  };

  return (
    <div data-fila-ajustable className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
      {TABS.map((tab) => {
        const isActive = currentTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => handleTabChange(tab.id)}
            aria-pressed={isActive}
            className={`shrink-0 min-h-8 px-4 border font-mono text-caption font-bold uppercase tracking-widest transition-colors whitespace-nowrap ${
              isActive
                ? "bg-[var(--text-primary)] text-[var(--bg-surface)] border-[var(--text-primary)]"
                : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-default)] hover:bg-[var(--bg-elevated)]"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
