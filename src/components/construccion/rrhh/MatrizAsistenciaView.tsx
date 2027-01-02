"use client";

import { AvisoPlanillaCelular } from "@/components/ui/AvisoPlanillaCelular";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { listarDotacion } from "@/lib/services/dotacionClient";
import { esErrorPorPlan } from "@/lib/utils/errorConsultaApi";
import { AVISO_DOTACION_SIN_PLAN } from "@/lib/domain/billing/moduloAcceso";
import { B2BEmptyState, B2BErrorState } from "@/components/b2b/B2BStates";
import type { TrabajadorDotacion } from "@/lib/domain/hr/dotacionPublica";
import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { RRHHRepository } from "@/lib/repositories/RRHHRepo";
import {
  Trabajador,
  RegistroAsistenciaMensual,
  CodigoAsistencia,
} from "@/types/rrhh";
import {
  Calendar,
  Save,
  Loader2,
  UserCheck,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import { B2BButton } from "@/components/b2b/B2BButton";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";

const ESTADOS: Record<
  CodigoAsistencia,
  { bg: string; color: string; label: string }
> = {
  P: { bg: "var(--status-success)", color: "var(--text-inverse)", label: "Presente" },
  F: { bg: "var(--status-error)", color: "var(--text-inverse)", label: "Falta" },
  L: { bg: "var(--status-warning)", color: "var(--text-inverse)", label: "Licencia" },
  V: { bg: "var(--primary)", color: "var(--text-inverse)", label: "Vacaciones" },
  S: { bg: "var(--text-muted)", color: "var(--text-inverse)", label: "Suspendido" },
};

const CICLO: CodigoAsistencia[] = ["P", "F", "L", "V"];

const sty = {
  page: {
    padding: "1.5rem",
    maxWidth: "100vw",
    display: "flex",
    flexDirection: "column" as const,
    gap: "1.5rem",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap" as const,
    gap: "1rem",
  },
  titleRow: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    color: "var(--text-primary)",
    fontSize: "1.25rem",
    fontWeight: 700,
  },
  subtitle: {
    color: "var(--text-secondary)",
    fontSize: "0.8rem",
    marginTop: "0.25rem",
  },
  controls: {
    display: "flex",
    alignItems: "center",
    gap: "1rem",
    flexWrap: "wrap" as const,
  },
  monthInput: {
    background: "var(--bg-surface)",
    border: "1px solid var(--border-default)",
    borderRadius: "0.375rem",
    padding: "0.5rem 0.5rem",
    color: "var(--text-primary)",
    fontSize: "0.875rem",
    outline: "none",
  },
  saveBtn: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    background: "var(--primary)",
    color: "var(--text-inverse)",
    padding: "0.5rem 1.5rem",
    borderRadius: "0.5rem",
    fontWeight: 700,
    border: "none",
    cursor: "pointer",
    fontSize: "0.875rem",
    letterSpacing: "0.03em",
  },
  legend: {
    display: "flex",
    flexWrap: "wrap" as const,
    gap: "1rem",
    background: "var(--bg-surface)",
    border: "1px solid var(--border-default)",
    padding: "1rem 1rem",
    borderRadius: "0.5rem",
  },
  legendItem: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    fontSize: "0.75rem",
    color: "var(--text-secondary)",
  },
  emptyAlert: {
    background: "color-mix(in srgb, var(--status-warning) 12%, transparent)",
    border: "1px solid color-mix(in srgb, var(--status-warning) 40%, transparent)",
    borderRadius: "0.5rem",
    padding: "1rem 1rem",
    display: "flex",
    alignItems: "center",
    gap: "1rem",
    color: "var(--status-warning)",
    fontSize: "0.875rem",
  },
  tableWrap: {
    background: "var(--bg-surface)",
    border: "1px solid var(--border-default)",
    borderRadius: "0.75rem",
    overflow: "hidden",
  },
  tableScroll: {
    overflowX: "auto" as const,
    maxHeight: "max(320px, calc(100dvh - 320px))",
    overflowY: "auto" as const,
  },
  table: {
    width: "100%",
    borderCollapse: "collapse" as const,
    fontSize: "0.75rem",
  },
  thead: {
    background: "var(--bg-elevated)",
    color: "var(--text-secondary)",
    position: "sticky" as const,
    top: 0,
    zIndex: 10,
  },
  thNombre: {
    padding: "1rem 1rem",
    fontWeight: 700,
    borderRight: "1px solid var(--border-default)",
    background: "var(--bg-elevated)",
    position: "sticky" as const,
    left: 0,
    zIndex: 20,
    width: 220,
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
  },
  thDay: {
    width: 40,
    minWidth: 40,
    textAlign: "center" as const,
    padding: "1rem 0",
    borderRight: "1px solid var(--border-subtle)",
    fontWeight: 700,
  },
  thDayWend: {
    width: 40,
    minWidth: 40,
    textAlign: "center" as const,
    padding: "1rem 0",
    borderRight: "1px solid var(--border-subtle)",
    fontWeight: 700,
    opacity: 0.45,
  },
  tdNombre: {
    padding: "0.5rem 1rem",
    borderRight: "1px solid var(--border-default)",
    background: "var(--bg-surface)",
    position: "sticky" as const,
    left: 0,
    zIndex: 5,
    boxShadow: "2px 0 5px -2px rgba(0,0,0,0.1)",
  },
  tdDay: {
    padding: 0,
    borderRight: "1px solid var(--border-subtle)",
    textAlign: "center" as const,
    cursor: "pointer",
  },
  tdDayWend: {
    padding: 0,
    borderRight: "1px solid var(--border-subtle)",
    textAlign: "center" as const,
    cursor: "default",
    opacity: 0.45,
  },
  cell: {
    width: 40,
    height: 40,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    width: 28,
    height: 28,
    borderRadius: "0.375rem",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 700,
    fontSize: "0.7rem",
  },
  savedBadge: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    color: "var(--status-success)",
    fontSize: "0.8rem",
    fontWeight: 600,
  },
};

export function MatrizAsistenciaView({ projectId }: { projectId: string }) {
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [asistencia, setAsistencia] =
    useState<RegistroAsistenciaMensual | null>(null);
  const [mesCorte, setMesCorte] = useState<string>(
    fechaISOChile().slice(0, 7),
  );
  const [loading, setLoading] = useState(true);
  // Una lista que no se pudo leer no se muestra como «No hay trabajadores».
  const [sinLista, setSinLista] = useState<"plan" | "falla" | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const { sesion, user } = useAuth();
  const repo = new RRHHRepository();

  async function loadData() {
    if (!sesion?.organizationId) return;
    setLoading(true);
    setSaved(false);
    setSinLista(null);
    try {
      const [tData, aData] = await Promise.all([
        listarDotacion<TrabajadorDotacion & Partial<Trabajador>>(projectId),
        repo.getAsistenciaMensual(projectId, mesCorte),
      ]);
      setTrabajadores(tData as unknown as Trabajador[]);
      setAsistencia(
        aData ?? {
          id: mesCorte,
          organizationId: sesion.organizationId,
          projectId,
          mesCorte,
          matriz: {},
          horasExtras: {},
          actualizadoPor: user?.uid ?? "",
        },
      );
    } catch (error: unknown) {
      setAsistencia(null);
      if (esErrorPorPlan(error)) {
        setSinLista("plan");
        return;
      }
      console.error(error);
      setSinLista("falla");
      toast.error("No se pudo cargar la asistencia del mes. Vuelve a entrar.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setTimeout(() => void loadData(), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, mesCorte]);

  const handleSave = async () => {
    if (!asistencia) return;
    setSaving(true);
    try {
      await repo.saveAsistenciaMensual(projectId, asistencia);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (error: unknown) {
      console.error(error);
      toast.error(
        "No se pudo guardar la asistencia del mes. No se guardó nada — vuelve a intentarlo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleCelda = (rut: string, dia: string) => {
    if (!asistencia) return;
    const matriz = { ...asistencia.matriz };
    if (!matriz[rut]) matriz[rut] = {};

    const actual = matriz[rut][dia] as CodigoAsistencia | undefined;
    const idx = actual ? CICLO.indexOf(actual) : -1;
    const next = CICLO[(idx + 1) % CICLO.length];

    if (next === CICLO[0] && !actual) {
      matriz[rut][dia] = next;
    } else if (idx === CICLO.length - 1) {
      delete matriz[rut][dia];
    } else {
      matriz[rut][dia] = next;
    }

    setAsistencia({ ...asistencia, matriz });
    setSaved(false);
  };

  const [anio, mes] = mesCorte.split("-").map(Number);
  const diasEnMes = new Date(anio, mes, 0).getDate();
  const diasArray = Array.from({ length: diasEnMes }, (_, i) => i + 1);

  const esFinDeSemana = (dia: number) => {
    const d = new Date(
      `${mesCorte}-${dia.toString().padStart(2, "0")}T12:00:00`,
    );
    return d.getDay() === 0 || d.getDay() === 6;
  };

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          height: "50vh",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Loader2
          size={32}
          className="animate-spin"
          style={{ color: "var(--text-muted)" }}
        />
      </div>
    );
  }

  return (
    <div style={sty.page}>
      <EncabezadoPagina
        icono={Calendar}
        seccion="Obra · Recursos humanos"
        titulo="Matriz de asistencia"
        descripcion="Control mensual de cuadrillas. Toca una celda para ciclar estados."
        acciones={
          <>
            {saved && (
              <motion.div
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                style={sty.savedBadge}
              >
                <CheckCircle size={16} /> Guardado
              </motion.div>
            )}
            <input
              type="month"
              aria-label="Mes de asistencia"
              value={mesCorte}
              onChange={(e) => setMesCorte(e.target.value)}
              style={sty.monthInput}
            />
            <B2BButton
              icon={Save}
              cargando={saving}
              onClick={() => void handleSave()}
              disabled={saving || sinLista !== null}
            >
              Guardar
            </B2BButton>
          </>
        }
      />

      {/* Leyenda */}
      <div style={sty.legend}>
        {(
          Object.entries(ESTADOS) as [
            CodigoAsistencia,
            (typeof ESTADOS)[CodigoAsistencia],
          ][]
        ).map(([k, v]) => (
          <div key={k} style={sty.legendItem}>
            <div
              style={{
                width: 20,
                height: 20,
                borderRadius: "0.25rem",
                background: v.bg,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: v.color,
                fontSize: "0.7rem",
                fontWeight: 700,
              }}
            >
              {k}
            </div>
            <span>{v.label}</span>
          </div>
        ))}
      </div>

      {sinLista === "plan" ? (
        <B2BEmptyState titulo="Sin lista de personal" detalle={AVISO_DOTACION_SIN_PLAN} />
      ) : sinLista === "falla" ? (
        <B2BErrorState mensaje="No se pudo cargar la asistencia del mes. Vuelve a entrar para intentarlo de nuevo." />
      ) : trabajadores.length === 0 ? (
        <div style={sty.emptyAlert}>
          <AlertCircle size={20} style={{ flexShrink: 0, color: "var(--status-warning)" }} />
          <p>
            No hay trabajadores asignados a este proyecto. Añade personal desde
            el Directorio.
          </p>
        </div>
      ) : (
        <div style={sty.tableWrap}>
          <AvisoPlanillaCelular que="La matriz de asistencia" />
          <div style={sty.tableScroll}>
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Matriz de asistencia">
              <table data-tabla="matriz" style={sty.table}>
                <thead style={sty.thead}>
                  <tr>
                    <th style={sty.thNombre}>Trabajador</th>
                    {diasArray.map((dia) => (
                      <th
                        key={dia}
                        style={esFinDeSemana(dia) ? sty.thDayWend : sty.thDay}
                      >
                        {dia}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {trabajadores.map((t) => (
                    <tr
                      key={t.id}
                      style={{ borderBottom: "1px solid var(--border-subtle)" }}
                    >
                      <td style={sty.tdNombre}>
                        <div
                          style={{
                            fontWeight: 700,
                            color: "var(--text-primary)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            maxWidth: 200,
                          }}
                        >
                          {t.nombres} {t.apellidos}
                        </div>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.5rem",
                            color: "var(--text-muted)",
                            fontSize: "0.65rem",
                            marginTop: 2.0,
                          }}
                        >
                          <UserCheck size={10} /> {t.cargoId}
                        </div>
                      </td>
                      {diasArray.map((dia) => {
                        const diaStr = dia.toString().padStart(2, "0");
                        const estadoActual = asistencia?.matriz?.[t.id]?.[
                          diaStr
                        ] as CodigoAsistencia | undefined;
                        const finde = esFinDeSemana(dia);
  
                        return (
                          <td
                            key={dia}
                            style={finde ? sty.tdDayWend : sty.tdDay}
                            onClick={() => {
                              if (!finde) toggleCelda(t.id, diaStr);
                            }}
                          >
                            <div
                              style={{
                                ...sty.cell,
                                background: finde
                                  ? "var(--bg-base)"
                                  : "transparent",
                              }}
                            >
                              {estadoActual && (
                                <div
                                  style={{
                                    ...sty.badge,
                                    background: ESTADOS[estadoActual].bg,
                                    color: ESTADOS[estadoActual].color,
                                  }}
                                >
                                  {estadoActual}
                                </div>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
