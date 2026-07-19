"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Search, Building2, User, X } from "lucide-react";
import { ClienteRepository } from "@/lib/repositories/ClienteRepository";
import { Cliente } from "@/types/crm";

// ─────────────────────────────────────────────────────────────────────────────

interface ClienteSelectorProps {
  orgId: string;
  value?: Cliente | null;
  onChange: (cliente: Cliente | null) => void;
  placeholder?: string;
  compact?: boolean;
  disabled?: boolean;
  className?: string;
}

export function ClienteSelector({
  orgId,
  value,
  onChange,
  placeholder = "Buscar cliente por nombre o RUT...",
  compact = false,
  disabled = false,
  className = "",
}: ClienteSelectorProps) {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadClientes = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const data = await ClienteRepository.getClientes(orgId);
      setClientes(data);
    } catch (err) {
      console.error("[ClienteSelector] Error cargando clientes", err);
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void loadClientes();
  }, [loadClientes]);

  const filtered = clientes
    .filter(
      (c) =>
        c.razonSocial.toLowerCase().includes(query.toLowerCase()) ||
        c.rut.includes(query),
    )
    .slice(0, 8);

  const handleSelect = (cliente: Cliente) => {
    onChange(cliente);
    setQuery("");
    setOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(null);
    setQuery("");
  };

  return (
    <div className={`relative ${className}`}>
      {value && !open ? (
        <div
          className={`flex items-center justify-between px-4 py-3 bg-[var(--bg-base)] border-2 border-[var(--primary)] rounded-xl ${
            disabled ? "cursor-default opacity-70" : "cursor-pointer"
          }`}
          onClick={() => !disabled && setOpen(true)}
        >
          <div className="flex items-center gap-3">
            <div className={`
              w-8 h-8 rounded-lg flex items-center justify-center shrink-0
              ${value.tipo === "Empresa" ? "bg-[var(--primary)]/10 text-[var(--primary)]" : "bg-[var(--accent)]/10 text-[var(--accent)]"}
            `}>
              {value.tipo === "Empresa" ? (
                <Building2 size={16} />
              ) : (
                <User size={16} />
              )}
            </div>
            <div>
              <div className="text-[13px] font-bold text-[var(--text-primary)]">
                {value.razonSocial}
              </div>
              {!compact && (
                <div className="text-[11px] font-mono font-medium text-[var(--text-muted)]">
                  {value.rut}
                </div>
              )}
            </div>
          </div>
          {!disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <X size={16} />
            </button>
          )}
        </div>
      ) : (
        <div className="relative">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 200)}
            placeholder={loading ? "Cargando clientes..." : placeholder}
            disabled={disabled || loading}
            className={`w-full pl-11 pr-4 py-3 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-all ${
              disabled ? "opacity-60" : ""
            }`}
          />
        </div>
      )}

      {open && !disabled && (
        <div className="absolute top-[calc(100%+8px)] left-0 right-0 bg-[var(--bg-surface)] border border-[var(--border-default)]/50 rounded-2xl shadow-2xl shadow-black/10 z-[9999] overflow-hidden max-h-[320px] overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-[12px] font-medium text-[var(--text-muted)] uppercase tracking-wider">
              {clientes.length === 0
                ? "No hay clientes registrados."
                : "Sin resultados."}
            </div>
          ) : (
            <div className="flex flex-col py-2">
              {filtered.map((cliente) => (
                <button
                  key={cliente.id}
                  type="button"
                  onMouseDown={() => handleSelect(cliente)}
                  className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-[var(--bg-elevated)] transition-colors border-b border-[var(--border-subtle)] last:border-0"
                >
                  <div className={`
                    w-8 h-8 rounded-lg flex items-center justify-center shrink-0
                    ${cliente.tipo === "Empresa" ? "bg-[var(--primary)]/10 text-[var(--primary)]" : "bg-[var(--accent)]/10 text-[var(--accent)]"}
                  `}>
                    {cliente.tipo === "Empresa" ? (
                      <Building2 size={16} />
                    ) : (
                      <User size={16} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-bold text-[var(--text-primary)] truncate">
                      {cliente.razonSocial}
                    </div>
                    <div className="text-[11px] font-mono font-medium text-[var(--text-muted)] truncate">
                      {cliente.rut} · {cliente.contactoPrincipal}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
