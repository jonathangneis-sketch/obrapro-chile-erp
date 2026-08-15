"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ShieldAlert, Eye, AlertCircle, Plus, ChevronRight,
  Clock, CheckCircle2, XCircle, Loader2, FileWarning,
  Scale, Users, AlertTriangle, PhoneCall
} from "lucide-react";
import { LeyKarinRepo } from "@/lib/repositories/LeyKarinRepo";
import { updateEstadoDenunciaAction } from "@/app/actions/leyKarinActions";
import { DenunciaKarin } from "@/types/rrhh/compliance";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import Link from "next/link";
import {
  calcularPlazoLeyKarin,
  describirPlazo,
  type SeveridadPlazo,
} from "@/lib/domain/hr/plazosLeyKarin";

// ── Config de estados ──────────────────────────────────────────────────────────

/**
 * Configuración visual por estado de denuncia.
 *
 * ⚠️ CORREGIDO 2026-08-13. Este mapa estaba desalineado del tipo canónico
 * (`DenunciaLeyKarin["estado"]` en `@/types/rrhh/compliance`), y al estar
 * tipado como `Record<string, ...>` el compilador no podía advertirlo:
 *  - Tenía `cerrada` y `desestimada`, que NO son estados válidos → badges
 *    muertos que nunca se renderizaban.
 *  - Le FALTABAN `resuelta` y `derivada_dt`, que sí son estados válidos y
 *    reales → una denuncia resuelta o derivada a la Dirección del Trabajo
 *    caía en el fallback y se mostraba como "Ingresada", es decir, la UI
 *    informaba lo contrario de la realidad en el módulo de mayor riesgo legal.
 *
 * Se tipa como `Record<EstadoDenuncia, ...>` para que el compilador obligue a
 * cubrir todos los estados si el tipo cambia.
 */
type EstadoDenuncia =
  | "ingresada"
  | "medidas_resguardo"
  | "en_investigacion"
  | "derivada_dt"
  | "resuelta";

const ESTADO_CFG: Record<EstadoDenuncia, { label: string; classes: string; icon: React.ElementType }> = {
  ingresada:         { label: "Ingresada",            classes: "bg-amber-500/10 text-amber-600 border-amber-500/20",   icon: AlertCircle },
  medidas_resguardo: { label: "Medidas de Resguardo", classes: "bg-blue-500/10 text-blue-600 border-blue-500/20",      icon: ShieldAlert },
  en_investigacion:  { label: "En Investigación",     classes: "bg-purple-500/10 text-purple-600 border-purple-500/20", icon: Scale },
  derivada_dt:       { label: "Derivada a la DT",     classes: "bg-red-500/10 text-red-600 border-red-500/20",          icon: XCircle },
  resuelta:          { label: "Resuelta",             classes: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20", icon: CheckCircle2 },
};

const TIPO_LABEL: Record<string, string> = {
  acoso_laboral:     "Acoso Laboral",
  acoso_sexual:      "Acoso Sexual",
  violencia_trabajo: "Violencia en el Trabajo",
};

// ── Normativa info ─────────────────────────────────────────────────────────────

const NORMATIVA = [
  { icon: Clock, text: "Plazo máximo 3 días hábiles para medidas de resguardo (Art. 211-B CT)" },
  { icon: FileWarning, text: "El empleador debe remitir la denuncia a la DT o Inspección del Trabajo (Art. 211-C CT)" },
  { icon: Scale, text: "Investigación interna máximo 30 días hábiles (Ley N°21.643)" },
  { icon: Users, text: "Confidencialidad obligatoria de las partes (Art. 211-D CT)" },
];

// ── Semaforización de plazos ───────────────────────────────────────────────────

/**
 * Estilos por severidad del plazo legal.
 *
 * Las clases se declaran como strings literales completos: interpolar el nombre
 * de la clase (`bg-${x}-500/10`) haría que el JIT de Tailwind no la detecte y la
 * elimine del bundle.
 */
const SEVERIDAD_CFG: Record<SeveridadPlazo, { classes: string; icon: React.ElementType }> = {
  ok:         { classes: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20", icon: Clock },
  por_vencer: { classes: "bg-amber-500/10 text-amber-600 border-amber-500/20",       icon: AlertTriangle },
  vencido:    { classes: "bg-red-500/10 text-red-600 border-red-500/20",             icon: AlertCircle },
};

export default function LeyKarinDashboard() {
  const { user, sesion } = useAuth();
  const [denuncias, setDenuncias] = useState<DenunciaKarin[]>([]);
  const [loading, setLoading] = useState(true);
  const [accionando, setAccionando] = useState<string | null>(null);

  /**
   * Fecha de referencia del cómputo de plazos, fijada una sola vez al montar.
   * Se mantiene en estado (y no se llama `new Date()` en cada render) para que
   * todas las filas se computen contra el mismo instante y no haya desajuste
   * entre el render del servidor y el del cliente.
   */
  const [hoy] = useState<Date>(() => new Date());

  useEffect(() => {
    if (!sesion?.organizationId) return;
    async function load() {
      try {
        const data = await LeyKarinRepo.listDenuncias(sesion!.organizationId);
        setDenuncias(data);
      } catch {
        toast.error("Error al cargar denuncias");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [sesion]);

  const handleTomarMedidas = async (id: string) => {
    if (!user) return;
    setAccionando(id);
    try {
      const idToken = await user.getIdToken();
      await updateEstadoDenunciaAction(idToken, id, "medidas_resguardo", "Separación preventiva de área");
      toast.success("Medidas de resguardo aplicadas", {
        description: "Se ha registrado la acción y notificado a Gerencia.",
      });
      setDenuncias((prev) =>
        prev.map((d) =>
          d.id === id
            ? { ...d, estado: "medidas_resguardo", medidasResguardo: "Separación preventiva de área" }
            : d,
        ),
      );
    } catch {
      toast.error("Error al actualizar el estado de la denuncia.");
    } finally {
      setAccionando(null);
    }
  };

  const ingresadas = denuncias.filter((d) => d.estado === "ingresada").length;
  const activas    = denuncias.filter((d) => d.estado !== "resuelta" && d.estado !== "derivada_dt").length;

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans">
      {/* Nav */}
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
            <Link href="/dashboard/rrhh" className="hover:text-[var(--text-primary)] transition-colors">RRHH</Link>
            <ChevronRight size={14} />
            <span className="text-[var(--text-primary)] font-semibold">Ley Karín</span>
            <span className="ml-2 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider bg-rose-500/10 text-rose-500 border border-rose-500/20 rounded-md">
              Confidencial
            </span>
          </div>
          {/* Antes era un <button> sin onClick: no abría ningún formulario. El canal
              de denuncia SÍ existe y funciona — es la página pública
              `/denuncia-karin?org=<organizationId>`, la misma que la empresa publica
              en su Reglamento Interno (Ley N°21.643). En vez de duplicar aquí un
              formulario, el control ahora lleva al canal real. Sin organización
              activa no se puede componer el enlace, así que se deshabilita. */}
          {sesion?.organizationId ? (
            <Link
              href={`/denuncia-karin?org=${encodeURIComponent(sesion.organizationId)}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 rounded-md transition-colors shadow-lg shadow-rose-500/20"
              title="Abre el canal de denuncia (Ley N°21.643). Es el mismo enlace que se publica en el Reglamento Interno."
            >
              <Plus size={13} /> Ingresar denuncia
            </Link>
          ) : (
            <span
              className="flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-md border border-[var(--border-default)] text-[var(--text-muted)] opacity-60"
              title="Sin organización activa no se puede abrir el canal de denuncia."
            >
              <Plus size={13} /> Ingresar denuncia
            </span>
          )}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 pt-8 space-y-8">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            <span className="text-[10px] font-bold text-rose-500 uppercase tracking-[0.2em]">Módulo Confidencial · Ley N°21.643</span>
          </div>
          <h1 className="text-3xl font-black text-[var(--text-primary)] mb-2">Gestión Ley Karín</h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
            Protocolos de prevención del acoso laboral y sexual. Administración y seguimiento de denuncias conforme a la Ley N°21.643 y el Código del Trabajo.
          </p>
        </motion.div>

        {/* KPIs */}
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "Total Denuncias", value: denuncias.length, color: "#6366f1", icon: FileWarning },
            { label: "Requieren Acción Inmediata", value: ingresadas, color: "#f59e0b", icon: AlertTriangle },
            { label: "Casos Activos", value: activas, color: "#ef4444", icon: Scale },
          ].map((kpi) => (
            <div key={kpi.label} className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${kpi.color}15`, color: kpi.color }}>
                <kpi.icon size={18} />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{kpi.label}</p>
                <p className="text-2xl font-black text-[var(--text-primary)]">{loading ? "—" : kpi.value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Normativa rápida */}
        <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-5">
          <p className="text-xs font-bold text-amber-600 uppercase tracking-wider mb-3 flex items-center gap-2">
            <AlertTriangle size={13} /> Plazos legales obligatorios
          </p>
          <div className="grid grid-cols-2 gap-3">
            {NORMATIVA.map((n) => (
              <div key={n.text} className="flex items-start gap-2.5">
                <n.icon size={13} className="text-amber-500 mt-0.5 shrink-0" />
                <p className="text-xs text-[var(--text-secondary)]">{n.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Tabla de denuncias */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <p className="text-sm font-bold text-[var(--text-primary)]">Registro de Denuncias</p>
            <p className="text-xs text-[var(--text-muted)]">{denuncias.length} registros</p>
          </div>

          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 size={22} className="animate-spin text-[var(--text-muted)]" />
            </div>
          ) : denuncias.length === 0 ? (
            <div className="text-center py-16 flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                <ShieldAlert size={26} />
              </div>
              <div>
                <p className="text-sm font-bold text-[var(--text-primary)] mb-1">Sin denuncias activas</p>
                <p className="text-xs text-[var(--text-secondary)] max-w-xs">
                  Tu organización está cumpliendo las normativas de buen trato laboral.
                </p>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/60">
                    {["Fecha", "Tipo", "Denunciado", "Estado", "Plazo legal", "Acciones"].map((h) => (
                      <th key={h} className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {denuncias.map((d) => {
                    const cfg = ESTADO_CFG[d.estado] ?? ESTADO_CFG.ingresada;
                    const EstIcon = cfg.icon;

                    // Cómputo del plazo legal vigente (Art. 211-B / 211-C CT).
                    // Sin fecha de denuncia no hay plazo que computar: se muestra
                    // "—" en vez de inventar un punto de partida.
                    const fechaDenuncia = d.fechaDenuncia?.toDate ? d.fechaDenuncia.toDate() : null;
                    const plazo = fechaDenuncia
                      ? calcularPlazoLeyKarin(fechaDenuncia, d.estado, hoy)
                      : null;
                    const sevCfg = plazo ? SEVERIDAD_CFG[plazo.severidad] : null;
                    const SevIcon = sevCfg?.icon;

                    return (
                      <tr key={d.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                        <td className="px-5 py-4 text-sm text-[var(--text-secondary)]">
                          {d.fechaDenuncia?.toDate
                            ? d.fechaDenuncia.toDate().toLocaleDateString("es-CL")
                            : "—"}
                        </td>
                        <td className="px-5 py-4">
                          <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20">
                            {TIPO_LABEL[d.tipo] ?? d.tipo}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <p className="text-sm font-semibold text-[var(--text-primary)]">{d.denunciadoNombre}</p>
                          <p className="text-[11px] text-[var(--text-muted)]">{d.denunciadoCargo}</p>
                        </td>
                        <td className="px-5 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold border ${cfg.classes}`}>
                            <EstIcon size={10} />
                            {cfg.label}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          {plazo && sevCfg && SevIcon ? (
                            <div className="flex flex-col gap-1" title={plazo.fundamento}>
                              <span className={`inline-flex w-fit items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold border ${sevCfg.classes}`}>
                                <SevIcon size={10} />
                                {describirPlazo(plazo)}
                              </span>
                              <span className="text-[10px] text-[var(--text-muted)]">
                                {plazo.descripcion}
                                {plazo.diasHabilesPlazo !== null
                                  ? ` · ${plazo.diasHabilesTranscurridos}/${plazo.diasHabilesPlazo} días hábiles`
                                  : ""}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-[var(--text-muted)]">—</span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            {/* Sin onClick: no existe vista de detalle de la denuncia.
                                Se deshabilita en vez de simular que se puede abrir. */}
                            <button
                              disabled
                              title="La ficha de detalle de la denuncia aún no existe. La descripción íntegra y la evidencia se consultan fuera del sistema."
                              className="p-1.5 rounded-lg text-[var(--text-muted)] opacity-40 cursor-not-allowed"
                            >
                              <Eye size={14} />
                            </button>
                            {d.estado === "ingresada" && (
                              <button
                                onClick={() => handleTomarMedidas(d.id)}
                                disabled={accionando === d.id}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold rounded-lg transition-colors disabled:opacity-50"
                              >
                                {accionando === d.id
                                  ? <Loader2 size={11} className="animate-spin" />
                                  : <ShieldAlert size={11} />}
                                Aplicar Resguardo
                              </button>
                            )}
                            {/* Sin onClick: la remisión a la Dirección del Trabajo
                                (Art. 211-C CT) no está integrada — ni cambia el estado a
                                "derivada_dt" ni envía nada. Un botón "DT" que no hace
                                nada en un plazo legal de 3 días es exactamente el tipo de
                                falso completado que cuesta una multa. */}
                            <button
                              disabled
                              title="La remisión a la Dirección del Trabajo (Art. 211-C CT) no está integrada: debe hacerse por los canales oficiales de la DT dentro del plazo legal."
                              className="flex items-center gap-1.5 px-3 py-1.5 text-[var(--text-muted)] border border-[var(--border-default)] text-[10px] font-bold rounded-lg opacity-40 cursor-not-allowed"
                            >
                              <PhoneCall size={11} /> DT
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer legal */}
        <p className="text-[10px] text-[var(--text-muted)] text-center pb-1">
          Los plazos se computan en días hábiles de lunes a viernes desde la fecha de la denuncia y <strong>no descuentan feriados legales</strong>,
          por lo que el cómputo es conservador y puede adelantar el vencimiento. Es una ayuda de gestión y no sustituye el cómputo legal formal del caso.
        </p>
        <p className="text-[10px] text-[var(--text-muted)] text-center pb-4">
          Este módulo opera conforme a la Ley N°21.643 (Ley Karín), el Art. 211-A al 211-F del Código del Trabajo y la Circular N°3671 de la Dirección del Trabajo.
          Los datos aquí contenidos son estrictamente confidenciales.
        </p>
      </div>
    </div>
  );
}
