"use client";

/**
 * RRHH — ASISTENCIA DIARIA (control de terreno)
 *
 * Vista para que el jefe de obra marque, día por día, el estado de cada
 * trabajador del proyecto activo y registre atrasos / horas extras.
 *
 * - Listado de trabajadores: RRHHRepository.listTrabajadores (ya existente,
 *   no se duplica) filtrado por el proyecto activo.
 * - Persistencia: HRRepository.registrarAsistenciaDiaMasivo — 1 solo
 *   writeBatch atómico para TODOS los trabajadores del día (evita que un
 *   corte de red deje el día a medio guardar), con `organizationId`
 *   inyectado server-side desde el JWT (nunca enviado por el cliente).
 * - Horas ordinarias: el valor pre-cargado usa la jornada semanal vigente
 *   (Ley 21.561 — 42h desde 26-abr-2026) repartida en 5 días; es solo el
 *   default del input, editable por fila — la regla legal en sí vive
 *   documentada en `@/lib/domain/hr/remuneracionesTypes.ts`, no aquí.
 * - Estética: misma cabina de control oscura que el resto del bloque
 *   financiero — `data-theme="midnight"` anclado en la raíz, sin colores
 *   Tailwind fijos.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  CalendarDays,
  Save,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  FolderOpen,
  Clock,
  Users as UsersIcon,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { RRHHRepository } from "@/lib/repositories/RRHHRepo";
import { HRRepository } from "@/lib/repositories/HRRepository";
import type { Trabajador } from "@/types/rrhh";
import type { EstadoAsistencia } from "@/lib/domain/hr/remuneracionesTypes";

const rrhhRepository = new RRHHRepository();
const hrRepository = new HRRepository();

// ─── Constantes de UI (no de dominio) ───────────────────────────────────────

/** Jornada ordinaria semanal vigente / 5 días — Ley 21.561, 42h desde 26-abr-2026.
 *  Solo precarga el input; el jefe de obra lo ajusta por trabajador y turno.
 *  La regla legal en sí (y su calendario) está documentada en remuneracionesTypes.ts. */
const HORAS_ORDINARIAS_DEFAULT = Math.round((42 / 5) * 10) / 10; // 8.4

const ESTADO_OPCIONES: { value: EstadoAsistencia; label: string; color: string }[] = [
  { value: "presente", label: "Presente", color: "var(--status-success)" },
  { value: "ausente", label: "Ausente", color: "var(--status-error)" },
  { value: "licencia", label: "Licencia", color: "var(--status-info)" },
  { value: "vacaciones", label: "Vacaciones", color: "var(--status-warning)" },
];

function colorEstado(estado: EstadoAsistencia): string {
  return ESTADO_OPCIONES.find((o) => o.value === estado)?.color ?? "var(--text-muted)";
}

function hoyISO(): string {
  return new Date().toISOString().slice(0, 10);
}

// ─── Tipos locales de fila editable ─────────────────────────────────────────

interface FilaAsistencia {
  trabajadorId: string;
  nombre: string;
  cargo: string;
  estado: EstadoAsistencia;
  horasOrdinarias: number;
  horasExtras: number;
  atrasoMinutos: number;
}

function filaInicial(t: Trabajador): FilaAsistencia {
  return {
    trabajadorId: t.id,
    nombre: `${t.nombres} ${t.apellidos}`.trim(),
    cargo: t.cargoId || "—",
    estado: t.estado === "licencia" ? "licencia" : "presente",
    horasOrdinarias: HORAS_ORDINARIAS_DEFAULT,
    horasExtras: 0,
    atrasoMinutos: 0,
  };
}

// ─── Badge de estado ─────────────────────────────────────────────────────────

function EstadoBadge({ estado }: { estado: EstadoAsistencia }) {
  const opt = ESTADO_OPCIONES.find((o) => o.value === estado);
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider shrink-0"
      style={{ background: `color-mix(in srgb, ${opt?.color ?? "var(--text-muted)"} 14%, transparent)`, border: `1px solid color-mix(in srgb, ${opt?.color ?? "var(--text-muted)"} 30%, transparent)`, color: opt?.color }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: opt?.color }} />
      {opt?.label ?? estado}
    </span>
  );
}

// ─── Página ──────────────────────────────────────────────────────────────────

export default function AsistenciaDiariaPage() {
  const { user, sesion } = useAuth();
  const { proyectoId, proyecto } = useProyectoActivo();

  const [fecha, setFecha] = useState<string>(hoyISO());
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [filas, setFilas] = useState<Record<string, FilaAsistencia>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardadoOk, setGuardadoOk] = useState(false);

  // Carga la nómina del proyecto + la asistencia ya registrada de la fecha elegida (si existe).
  useEffect(() => {
    const organizationId = sesion?.organizationId;
    if (!organizationId || !proyectoId) return;

    let cancelado = false;
    setIsLoading(true);
    setError(null);
    setGuardadoOk(false);

    (async () => {
      try {
        const lista = await rrhhRepository.listTrabajadores(organizationId, proyectoId);
        const activos = lista.filter((t) => t.estado !== "finiquitado");
        if (cancelado) return;
        setTrabajadores(activos);

        const existentes = await Promise.all(
          activos.map((t) => hrRepository.getAsistencia(t.id, fecha))
        );
        if (cancelado) return;

        const nuevasFilas: Record<string, FilaAsistencia> = {};
        activos.forEach((t, i) => {
          const previo = existentes[i];
          nuevasFilas[t.id] = previo
            ? {
                trabajadorId: t.id,
                nombre: `${t.nombres} ${t.apellidos}`.trim(),
                cargo: t.cargoId || "—",
                estado: previo.estado,
                horasOrdinarias: previo.horasOrdinarias,
                horasExtras: previo.horasExtras,
                atrasoMinutos: previo.atrasoMinutos,
              }
            : filaInicial(t);
        });
        setFilas(nuevasFilas);
      } catch (err) {
        console.error("[AsistenciaDiariaPage] Error cargando nómina/asistencia", err);
        if (!cancelado) setError("No se pudo cargar la nómina o la asistencia de la fecha.");
      } finally {
        if (!cancelado) setIsLoading(false);
      }
    })();

    return () => {
      cancelado = true;
    };
  }, [sesion?.organizationId, proyectoId, fecha]);

  const actualizarFila = useCallback((trabajadorId: string, cambios: Partial<FilaAsistencia>) => {
    setFilas((prev) => {
      const actual = prev[trabajadorId];
      if (!actual) return prev;
      const siguiente = { ...actual, ...cambios };
      // Si el estado deja de ser "presente", no corresponde registrar horas/atraso del día.
      if (siguiente.estado !== "presente") {
        siguiente.horasOrdinarias = 0;
        siguiente.horasExtras = 0;
        siguiente.atrasoMinutos = 0;
      }
      return { ...prev, [trabajadorId]: siguiente };
    });
    setGuardadoOk(false);
  }, []);

  const resumen = useMemo(() => {
    const valores = Object.values(filas);
    return {
      presentes: valores.filter((f) => f.estado === "presente").length,
      ausentes: valores.filter((f) => f.estado === "ausente").length,
      licencias: valores.filter((f) => f.estado === "licencia").length,
      vacaciones: valores.filter((f) => f.estado === "vacaciones").length,
      horasExtrasTotal: valores.reduce((acc, f) => acc + f.horasExtras, 0),
    };
  }, [filas]);

  const handleGuardar = async () => {
    if (!user || trabajadores.length === 0) return;
    setIsSaving(true);
    setError(null);
    try {
      const registros = Object.values(filas).map((f) => ({
        trabajadorId: f.trabajadorId,
        fecha,
        horasOrdinarias: f.horasOrdinarias,
        horasExtras: f.horasExtras,
        atrasoMinutos: f.atrasoMinutos,
        estado: f.estado,
      }));
      await hrRepository.registrarAsistenciaDiaMasivo(registros, user);
      setGuardadoOk(true);
    } catch (err) {
      console.error("[AsistenciaDiariaPage] Error guardando asistencia", err);
      setError("No se pudo guardar la asistencia del día. Intenta nuevamente.");
    } finally {
      setIsSaving(false);
    }
  };

  // ── Sin proyecto activo ──────────────────────────────────────────────────
  if (!proyectoId) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8" style={{ background: "var(--bg-base)" }}>
        <div className="card-enterprise p-10 max-w-md text-center" style={{ backdropFilter: "blur(12px)" }}>
          <FolderOpen size={32} className="mx-auto mb-4" style={{ color: "var(--text-muted)" }} />
          <h2 className="text-base font-bold mb-2" style={{ color: "var(--text-primary)" }}>
            Ningún proyecto activo
          </h2>
          <p className="text-[12px] mb-5" style={{ color: "var(--text-secondary)" }}>
            Selecciona un proyecto para registrar la asistencia diaria de su cuadrilla.
          </p>
          <Link href="/dashboard/proyectos" className="btn-primary inline-block">
            Ir a Proyectos
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-base)" }}>
      <div className="max-w-[1100px] mx-auto px-6 py-8">
        {/* ── Header ────────────────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-7">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] mb-1.5" style={{ color: "var(--text-muted)" }}>
              Capital Humano — Asistencia Diaria
            </p>
            <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)", fontFamily: "var(--font-sora)" }}>
              {proyecto?.nombre ?? "Proyecto activo"}
            </h1>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[9.5px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: "var(--text-muted)" }}>
              <CalendarDays size={11} /> Fecha
            </span>
            <input
              type="date"
              className="input-enterprise"
              value={fecha}
              max={hoyISO()}
              onChange={(e) => setFecha(e.target.value || hoyISO())}
            />
          </label>
        </div>

        {error && (
          <div
            className="flex items-center gap-2.5 rounded-xl px-4 py-3 mb-6 text-[12px]"
            style={{ background: "rgba(239,68,68,0.10)", border: "1px solid rgba(239,68,68,0.25)", color: "#ef4444" }}
          >
            <AlertTriangle size={14} /> {error}
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 size={24} className="animate-spin" style={{ color: "var(--primary)" }} />
          </div>
        ) : trabajadores.length === 0 ? (
          <div className="card-enterprise p-10 text-center" style={{ backdropFilter: "blur(12px)" }}>
            <UsersIcon size={28} className="mx-auto mb-3" style={{ color: "var(--text-muted)" }} />
            <p className="text-[13px]" style={{ color: "var(--text-secondary)" }}>
              Este proyecto no tiene trabajadores asignados todavía.
            </p>
          </div>
        ) : (
          <>
            {/* ── Resumen del día ─────────────────────────────────────────── */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
              {[
                { label: "Presentes", value: resumen.presentes, color: "var(--status-success)" },
                { label: "Ausentes", value: resumen.ausentes, color: "var(--status-error)" },
                { label: "Licencias", value: resumen.licencias, color: "var(--status-info)" },
                { label: "Vacaciones", value: resumen.vacaciones, color: "var(--status-warning)" },
                { label: "Horas Extras", value: resumen.horasExtrasTotal.toFixed(1), color: "var(--accent)" },
              ].map((kpi, i) => (
                <motion.div
                  key={kpi.label}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: i * 0.03 }}
                  className="kpi-card p-3.5"
                  style={{ backdropFilter: "blur(12px)" }}
                >
                  <p className="text-[9px] font-bold uppercase tracking-[0.1em] mb-1.5" style={{ color: "var(--text-muted)" }}>
                    {kpi.label}
                  </p>
                  <p className="font-mono text-lg font-semibold tabular-nums" style={{ color: kpi.color }}>
                    {kpi.value}
                  </p>
                </motion.div>
              ))}
            </div>

            {/* ── Listado de trabajadores ──────────────────────────────────── */}
            <div className="card-enterprise overflow-hidden mb-6" style={{ backdropFilter: "blur(12px)" }}>
              <div className="flex items-center justify-between px-5 py-3.5" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                <h2 className="text-[12px] font-bold uppercase tracking-wider" style={{ color: "var(--text-primary)" }}>
                  Cuadrilla — {trabajadores.length} trabajador{trabajadores.length !== 1 ? "es" : ""}
                </h2>
                {guardadoOk && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium" style={{ color: "var(--status-success)" }}>
                    <CheckCircle2 size={12} /> Asistencia guardada
                  </span>
                )}
              </div>

              <div className="overflow-x-auto custom-scrollbar">
                <table className="table-enterprise w-full">
                  <thead>
                    <tr>
                      <th>Trabajador</th>
                      <th>Cargo</th>
                      <th>Estado</th>
                      <th className="text-right">Hrs. Ordinarias</th>
                      <th className="text-right">Hrs. Extras</th>
                      <th className="text-right">Atraso (min)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trabajadores.map((t) => {
                      const fila = filas[t.id] ?? filaInicial(t);
                      const esPresente = fila.estado === "presente";
                      return (
                        <tr key={t.id}>
                          <td style={{ color: "var(--text-primary)" }}>{fila.nombre}</td>
                          <td style={{ color: "var(--text-secondary)" }}>{fila.cargo}</td>
                          <td>
                            <select
                              className="input-enterprise"
                              style={{ width: 140, color: colorEstado(fila.estado), fontWeight: 600 }}
                              value={fila.estado}
                              onChange={(e) => actualizarFila(t.id, { estado: e.target.value as EstadoAsistencia })}
                            >
                              {ESTADO_OPCIONES.map((o) => (
                                <option key={o.value} value={o.value}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="text-right">
                            <input
                              type="number"
                              min={0}
                              max={24}
                              step={0.1}
                              disabled={!esPresente}
                              value={fila.horasOrdinarias}
                              onChange={(e) => actualizarFila(t.id, { horasOrdinarias: Number(e.target.value) || 0 })}
                              className="bg-transparent text-right w-16 font-mono outline-none disabled:opacity-30"
                              style={{ color: "var(--text-secondary)" }}
                            />
                          </td>
                          <td className="text-right">
                            <input
                              type="number"
                              min={0}
                              max={12}
                              step={0.1}
                              disabled={!esPresente}
                              value={fila.horasExtras}
                              onChange={(e) => actualizarFila(t.id, { horasExtras: Number(e.target.value) || 0 })}
                              className="bg-transparent text-right w-16 font-mono outline-none disabled:opacity-30"
                              style={{ color: fila.horasExtras > 0 ? "var(--accent)" : "var(--text-secondary)" }}
                            />
                          </td>
                          <td className="text-right">
                            <input
                              type="number"
                              min={0}
                              step={1}
                              disabled={!esPresente}
                              value={fila.atrasoMinutos}
                              onChange={(e) => actualizarFila(t.id, { atrasoMinutos: Number(e.target.value) || 0 })}
                              className="bg-transparent text-right w-16 font-mono outline-none disabled:opacity-30"
                              style={{ color: fila.atrasoMinutos > 0 ? "var(--status-warning)" : "var(--text-secondary)" }}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ── Acciones ──────────────────────────────────────────────────── */}
            <div className="flex items-center justify-between gap-4">
              <p className="text-[11px] flex items-center gap-1.5" style={{ color: "var(--text-muted)" }}>
                <Clock size={12} /> Jornada ordinaria pre-cargada según Ley 21.561 (42h/semana vigente) — ajustable por trabajador.
              </p>
              <button
                type="button"
                className="btn-primary inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={handleGuardar}
                disabled={isSaving}
              >
                {isSaving ? (
                  <>
                    <Loader2 size={13} className="animate-spin" /> Guardando…
                  </>
                ) : (
                  <>
                    <Save size={13} /> Guardar Asistencia del Día
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
                                            