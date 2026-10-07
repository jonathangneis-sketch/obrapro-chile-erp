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
    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
      {TABS.map((tab) => {
        const isActive = currentTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => handleTabChange(tab.id)}
            className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-colors whitespace-nowrap ${
              isActive
                ? "bg-[var(--primary)] text-[var(--bg-surface)]"
                : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-default)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
