"use client";

import React, { useState } from "react";
import { useAlertas } from "@/hooks/useAlertas";
import {
  Bell,
  X,
  AlertTriangle,
  Info,
  CheckCircle,
  ExternalLink,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import Link from "next/link";

export function AlertasPanel() {
  const { sesion } = useAuth();
  const { alertas, alertasCriticas, totalSinResolver, resolverAlerta } =
    useAlertas(sesion?.organizationId);
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(true)}
        className="relative p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] rounded-full transition-colors"
      >
        <Bell size={20} />
        {alertasCriticas.length > 0 && (
          <span className="absolute top-0 right-0 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
            {alertasCriticas.length}
          </span>
        )}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 bg-black/20 z-40"
            onClick={() => setOpen(false)}
          />
          <div className="fixed top-0 right-0 h-full w-[400px] bg-[var(--bg-surface)] shadow-2xl z-50 flex flex-col animate-in slide-in-from-right duration-200 border-l border-[var(--border-subtle)]">
            <div className="p-4 border-b border-[var(--border-subtle)] flex justify-between items-center bg-[var(--bg-base)]">
              <h2 className="font-bold flex items-center gap-2">
                <Bell size={18} className="text-[var(--text-secondary)]" /> Alertas Globales
                <span className="bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs px-2 py-0.5 rounded-full">
                  {totalSinResolver}
                </span>
              </h2>
              <button
                onClick={() => setOpen(false)}
                className="p-1 hover:bg-[var(--bg-elevated)] rounded-full"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {alertas.length === 0 ? (
                <div className="text-center py-10 text-[var(--text-secondary)] dark:text-[var(--text-muted)]">
                  <CheckCircle size={32} className="mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Todo en orden. No hay alertas.</p>
                </div>
              ) : (
                alertas.map((a) => (
                  <div
                    key={a.id}
                    className={`border p-4 rounded-lg shadow-sm ${a.nivel === "critico" ? "border-red-200 bg-red-50" : a.nivel === "advertencia" ? "border-amber-200 bg-amber-50" : "border-blue-200 bg-blue-50"}`}
                  >
                    <div className="flex gap-3">
                      <div className="mt-1">
                        {a.nivel === "critico" ? (
                          <AlertTriangle size={18} className="text-red-500" />
                        ) : (
                          <Info size={18} className="text-amber-500" />
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-start">
                          <h4
                            className={`text-sm font-bold ${a.nivel === "critico" ? "text-red-900" : "text-amber-900"}`}
                          >
                            {a.tipo.replace(/_/g, " ")} —{" "}
                            {a.modulo.toUpperCase()}
                          </h4>
                          <span className="text-[10px] text-[var(--text-secondary)]">
                            Hace instantes
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-primary)] mt-1">
                          {a.mensaje}
                        </p>

                        <div className="flex gap-2 mt-3">
                          <Link
                            href={a.url}
                            onClick={() => setOpen(false)}
                            className="text-[10px] font-bold uppercase bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-1 rounded shadow-sm hover:bg-[var(--bg-base)] flex items-center gap-1"
                          >
                            <ExternalLink size={12} /> Ver Detalle
                          </Link>
                          <button
                            onClick={() => resolverAlerta(a.id)}
                            className="text-[10px] font-bold uppercase bg-[var(--bg-surface)] text-white px-2 py-1 rounded shadow-sm hover:bg-[var(--bg-base)] dark:bg-zinc-800"
                          >
                            Ignorar
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
