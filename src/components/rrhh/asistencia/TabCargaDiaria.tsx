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
 * - Horas ordinarias: el valor pre-cargado usa el tope legal de la fecha
 *   elegida, resuelto por `resolverJornadaSemanalMaxima` y repartido según
 *   los días pactados; es solo el default del input, editable por fila.
 * - Estética: misma cabina de control oscura que el resto del bloque
 *   financiero — `data-theme="midnight"` anclado en la raíz, sin colores
 *   Tailwind fijos.
 */

import { urlImagenQR } from "@/lib/utils/qrImagen";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  CalendarDays,
  Save,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  FolderOpen,
  Clock,
  Users as UsersIcon,
  QrCode,
  Download,
  Copy,
  Zap,
  MapPin,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { rrhhApplicationService } from "@/lib/services/rrhhApplicationService";
import {
  presupuestoMaestroService,
  Partida,
} from "@/lib/services/presupuestoMaestroService";
import { asistenciaRepository } from "@/lib/repositories/AsistenciaRepository";
import { crearQRTokenAction } from "@/app/actions/asistenciaActions";
import type { Trabajador } from "@/types/rrhh";
import { horasOrdinariasDeReferencia, horasOrdinariasDelDia } from "@/lib/domain/hr/jornadaDiaria";
import { resolverJornadaSemanalMaxima } from "@/lib/domain/hr/previredIndicadores";
import type { EstadoAsistencia } from "@/lib/domain/hr/remuneracionesTypes";
import { GEOCERCA_RADIO_DEFAULT } from "@/types/asistencia";

// Repositorios abstraídos por Application Service

// ─── Constantes de UI (no de dominio) ───────────────────────────────────────

const ESTADO_OPCIONES: {
  value: EstadoAsistencia;
  label: string;
  color: string;
}[] = [
  { value: "presente", label: "Presente", color: "var(--status-success)" },
  { value: "ausente", label: "Ausente", color: "var(--status-error)" },
  { value: "licencia", label: "Licencia", color: "var(--status-info)" },
  { value: "vacaciones", label: "Vacaciones", color: "var(--status-warning)" },
];

function colorEstado(estado: EstadoAsistencia): string {
  return (
    ESTADO_OPCIONES.find((o) => o.value === estado)?.color ??
    "var(--text-muted)"
  );
}

function hoyISO(): string {
  return fechaISOChile();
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
  partidaId?: string; // Centro de Costo
}

/**
 * Horas ordinarias del día para el trabajador: jornada máxima legal vigente
 * en ESA fecha (Ley 21.561) repartida en sus días pactados — misma regla que
 * el resumen de los marcajes (`horasOrdinariasDelDia`). Domingo, sábado en
 * distribución de 5 días y feriados proponen 0 ordinarias (lo trabajado va a
 * horas extra). Jornada exenta: se propone la jornada de referencia, sin
 * horas extra.
 */
function horasOrdinariasParaTrabajador(
  t: Trabajador,
  fechaISO: string,
): number {
  const datos = {
    jornada: t.jornada,
    distribucionDias: t.distribucionDias,
    distribucionJornada: t.distribucionJornada,
  };
  return (
    horasOrdinariasDelDia(datos, fechaISO) ??
    horasOrdinariasDeReferencia({ ...datos, jornada: undefined }, fechaISO) ??
    7
  );
}

function filaInicial(t: Trabajador, fechaISO: string): FilaAsistencia {
  return {
    trabajadorId: t.id,
    nombre: `${t.nombres} ${t.apellidos}`.trim(),
    cargo: t.cargoId || "—",
    estado: t.estado === "licencia" ? "licencia" : "presente",
    horasOrdinarias: horasOrdinariasParaTrabajador(t, fechaISO),
    horasExtras: 0,
    atrasoMinutos: 0,
    partidaId: "",
  };
}

// ─── Página ──────────────────────────────────────────────────────────────────

export default function TabCargaDiaria() {
  const { user, sesion, isAnonymous } = useAuth();
  const { proyectoId, proyecto } = useProyectoActivo();

  const [fecha, setFecha] = useState<string>(hoyISO());
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [filas, setFilas] = useState<Record<string, FilaAsistencia>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardadoOk, setGuardadoOk] = useState(false);

  // ── QR Panel state ──────────────────────────────────────────────────────────
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrLat, setQrLat] = useState(-33.4489);
  const [qrLng, setQrLng] = useState(-70.6693);
  const [qrRadio, setQrRadio] = useState(GEOCERCA_RADIO_DEFAULT);
  const [qrCopiado, setQrCopiado] = useState(false);
  const [qrExpandido, setQrExpandido] = useState(false);

  const orgId = sesion?.organizationId ?? "";

  const buildQRUrl = (tok: string) =>
    typeof window !== "undefined"
      ? `${window.location.origin}/marca-asistencia/${tok}`
      : `/marca-asistencia/${tok}`;
  const buildQRImg = (tok: string) =>
    urlImagenQR(buildQRUrl(tok), { tamano: 220, margen: 12 });

  // Cargar QR existente cuando hay proyecto activo
  useEffect(() => {
    if (!proyectoId || !orgId || isAnonymous) return;
    setQrLoading(true);
    asistenciaRepository
      .getQRTokenByProyecto(orgId, proyectoId)
      .then((qr) => {
        setQrToken(qr?.token ?? null);
        if (qr?.geocerca) {
          setQrLat(qr.geocerca.lat);
          setQrLng(qr.geocerca.lng);
          setQrRadio(qr.geocerca.radioMetros);
        }
      })
      .catch((e) => {
        console.error("[Asistencia] No se pudo leer el QR de la obra:", e);
        toast.error(
          "No se pudo leer el QR de la obra. No generes uno nuevo hasta reintentar: el actual dejaría de servir.",
        );
      })
      .finally(() => setQrLoading(false));
  }, [proyectoId, orgId, isAnonymous]);

  const generarQR = async () => {
    if (!proyectoId || !orgId || isAnonymous) return;
    setQrLoading(true);
    try {
      const idToken = await user?.getIdToken();
      if (!idToken) throw new Error("No autenticado");
      const qr = await crearQRTokenAction(idToken, {
        organizationId: orgId,
        proyectoId,
        proyectoNombre: proyecto?.nombre ?? proyectoId,
        geocerca: { lat: qrLat, lng: qrLng, radioMetros: qrRadio },
      });
      setQrToken(qr.token);
    } catch (e) {
      console.error(e);
      toast.error(
        "No se pudo generar el código QR de asistencia. Inténtalo de nuevo.",
      );
    } finally {
      setQrLoading(false);
    }
  };

  const copiarQR = () => {
    if (!qrToken) return;
    navigator.clipboard.writeText(buildQRUrl(qrToken)).then(() => {
      setQrCopiado(true);
      setTimeout(() => setQrCopiado(false), 2000);
    });
  };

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
        const { activos, existentes } =
          await rrhhApplicationService.getNominaConAsistencia(
            organizationId,
            proyectoId,
            fecha,
          );

        if (cancelado) return;
        setTrabajadores(activos);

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
                partidaId: previo.partidaId || "",
              }
            : filaInicial(t, fecha);
        });
        setFilas(nuevasFilas);
      } catch (err) {
        console.error(
          "[AsistenciaDiariaPage] Error cargando nómina/asistencia",
          err,
        );
        if (!cancelado)
          setError("No se pudo cargar la nómina o la asistencia de la fecha.");
      } finally {
        if (!cancelado) setIsLoading(false);
      }
    })();

    return () => {
      cancelado = true;
    };
  }, [sesion?.organizationId, proyectoId, fecha]);

  // Carga las partidas (Centros de Costo) para imputar gastos.
  useEffect(() => {
    if (!proyectoId) return;
    const unsub = presupuestoMaestroService.subscribeToPartidas(
      proyectoId,
      (data) => {
        setPartidas(data);
      },
    );
    return () => unsub();
  }, [proyectoId]);

  const actualizarFila = useCallback(
    (trabajadorId: string, cambios: Partial<FilaAsistencia>) => {
      setFilas((prev) => {
        const actual = prev[trabajadorId];
        if (!actual) return prev;
        const siguiente = { ...actual, ...cambios };
        // Si el estado deja de ser "presente", no corresponde registrar horas/atraso del día ni partida.
        if (siguiente.estado !== "presente") {
          siguiente.horasOrdinarias = 0;
          siguiente.horasExtras = 0;
          siguiente.atrasoMinutos = 0;
          siguiente.partidaId = "";
        }
        return { ...prev, [trabajadorId]: siguiente };
      });
      setGuardadoOk(false);
    },
    [],
  );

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
    if (!user || !proyectoId || trabajadores.length === 0) return;
    setIsSaving(true);
    setError(null);
    try {
      const registros = Object.values(filas).map((f) => {
        const t = trabajadores.find((trab) => trab.id === f.trabajadorId);
        return {
          trabajadorId: f.trabajadorId,
          fecha,
          horasOrdinarias: f.horasOrdinarias,
          horasExtras: f.horasExtras,
          atrasoMinutos: f.atrasoMinutos,
          estado: f.estado,
          partidaId: f.estado === "presente" ? f.partidaId : undefined,
          sueldoBase: t?.sueldoBase || 0,
        };
      });

      await rrhhApplicationService.guardarAsistenciaDelDia(
        proyectoId,
        registros,
        user,
      );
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
      <div
        className="flex items-center justify-center py-24 px-4"
        style={{ background: "transparent" }}
      >
        <div
          className="card-enterprise p-10 max-w-md text-center"
          style={{ backdropFilter: "blur(12px)" }}
        >
          <FolderOpen
            size={32}
            className="mx-auto mb-4"
            style={{ color: "var(--text-muted)" }}
          />
          <h2
            className="text-cuerpo font-bold mb-2"
            style={{ color: "var(--text-primary)" }}
          >
            Ningún proyecto activo
          </h2>
          <p
            className="text-caption mb-6"
            style={{ color: "var(--text-secondary)" }}
          >
            Selecciona un proyecto para registrar la asistencia diaria de su
            cuadrilla.
          </p>
          <Link
            href="/dashboard/proyectos"
            className="btn-primary inline-block"
          >
            Ir a Proyectos
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: "transparent" }}>
      <div className="max-w-[1100px] mx-auto px-0 @md:px-6 py-8">
        {/* ── Panel QR del Proyecto ──────────────────────────────────────── */}
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: 16,
            marginBottom: 24,
            overflow: "hidden",
          }}
        >
          {/* Header colapsable */}
          <button
            onClick={() => setQrExpandido((v) => !v)}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              padding: "16px 24px",
              background: "transparent",
              border: "none",
              cursor: "pointer",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                minWidth: 0,
              }}
            >
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  flexShrink: 0,
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border-default)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <QrCode size={15} color="var(--primary)" />
              </div>
              <div style={{ textAlign: "left", minWidth: 0 }}>
                <div
                  style={{
                    overflowWrap: "anywhere",
                    fontSize: "var(--tipo-caption)",
                    fontWeight: 700,
                    color: "var(--text-primary)",
                  }}
                >
                  QR de Marcaje — {proyecto?.nombre ?? "Proyecto"}
                </div>
                <div style={{ fontSize: "var(--tipo-caption)", color: "var(--text-muted)" }}>
                  {qrToken
                    ? "QR activo — trabajadores pueden escanear para marcar"
                    : "Sin QR generado — configura y genera uno"}
                </div>
              </div>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexShrink: 0,
              }}
            >
              {qrToken && (
                <span
                  style={{
                    fontSize: "var(--tipo-caption)",
                    fontWeight: 700,
                    color: "var(--status-success)",
                    background: "color-mix(in srgb, var(--status-success) 10%, transparent)",
                    border: "1px solid color-mix(in srgb, var(--status-success) 20%, transparent)",
                    borderRadius: 4,
                    padding: "2.0px 8px",
                  }}
                >
                  Activo
                </span>
              )}
              <span style={{ fontSize: "var(--tipo-caption)", color: "var(--text-muted)" }}>
                {qrExpandido ? "▲ Cerrar" : "▼ Ver QR"}
              </span>
            </div>
          </button>

          <AnimatePresence>
            {qrExpandido && (
              <motion.div
                key="qr-panel"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                style={{
                  overflow: "hidden",
                  borderTop: "1px solid var(--border-default)",
                }}
              >
                <div
                  className={
                    qrToken
                      ? "grid grid-cols-1 @4xl:grid-cols-[minmax(0,1fr)_260px]"
                      : "grid grid-cols-1"
                  }
                  style={{
                    padding: "24px",
                    gap: 24,
                  }}
                >
                  {/* Config */}
                  <div>
                    <div
                      className="grid grid-cols-1 @md:grid-cols-3"
                      style={{
                        gap: 16,
                        marginBottom: 16,
                      }}
                    >
                      <div>
                        <label htmlFor="tab-carga-diaria-radio-geocerca-m"
                          style={{
                            fontSize: "var(--tipo-caption)",
                            fontWeight: 800,
                            letterSpacing: "0.1em",
                            textTransform: "uppercase" as const,
                            color: "var(--text-muted)",
                            display: "block",
                            marginBottom: 8,
                          }}
                        >
                          Radio geocerca (m)
                        </label>
                        <input id="tab-carga-diaria-radio-geocerca-m"
                          type="number"
                          min={50}
                          max={5000}
                          step={50}
                          value={qrRadio}
                          onChange={(e) => setQrRadio(Number(e.target.value))}
                          style={{
                            width: "100%",
                            padding: "8px 8px",
                            background: "var(--bg-base)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 7,
                            color: "var(--text-primary)",
                            fontSize: "var(--tipo-caption)",
                            outline: "none",
                          }}
                        />
                      </div>
                      <div>
                        <label htmlFor="tab-carga-diaria-latitud"
                          style={{
                            fontSize: "var(--tipo-caption)",
                            fontWeight: 800,
                            letterSpacing: "0.1em",
                            textTransform: "uppercase" as const,
                            color: "var(--text-muted)",
                            display: "block",
                            marginBottom: 8,
                          }}
                        >
                          Latitud
                        </label>
                        <input id="tab-carga-diaria-latitud"
                          type="number"
                          step={0.000001}
                          value={qrLat}
                          onChange={(e) => setQrLat(Number(e.target.value))}
                          style={{
                            width: "100%",
                            padding: "8px 8px",
                            background: "var(--bg-base)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 7,
                            color: "var(--text-primary)",
                            fontSize: "var(--tipo-caption)",
                            outline: "none",
                          }}
                        />
                      </div>
                      <div>
                        <label htmlFor="tab-carga-diaria-longitud"
                          style={{
                            fontSize: "var(--tipo-caption)",
                            fontWeight: 800,
                            letterSpacing: "0.1em",
                            textTransform: "uppercase" as const,
                            color: "var(--text-muted)",
                            display: "block",
                            marginBottom: 8,
                          }}
                        >
                          Longitud
                        </label>
                        <input id="tab-carga-diaria-longitud"
                          type="number"
                          step={0.000001}
                          value={qrLng}
                          onChange={(e) => setQrLng(Number(e.target.value))}
                          style={{
                            width: "100%",
                            padding: "8px 8px",
                            background: "var(--bg-base)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 7,
                            color: "var(--text-primary)",
                            fontSize: "var(--tipo-caption)",
                            outline: "none",
                          }}
                        />
                      </div>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <button
                        onClick={generarQR}
                        disabled={qrLoading}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          padding: "8px 16px",
                          background: "var(--primary)",
                          color: "var(--text-inverse)",
                          border: "none",
                          borderRadius: "999px",
                          fontSize: "var(--tipo-caption)",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {qrLoading ? (
                          <Loader2
                            size={13}
                            style={{ animation: "spin 1s linear infinite" }}
                          />
                        ) : (
                          <Zap size={13} />
                        )}
                        {qrToken ? "Regenerar QR" : "Generar QR"}
                      </button>
                      {qrToken && (
                        <>
                          <button
                            onClick={copiarQR}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              padding: "8px 16px",
                              background: qrCopiado
                                ? "color-mix(in srgb, var(--status-success) 10%, transparent)"
                                : "var(--bg-elevated)",
                              border: `1px solid ${qrCopiado ? "color-mix(in srgb, var(--status-success) 30%, transparent)" : "var(--border-default)"}`,
                              borderRadius: "999px",
                              fontSize: "var(--tipo-caption)",
                              fontWeight: 700,
                              color: qrCopiado
                                ? "var(--status-success)"
                                : "var(--text-secondary)",
                              cursor: "pointer",
                            }}
                          >
                            <Copy size={12} />
                            {qrCopiado ? "¡Copiado!" : "Copiar URL"}
                          </button>
                          <a
                            href={buildQRImg(qrToken)}
                            download={`QR_${proyectoId}.png`}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              padding: "8px 16px",
                              background: "var(--bg-elevated)",
                              border: "1px solid var(--border-default)",
                              borderRadius: "999px",
                              fontSize: "var(--tipo-caption)",
                              fontWeight: 700,
                              color: "var(--text-secondary)",
                              textDecoration: "none",
                            }}
                          >
                            <Download size={12} />
                            Descargar PNG
                          </a>
                        </>
                      )}
                    </div>
                    <p
                      style={{
                        fontSize: "var(--tipo-caption)",
                        color: "var(--text-muted)",
                        marginTop: 16,
                      }}
                    >
                      <MapPin
                        size={11}
                        style={{ display: "inline", marginRight: 4.0 }}
                      />
                      Trabajadores escanean el QR desde su celular → GPS
                      validado → timestamp inmutable (Res. N°38)
                    </p>
                  </div>
                  {/* QR Image */}
                  {qrToken && (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <div
                        style={{
                          padding: 16,
                          background: "var(--bg-surface)",
                          borderRadius: 12,
                          border: "1px solid var(--border-default)",
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={buildQRImg(qrToken)}
                          alt="QR asistencia"
                          width={200}
                          height={200}
                          style={{ display: "block", borderRadius: 6 }}
                        />
                      </div>
                      <span
                        style={{
                          fontSize: "var(--tipo-caption)",
                          color: "var(--text-muted)",
                          textAlign: "center",
                        }}
                      >
                        Geocerca {qrRadio}m · Escanear con cámara
                      </span>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ── Header ────────────────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="min-w-0">
            <p
              className="text-caption font-bold uppercase tracking-[0.18em] mb-2"
              style={{ color: "var(--text-muted)" }}
            >
              Capital Humano — Asistencia Diaria
            </p>
            <h2
              className="text-titulo font-bold break-words"
              style={{
                color: "var(--text-primary)",
                fontFamily: "var(--font-sora)",
              }}
            >
              {proyecto?.nombre ?? "Proyecto activo"}
            </h2>
          </div>

          <label className="flex flex-col gap-2">
            <span
              className="text-caption font-bold uppercase tracking-wider flex items-center gap-2"
              style={{ color: "var(--text-muted)" }}
            >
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
            className="flex items-center gap-2 rounded-xl px-4 py-4 mb-6 text-caption"
            style={{
              background: "color-mix(in srgb, var(--status-error) 10%, transparent)",
              border: "1px solid color-mix(in srgb, var(--status-error) 25%, transparent)",
              color: "var(--status-error)",
            }}
          >
            <AlertTriangle size={14} /> {error}
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2
              size={24}
              className="animate-spin"
              style={{ color: "var(--primary)" }}
            />
          </div>
        ) : trabajadores.length === 0 ? (
          <div
            className="card-enterprise p-10 text-center"
            style={{ backdropFilter: "blur(12px)" }}
          >
            <UsersIcon
              size={28}
              className="mx-auto mb-4"
              style={{ color: "var(--text-muted)" }}
            />
            <p
              className="text-caption"
              style={{ color: "var(--text-secondary)" }}
            >
              Este proyecto no tiene trabajadores asignados todavía.
            </p>
          </div>
        ) : (
          <>
            {/* ── Resumen del día ─────────────────────────────────────────── */}
            <div className="grid grid-cols-2 @xl:grid-cols-5 gap-4 mb-6">
              {[
                {
                  label: "Presentes",
                  value: resumen.presentes,
                  color: "var(--status-success)",
                },
                {
                  label: "Ausentes",
                  value: resumen.ausentes,
                  color: "var(--status-error)",
                },
                {
                  label: "Licencias",
                  value: resumen.licencias,
                  color: "var(--status-info)",
                },
                {
                  label: "Vacaciones",
                  value: resumen.vacaciones,
                  color: "var(--status-warning)",
                },
                {
                  label: "Horas Extras",
                  value: resumen.horasExtrasTotal.toFixed(1),
                  color: "var(--accent)",
                },
              ].map((kpi, i) => (
                <motion.div
                  key={kpi.label}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: i * 0.03 }}
                  className="kpi-card p-4"
                  style={{ backdropFilter: "blur(12px)" }}
                >
                  <p
                    className="text-caption font-bold uppercase tracking-[0.1em] mb-2"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {kpi.label}
                  </p>
                  <p
                    className="font-mono text-titulo font-semibold tabular-nums"
                    style={{ color: kpi.color }}
                  >
                    {kpi.value}
                  </p>
                </motion.div>
              ))}
            </div>

            {/* ── Listado de trabajadores ──────────────────────────────────── */}
            <div
              className="card-enterprise overflow-hidden mb-6"
              style={{ backdropFilter: "blur(12px)" }}
            >
              <div
                className="flex flex-wrap items-center justify-between gap-2 px-6 py-4"
                style={{ borderBottom: "1px solid var(--border-subtle)" }}
              >
                <h2
                  className="text-caption font-bold uppercase tracking-wider"
                  style={{ color: "var(--text-primary)" }}
                >
                  Cuadrilla — {trabajadores.length} trabajador
                  {trabajadores.length !== 1 ? "es" : ""}
                </h2>
                {guardadoOk && (
                  <span
                    className="inline-flex items-center gap-2 text-caption font-medium"
                    style={{ color: "var(--status-success)" }}
                  >
                    <CheckCircle2 size={12} /> Asistencia guardada
                  </span>
                )}
              </div>

              <div className="overflow-x-auto custom-scrollbar">
                <table className="table-enterprise w-full min-w-[860px]">
                  <thead>
                    <tr>
                      <th>Trabajador</th>
                      <th>Cargo</th>
                      <th>Estado</th>
                      <th>Centro de Costo (Partida)</th>
                      <th className="text-right">Hrs. Ordinarias</th>
                      <th className="text-right">Hrs. Extras</th>
                      <th className="text-right">Atraso (min)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trabajadores.map((t) => {
                      const fila = filas[t.id] ?? filaInicial(t, fecha);
                      const esPresente = fila.estado === "presente";
                      return (
                        <tr key={t.id}>
                          <td style={{ color: "var(--text-primary)" }}>
                            {fila.nombre}
                          </td>
                          <td style={{ color: "var(--text-secondary)" }}>
                            {fila.cargo}
                          </td>
                          <td>
                            <select aria-label="Estado de asistencia"
                              className="input-enterprise"
                              style={{
                                width: 140,
                                color: colorEstado(fila.estado),
                                fontWeight: 600,
                              }}
                              value={fila.estado}
                              onChange={(e) =>
                                actualizarFila(t.id, {
                                  estado: e.target.value as EstadoAsistencia,
                                })
                              }
                            >
                              {ESTADO_OPCIONES.map((o) => (
                                <option key={o.value} value={o.value}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <select aria-label="Partida"
                              className="input-enterprise text-caption"
                              style={{
                                width: 180,
                                color: esPresente
                                  ? "var(--text-primary)"
                                  : "var(--text-muted)",
                                opacity: esPresente ? 1 : 0.3,
                              }}
                              value={fila.partidaId || ""}
                              onChange={(e) =>
                                actualizarFila(t.id, {
                                  partidaId: e.target.value,
                                })
                              }
                              disabled={!esPresente}
                            >
                              <option value="">Seleccione Partida...</option>
                              {partidas.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.codigo} - {p.descripcion}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="text-right">
                            <input aria-label="Horas ordinarias"
                              type="number"
                              min={0}
                              max={24}
                              step={0.1}
                              disabled={!esPresente}
                              value={fila.horasOrdinarias}
                              onChange={(e) =>
                                actualizarFila(t.id, {
                                  horasOrdinarias: Number(e.target.value) || 0,
                                })
                              }
                              className="bg-transparent text-right w-16 font-mono outline-none foco-visible disabled:opacity-30"
                              style={{ color: "var(--text-secondary)" }}
                            />
                          </td>
                          <td className="text-right">
                            <input aria-label="Horas extra"
                              type="number"
                              min={0}
                              max={12}
                              step={0.1}
                              disabled={!esPresente}
                              value={fila.horasExtras}
                              onChange={(e) =>
                                actualizarFila(t.id, {
                                  horasExtras: Number(e.target.value) || 0,
                                })
                              }
                              className="bg-transparent text-right w-16 font-mono outline-none foco-visible disabled:opacity-30"
                              style={{
                                color:
                                  fila.horasExtras > 0
                                    ? "var(--accent)"
                                    : "var(--text-secondary)",
                              }}
                            />
                          </td>
                          <td className="text-right">
                            <input aria-label="Minutos de atraso"
                              type="number"
                              min={0}
                              step={1}
                              disabled={!esPresente}
                              value={fila.atrasoMinutos}
                              onChange={(e) =>
                                actualizarFila(t.id, {
                                  atrasoMinutos: Number(e.target.value) || 0,
                                })
                              }
                              className="bg-transparent text-right w-16 font-mono outline-none foco-visible disabled:opacity-30"
                              style={{
                                color:
                                  fila.atrasoMinutos > 0
                                    ? "var(--status-warning)"
                                    : "var(--text-secondary)",
                              }}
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
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p
                className="text-caption flex items-center gap-2"
                style={{ color: "var(--text-muted)" }}
              >
                <Clock size={12} className="shrink-0" /> Jornada ordinaria
                pre-cargada según Ley 21.561 (
                {resolverJornadaSemanalMaxima(fecha)} h/semana al {fecha}) —
                ajustable por trabajador.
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

// Animación spin para el loader del QR
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const _globalStyle = `@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`;
