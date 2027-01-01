"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { contieneTexto } from "@/lib/utils/contieneTexto";

import { toast } from "sonner";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { PantallaError } from "@/components/ui/PantallaError";

import { useState, useEffect, useCallback } from "react";
import { APU } from "@/types/apu";
import { Plus, Search, GitMerge } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { APURepository } from "@/lib/repositories/APURepository";

import { motion } from "framer-motion";

export default function APUsListPage() {
  const [apus, setApus] = useState<APU[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();
  const { user, sesion } = useAuth();

  const fetchApus = useCallback(async () => {
    setLoading(true);
    setErrorCarga(null);
    try {
      if (!sesion?.organizationId) return;
      const repo = new APURepository();
      const data = await repo.listByOrganization(sesion.organizationId);
      setApus(data);
    } catch (error) {
      console.error("Error fetching APUs:", error);
      setErrorCarga(
        mensajeErrorUsuario(error, "No se pudo cargar el maestro de APU."),
      );
    } finally {
      setLoading(false);
    }
  }, [sesion]);

  useEffect(() => {
    fetchApus();
  }, [fetchApus]);

  const filteredApus = apus.filter(
    (a) =>
      contieneTexto(a.descripcion, searchQuery.toLowerCase()) ||
      contieneTexto(a.codigo, searchQuery.toLowerCase()),
  );

  const [creando, setCreando] = useState(false);

  const handleCreate = async () => {
    if (!sesion?.organizationId || !user || creando) return;
    setCreando(true);
    try {
      const idToken = await user.getIdToken();
      const response = await fetch("/api/apus", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({}),
      });

      if (!response.ok) {
        throw new Error("Error en el servidor");
      }

      const newApu = await response.json();
      router.push(`/dashboard/apus/${newApu.id}`);
    } catch (error) {
      console.error("Error al crear la partida:", error);
      toast.error("Error al crear la partida. Verifica tus permisos.");
      setCreando(false);
    }
  };

  // KPIs
  const totalCostoDirecto = apus.reduce(
    (acc, a) => acc + (a.costoDirecto || 0),
    0,
  );
  const totalPartidas = apus.length;
  const avgCosto = totalPartidas > 0 ? totalCostoDirecto / totalPartidas : 0;

  if (errorCarga) {
    return (
      <PantallaError
        titulo="No pudimos cargar el maestro de APU"
        mensaje={errorCarga}
        onReintentar={() => void fetchApus()}
      />
    );
  }

  return (
    <div className="min-h-full bg-[var(--bg-base)] text-[var(--text-primary)] font-inter selection:bg-[var(--accent)]/30">
      <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8 space-y-8">
        <EncabezadoPagina
          seccion="Maestro de APU"
          icono={GitMerge}
          titulo="Catálogo maestro APUs"
          acciones={
            <button
              onClick={handleCreate}
              disabled={creando}
              className="flex items-center justify-center gap-2 bg-[var(--accent)] hover:bg-[var(--status-warning)] text-[var(--bg-surface)] px-6 py-2 text-caption font-bold transition-colors shadow-md hover:shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Plus size={14} strokeWidth={2.5} aria-hidden />
              Nueva Partida
            </button>
          }
        />

        {/* KPIs Bento Grid */}
        <div className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm relative overflow-hidden group"
          >
            <p className="text-caption font-bold text-[var(--text-secondary)] uppercase tracking-[0.15em] mb-2">
              Total Partidas Maestras
            </p>
            <p className="text-titulo font-black text-[var(--text-primary)] tracking-tighter break-all">
              {loading ? "..." : totalPartidas}
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm relative overflow-hidden group"
          >
            <p className="text-caption font-bold text-[var(--text-secondary)] uppercase tracking-[0.15em] mb-2">
              Costo Directo Promedio
            </p>
            <p className="text-titulo font-black text-[var(--text-primary)] tracking-tighter break-all">
              {loading ? "..." : `${formatCLPCanonical(avgCosto)}`}
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm relative overflow-hidden group flex flex-col justify-center @xl:col-span-2 @4xl:col-span-1"
          >
            <div className="relative w-full">
              <Search
                aria-hidden
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input aria-label="Buscar por código o descripción..."
                type="text"
                placeholder="Buscar por código o descripción..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-4 rounded-xl text-cuerpo focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 transition-colors bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)] shadow-inner"
              />
            </div>
          </motion.div>
        </div>

        {/* Table card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] shadow-sm overflow-hidden"
        >
          {loading ? (
            <div className="flex flex-col items-center justify-center p-20 text-[var(--text-muted)] animate-pulse">
              <div className="w-10 h-10 border-4 border-[var(--primary)]/20 border-t-[var(--primary)] rounded-full animate-spin mb-4" />
              <p className="text-caption font-bold uppercase tracking-widest">
                Cargando Catálogo...
              </p>
            </div>
          ) : filteredApus.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-20 text-[var(--text-muted)]">
              <GitMerge
                size={48}
                strokeWidth={1}
                className="mb-4 opacity-30"
                aria-hidden
              />
              <p className="text-cuerpo font-bold text-[var(--text-primary)] mb-2">
                No hay partidas maestras
              </p>
              <p className="text-caption text-[var(--text-secondary)]">
                Crea una Nueva Partida para iniciar la construcción.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full min-w-[720px] text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-elevated)]/50 border-b border-[var(--border-subtle)]">
                    <th className="px-6 py-4 font-mono text-caption font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em] whitespace-nowrap">
                      Código
                    </th>
                    <th className="px-6 py-4 font-mono text-caption font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em]">
                      Descripción
                    </th>
                    <th className="px-6 py-4 font-mono text-caption font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em] text-center whitespace-nowrap">
                      Unidad
                    </th>
                    <th className="px-6 py-4 font-mono text-caption font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em] text-right whitespace-nowrap">
                      Rend. Diario
                    </th>
                    <th className="px-6 py-4 font-mono text-caption font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em] text-right whitespace-nowrap">
                      Costo Directo
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredApus.map((apu) => (
                    <tr
                      key={apu.id}
                      onClick={() => router.push(`/dashboard/apus/${apu.id}`)}
                      className="group cursor-pointer hover:bg-[var(--bg-elevated)] transition-colors duration-200"
                    >
                      <td className="px-6 py-4">
                        <span className="font-mono text-caption font-bold text-[var(--primary)]/70 bg-[var(--primary)]/5 px-2 py-1 rounded border border-[var(--primary)]/10">
                          {apu.codigo}
                        </span>
                      </td>
                      <td className="px-6 py-4 break-words">
                        <p className="text-caption font-bold text-[var(--text-primary)] group-hover:text-[var(--primary)] transition-colors">
                          {apu.descripcion}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="text-caption font-medium text-[var(--text-secondary)] bg-[var(--bg-base)] px-2 py-1 rounded border border-[var(--border-default)]">
                          {apu.unidad}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-caption font-medium text-[var(--text-secondary)]">
                          {apu.rendimientoDiario}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap tabular-nums font-mono">
                        <span className="text-cuerpo font-black tracking-tight text-[var(--text-primary)] group-hover:text-[var(--primary)] transition-colors">
                          {formatCLPCanonical(apu.costoDirecto || 0)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
