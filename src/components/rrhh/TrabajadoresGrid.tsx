"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Search, Plus, Loader2 } from "lucide-react";
import type { Trabajador } from "@/types/rrhh";
import TrabajadorDetailDrawer from "./TrabajadorDetailDrawer";
import TrabajadorOnboardingWizard from "./TrabajadorOnboardingWizard";
import SemaforoCompliance from "./SemaforoCompliance";

const ESTADO_LABEL: Record<Trabajador["estado"], { label: string; cls: string }> = {
  activo: { label: "Activo", cls: "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)]" },
  inactivo: { label: "Inactivo", cls: "bg-[color-mix(in_srgb,var(--border-strong)_10%,transparent)] text-[var(--text-muted)]" },
  finiquitado: { label: "Finiquitado", cls: "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)]" },
  licencia: { label: "Licencia", cls: "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)]" },
  suspendido: { label: "Suspendido", cls: "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)]" },
};

const TIPO_LABEL: Record<Trabajador["tipoContrato"], string> = {
  indefinido: "Indefinido",
  plazo_fijo: "Plazo Fijo",
  por_faena: "Por Faena",
  subcontrato: "Subcontrato",
};

interface Props {
  trabajadores: Trabajador[];
  loading: boolean;
  organizationId: string | undefined;
  onChanged: () => void;
}

export default function TrabajadoresGrid({ trabajadores, loading, organizationId, onChanged }: Props) {
  const [activeTab, setActiveTab] = useState<"TODOS" | "DIRECTOS" | "SUBCONTRATO">("TODOS");
  const [search, setSearch] = useState("");
  const [selectedTrabajador, setSelectedTrabajador] = useState<Trabajador | null>(null);
  const [showForm, setShowForm] = useState(false);

  const filtered = trabajadores.filter((t) => {
    const esSubcontrato = t.tipoContrato === "subcontrato";
    if (activeTab === "DIRECTOS" && esSubcontrato) return false;
    if (activeTab === "SUBCONTRATO" && !esSubcontrato) return false;
    const nombreCompleto = `${t.nombres} ${t.apellidos}`.toLowerCase();
    if (search && !nombreCompleto.includes(search.toLowerCase()) && !t.rut.includes(search)) return false;
    return true;
  });

  return (
    <div className="space-y-6">

      {/* TOOLBAR */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="flex bg-[var(--bg-elevated)] p-1 rounded-xl border border-[var(--border-subtle)]">
          <button
            onClick={() => setActiveTab("TODOS")}
            className={`px-4 py-2 rounded-lg text-[13px] font-bold transition-all ${activeTab === "TODOS" ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"}`}
          >
            Todos
          </button>
          <button
            onClick={() => setActiveTab("DIRECTOS")}
            className={`px-4 py-2 rounded-lg text-[13px] font-bold transition-all ${activeTab === "DIRECTOS" ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"}`}
          >
            Directos
          </button>
          <button
            onClick={() => setActiveTab("SUBCONTRATO")}
            className={`px-4 py-2 rounded-lg text-[13px] font-bold transition-all ${activeTab === "SUBCONTRATO" ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"}`}
          >
            Subcontrato
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="relative w-full sm:w-72">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Buscar por RUT o Nombre..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2 text-[13px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-all shadow-inner"
            />
          </div>
          <button
            onClick={() => setShowForm(true)}
            disabled={!organizationId}
            className="w-full sm:w-auto shrink-0 flex items-center justify-center gap-2 bg-[var(--primary)] hover:brightness-110 disabled:opacity-50 text-[var(--bg-surface)] rounded-xl px-5 py-2.5 text-[13px] font-bold shadow-md hover:shadow-lg transition-all"
          >
            <Plus size={16} strokeWidth={3} />
            Nuevo Trabajador
          </button>
        </div>
      </div>

      {/* DATAGRID */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-[0_4px_24px_rgba(0,0,0,0.02)]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <tr>
                <th className="px-6 py-4 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Trabajador</th>
                <th className="px-6 py-4 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Cargo</th>
                <th className="px-6 py-4 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Tipo de Contrato</th>
                <th className="px-6 py-4 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] text-center">Estado</th>
                <th className="px-6 py-4 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] text-center">Compliance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {loading && (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-[var(--text-muted)]">
                    <Loader2 size={18} className="animate-spin inline-block mr-2" />
                    Cargando dotaciÃƒÂ³n...
                  </td>
                </tr>
              )}
              {!loading &&
                filtered.map((t, i) => (
                  <motion.tr
                    key={t.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    onClick={() => setSelectedTrabajador(t)}
                    className="hover:bg-[var(--bg-elevated)]/50 transition-colors cursor-pointer group"
                  >
                    <td className="px-6 py-4">
                      <p className="text-[13px] font-bold text-[var(--text-primary)] group-hover:text-[var(--primary)] transition-colors">
                        {t.nombres} {t.apellidos}
                      </p>
                      <p className="text-[11px] font-mono text-[var(--text-secondary)] mt-0.5">{t.rut}</p>
                    </td>
                    <td className="px-6 py-4 text-[13px] font-medium text-[var(--text-secondary)]">
                      {t.cargoId}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${t.tipoContrato === "subcontrato" ? "bg-[color-mix(in_srgb,var(--border-strong)_10%,transparent)] text-[var(--text-muted)]" : "bg-[var(--primary)]/10 text-[var(--primary)]"}`}>
                        {TIPO_LABEL[t.tipoContrato]}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-flex px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-wider ${ESTADO_LABEL[t.estado].cls} bg-current/10 border border-current/20`}>
                        {ESTADO_LABEL[t.estado].label}
                      </span>
                    </td>
                    <td className="px-6 py-4 flex justify-center">
                      <SemaforoCompliance trabajadorId={t.id} organizationId={organizationId!} />
                    </td>
                  </motion.tr>
                ))}
            </tbody>
          </table>

          {!loading && filtered.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-[13px]">
              {trabajadores.length === 0
                ? "TodavÃƒÂ­a no hay trabajadores registrados. Usa \"Nuevo Trabajador\" para agregar el primero."
                : "No se encontraron trabajadores con esos filtros."}
            </div>
          )}
        </div>
      </div>

      {/* OVERLAY DE DETALLE */}
      <TrabajadorDetailDrawer
        trabajador={selectedTrabajador}
        onClose={() => setSelectedTrabajador(null)}
      />

      {/* FORMULARIO DE REGISTRO */}
      <TrabajadorOnboardingWizard
        isOpen={showForm}
        organizationId={organizationId}
        onClose={() => setShowForm(false)}
        onSaved={() => {
          setShowForm(false);
          onChanged();
        }}
      />
    </div>
  );
}


