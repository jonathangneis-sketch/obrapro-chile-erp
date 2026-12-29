"use client";

/**
 * RRHH — CONCILIACIÓN MARCAJE LEGAL ↔ ASISTENCIA QUE PAGA (gap G-02)
 *
 * ObraPro guarda DOS versiones del mismo día de trabajo:
 *
 *   · `resumen_jornada`  — derivado de los marcajes QR. Timestamp de servidor,
 *     cadena de hashes SHA-256, geocerca y bitácora inmutable (Res. Ex. N°38 de
 *     la Dirección del Trabajo). Es la versión ACREDITABLE ante un fiscalizador.
 *   · `asistencia_diaria` — lo que digita el capataz. Es la versión que alimenta
 *     la liquidación de sueldo y la imputación de costo a la partida.
 *
 * Hasta ahora la primera no tenía ningún consumidor: las horas con respaldo
 * legal se calculaban y se archivaban, y se pagaban las tecleadas. Esta vista es
 * el puente — pone ambas cifras lado a lado y nombra cada diferencia.
 *
 * DELIBERADAMENTE SOLO INFORMA. No escribe, no corrige y no bloquea la
 * liquidación: bloquear es una decisión de negocio pendiente del dueño, porque
 * una sola anomalía de geocerca podría detener una nómina completa. La decisión
 * la toma quien mira el panel, con el dato a la vista.
 *
 * Toda la aritmética vive en `@/lib/domain/hr/conciliacionJornada` (función pura
 * y testeada); acá no se calcula nada, solo se muestra.
 */

import { fechaISOChile } from "@/lib/utils/fechaChile";
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  FolderOpen,
  Info,
  Loader2,
  QrCode,
  ScanLine,
  ShieldCheck,
  ShieldOff,
  Users as UsersIcon,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import {
  rrhhApplicationService,
  type ConciliacionDelDia,
  type JornadaConciliadaTrabajador,
} from "@/lib/services/rrhhApplicationService";
import type { ProjectRecord } from "@/lib/repositories/ProjectRepository";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import type {
  Discrepancia,
  SeveridadDiscrepancia,
} from "@/lib/domain/hr/conciliacionJornada";

// ─── Constantes de presentación ──────────────────────────────────────────────

/**
 * Diccionario de severidades con valores LITERALES.
 *
 * Nunca interpolar clases de Tailwind (`bg-${severidad}-500`): el JIT no puede
 * leerlas estáticamente y las elimina del CSS final — el color simplemente no
 * existiría. Acá se usan variables CSS del sistema, así el panel también respeta
 * el tema activo.
 */
const SEVERIDAD: Record<
  SeveridadDiscrepancia,
  { label: string; color: string }
> = {
  info: { label: "Info", color: "var(--status-info)" },
  revisar: { label: "Revisar", color: "var(--status-warning)" },
  bloqueante: { label: "Bloqueante", color: "var(--status-error)" },
};

const ESTADO_LABEL: Record<string, string> = {
  presente: "Presente",
  ausente: "Ausente",
  licencia: "Licencia",
  vacaciones: "Vacaciones",
};

const ESTADO_JORNADA_LABEL: Record<string, string> = {
  completa: "Jornada completa",
  parcial: "Jornada parcial",
  ausente: "Sin marcaje de entrada",
  justificada: "Justificada",
};

function hoyISO(): string {
  return fechaISOChile();
}

function horas(valor: number): string {
  return `${valor.toFixed(2)} h`;
}

/** Un valor de discrepancia puede ser número (horas/minutos) o estado textual. */
function formatearValor(valor: number | string | null): string {
  if (valor === null) return "—";
  if (typeof valor === "number") return String(valor);
  return ESTADO_LABEL[valor] ?? valor;
}

// ─── Piezas de UI ────────────────────────────────────────────────────────────

function KpiCard({
  label,
  valor,
  color,
  detalle,
  index,
}: {
  label: string;
  valor: number;
  color: string;
  detalle: string;
  index: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: index * 0.03 }}
      className="rounded-xl p-3.5"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-subtle)",
      }}
    >
      <p
        className="text-[9.5px] font-bold uppercase tracking-[0.1em] mb-1.5"
        style={{ color: "var(--text-muted)" }}
      >
        {label}
      </p>
      <p
        className="font-mono text-lg font-semibold tabular-nums leading-none mb-1.5"
        style={{ color }}
      >
        {valor}
      </p>
      <p className="text-[9.5px]" style={{ color: "var(--text-muted)" }}>
        {detalle}
      </p>
    </motion.div>
  );
}

function SeveridadBadge({ severidad }: { severidad: SeveridadDiscrepancia }) {
  const cfg = SEVERIDAD[severidad];
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider shrink-0"
      style={{
        background: `color-mix(in srgb, ${cfg.color} 14%, transparent)`,
        border: `1px solid color-mix(in srgb, ${cfg.color} 30%, transparent)`,
        color: cfg.color,
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full"
        style={{ background: cfg.color }}
      />
      {cfg.label}
    </span>
  );
}

function ListaDiscrepancias({ items }: { items: Discrepancia[] }) {
  if (items.length === 0) {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-[10px]"
        style={{ color: "var(--status-success)" }}
      >
        <CheckCircle2 size={11} /> Sin diferencias
      </span>
    );
  }
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((d, i) => (
        <li key={`${d.tipo}-${i}`} className="flex items-start gap-2">
          <SeveridadBadge severidad={d.severidad} />
          <span
            className="text-[10px] leading-snug"
            style={{ color: "var(--text-secondary)" }}
          >
            {d.mensaje}
            {(d.valorMarcaje !== null || d.valorManual !== null) && (
              <span
                className="font-mono ml-1"
                style={{ color: "var(--text-muted)" }}
              >
                [marcaje {formatearValor(d.valorMarcaje)} · manual{" "}
                {formatearValor(d.valorManual)}]
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

function FilaJornada({ fila }: { fila: JornadaConciliadaTrabajador }) {
  const { marcaje, manual, conciliacion } = fila;

  return (
    <tr
      style={{
        borderTop: "1px solid var(--border-subtle)",
        background: conciliacion.requiereRevision
          ? "color-mix(in srgb, var(--status-warning) 5%, transparent)"
          : "transparent",
      }}
    >
      {/* Trabajador */}
      <td className="px-3 py-3 align-top">
        <div
          className="text-[11.5px] font-semibold leading-tight"
          style={{ color: "var(--text-primary)" }}
        >
          {fila.trabajadorNombre}
        </div>
        <div
          className="font-mono text-[9.5px] mt-0.5"
          style={{ color: "var(--text-muted)" }}
        >
          {fila.trabajadorId}
        </div>
        <div className="mt-1.5">
          {conciliacion.respaldadaPorMarcaje ? (
            <span
              className="inline-flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wider"
              style={{ color: "var(--status-success)" }}
            >
              <ShieldCheck size={10} /> Con respaldo
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wider"
              style={{ color: "var(--status-error)" }}
            >
              <ShieldOff size={10} /> Sin respaldo
            </span>
          )}
        </div>
      </td>

      {/* Marcaje QR — la versión acreditable */}
      <td className="px-3 py-3 align-top">
        {marcaje ? (
          <div className="flex flex-col gap-0.5">
            <span
              className="font-mono text-[11.5px] tabular-nums"
              style={{ color: "var(--text-primary)" }}
            >
              {horas(marcaje.horasOrdinarias)}
            </span>
            <span
              className="font-mono text-[9.5px] tabular-nums"
              style={{ color: "var(--text-muted)" }}
            >
              + {horas(marcaje.horasExtra)} extra · {marcaje.minutosAtraso} min
              atraso
            </span>
            <span className="text-[9.5px]" style={{ color: "var(--text-muted)" }}>
              {ESTADO_JORNADA_LABEL[marcaje.estadoJornada] ??
                marcaje.estadoJornada}
            </span>
          </div>
        ) : (
          <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
            Sin marcajes ese día
          </span>
        )}
      </td>

      {/* Registro manual — la versión que paga */}
      <td className="px-3 py-3 align-top">
        {manual ? (
          <div className="flex flex-col gap-0.5">
            <span
              className="font-mono text-[11.5px] tabular-nums"
              style={{ color: "var(--text-primary)" }}
            >
              {horas(manual.horasOrdinarias ?? 0)}
            </span>
            <span
              className="font-mono text-[9.5px] tabular-nums"
              style={{ color: "var(--text-muted)" }}
            >
              + {horas(manual.horasExtras ?? 0)} extra ·{" "}
              {manual.atrasoMinutos ?? 0} min atraso
            </span>
            <span className="text-[9.5px]" style={{ color: "var(--text-muted)" }}>
              {ESTADO_LABEL[manual.estado] ?? manual.estado}
              {manual.partidaId ? ` · partida ${manual.partidaId}` : " · sin partida"}
            </span>
          </div>
        ) : (
          <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
            Nadie registró el día
          </span>
        )}
      </td>

      {/* Resultado conciliado */}
      <td className="px-3 py-3 align-top">
        <span
          className="font-mono text-[11.5px] font-semibold tabular-nums"
          style={{ color: "var(--primary)" }}
        >
          {horas(conciliacion.horasOrdinarias)}
        </span>
        <div
          className="font-mono text-[9.5px] tabular-nums mt-0.5"
          style={{ color: "var(--text-muted)" }}
        >
          + {horas(conciliacion.horasExtras)} extra
        </div>
        <div className="text-[9.5px] mt-0.5" style={{ color: "var(--text-muted)" }}>
          {conciliacion.respaldadaPorMarcaje
            ? "Origen: marcaje"
            : "Origen: registro manual"}
        </div>
      </td>

      {/* Discrepancias */}
      <td className="px-3 py-3 align-top" style={{ minWidth: 320 }}>
        <ListaDiscrepancias items={conciliacion.discrepancias} />
      </td>
    </tr>
  );
}

// ─── Página ──────────────────────────────────────────────────────────────────

export default function TabConciliacion() {
  const { sesion } = useAuth();
  const { proyectoId: proyectoActivoId } = useProyectoActivo();

  const orgId = sesion?.organizationId ?? "";

  const [proyectos, setProyectos] = useState<ProjectRecord[]>([]);
  const [proyectoSeleccionado, setProyectoId] = useState<string>("");
  const [fecha, setFecha] = useState<string>(hoyISO());
  const [data, setData] = useState<ConciliacionDelDia | null>(null);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // El proyecto activo del sistema es solo el valor inicial: acá se concilia
  // día por día y a veces la obra que interesa no es la que está abierta.
  const proyectoId =
    proyectoSeleccionado || proyectoActivoId || proyectos[0]?.id || "";
  const claveCarga =
    orgId && proyectoId && fecha ? `${orgId}:${proyectoId}:${fecha}` : null;
  const cargando = claveCarga !== null && cargadoPara !== claveCarga;

  // Lista de proyectos para el selector.
  useEffect(() => {
    if (!orgId) return;
    let vigente = true;
    const repo = projectApplicationService;
    repo
      .listByOrganization(orgId)
      .then((lista) => {
        if (!vigente) return;
        const ordenados = [...lista].sort((a, b) =>
          a.nombre.localeCompare(b.nombre, "es"),
        );
        setProyectos(ordenados);
      })
      .catch(() => {
        if (vigente) setError("No se pudo cargar la lista de proyectos.");
      });
    return () => {
      vigente = false;
    };
  }, [orgId]);

  useEffect(() => {
    if (!claveCarga || !orgId || !proyectoId || !fecha) return;
    let vigente = true;

    rrhhApplicationService
      .conciliarJornadaDelDia(orgId, proyectoId, fecha)
      .then((resultado) => {
        if (vigente) {
          setError(null);
          setData(resultado);
        }
      })
      .catch(() => {
        if (!vigente) return;
        setData(null);
        setError(
          "No se pudo conciliar la jornada. Revisa la conexión e inténtalo de nuevo.",
        );
      })
      .finally(() => {
        if (vigente) setCargadoPara(claveCarga);
      });

    return () => {
      vigente = false;
    };
  }, [claveCarga, orgId, proyectoId, fecha]);

  const kpis = useMemo(() => {
    const r = data?.resumen;
    return [
      {
        label: "Jornadas del día",
        valor: r?.total ?? 0,
        color: "var(--text-primary)",
        detalle: "Trabajadores con marcaje y/o registro",
      },
      {
        label: "Con respaldo",
        valor: r?.conRespaldo ?? 0,
        color: "var(--status-success)",
        detalle: "Horas con marcaje QR",
      },
      {
        label: "Sin respaldo",
        valor: r?.sinRespaldo ?? 0,
        color: "var(--status-error)",
        detalle: "Se pagarían horas sin marcaje QR",
      },
      {
        label: "Requieren revisión",
        valor: r?.requierenRevision ?? 0,
        color: "var(--status-warning)",
        detalle: "Alguien debe decidir a mano",
      },
      {
        label: "Bloqueantes",
        valor: r?.bloqueantes ?? 0,
        color: "var(--status-error)",
        detalle: "Anomalía impugnable (p. ej. geocerca)",
      },
    ];
  }, [data]);

  // ── Sin organización resuelta ──────────────────────────────────────────────
  if (!orgId) {
    return (
      <div className="flex items-center justify-center py-24 px-4">
        <div
          className="rounded-2xl p-10 max-w-md text-center"
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
          }}
        >
          <UsersIcon
            size={28}
            className="mx-auto mb-4"
            style={{ color: "var(--text-muted)" }}
          />
          <p className="text-[12px]" style={{ color: "var(--text-secondary)" }}>
            Sesión sin organización resuelta. Vuelve a iniciar sesión para
            consultar la conciliación de jornada.
          </p>
        </div>
      </div>
    );
  }

  const sinDatos = !cargando && data !== null && data.jornadas.length === 0;
  const todoCuadra =
    !cargando &&
    data !== null &&
    data.jornadas.length > 0 &&
    data.resumen.requierenRevision === 0;
  const marcajeApagado =
    !cargando && data !== null && !data.huboMarcajes && data.jornadas.length > 0;

  return (
    <div style={{ background: "transparent" }}>
      <div className="max-w-[1400px] mx-auto px-0 @md:px-6 py-8">
        {/* ── Cabecera ─────────────────────────────────────────────────────── */}
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div className="min-w-0">
            <p
              className="text-[10px] font-bold uppercase tracking-[0.18em] mb-1.5"
              style={{ color: "var(--text-muted)" }}
            >
              Capital Humano — Control de Asistencia
            </p>
            <h2
              className="text-xl font-bold flex items-center gap-2"
              style={{
                color: "var(--text-primary)",
                fontFamily: "var(--font-sora)",
              }}
            >
              <ScanLine size={18} style={{ color: "var(--primary)" }} />
              Conciliación de Jornada
            </h2>
          </div>

          <div className="flex flex-wrap items-end gap-3 min-w-0">
            <label className="flex flex-col gap-1.5 min-w-0 max-w-full">
              <span
                className="text-[9.5px] font-bold uppercase tracking-wider flex items-center gap-1.5"
                style={{ color: "var(--text-muted)" }}
              >
                <FolderOpen size={11} /> Proyecto
              </span>
              <select
                className="input-enterprise max-w-full"
                style={{ minWidth: "min(220px, 100%)" }}
                value={proyectoId}
                onChange={(e) => setProyectoId(e.target.value)}
              >
                {proyectos.length === 0 && (
                  <option value="">Sin proyectos disponibles</option>
                )}
                {proyectos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span
                className="text-[9.5px] font-bold uppercase tracking-wider flex items-center gap-1.5"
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
        </div>

        {/* ── Regla de precedencia: qué valor manda y por qué ──────────────── */}
        <div
          className="flex items-start gap-3 rounded-xl px-4 py-3 mb-6"
          style={{
            background: "color-mix(in srgb, var(--primary) 7%, transparent)",
            border: "1px solid color-mix(in srgb, var(--primary) 25%, transparent)",
          }}
        >
          <Info size={14} className="mt-0.5 shrink-0" style={{ color: "var(--primary)" }} />
          <div className="text-[10.5px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            <strong style={{ color: "var(--text-primary)" }}>
              Prevalecen las horas del marcaje QR.
            </strong>{" "}
            Es el respaldo más firme que tienes: hora del servidor, cadena de
            hashes SHA-256 y geocerca. Es un registro interno: ObraPro aún no es
            un sistema de asistencia autorizado por la Dirección del Trabajo. El
            registro del capataz manda solo en la{" "}
            <strong style={{ color: "var(--text-primary)" }}>partida</strong> —
            el QR no sabe en qué parte del presupuesto trabajó la persona.{" "}
            <span style={{ color: "var(--text-muted)" }}>
              Esta vista no modifica ni bloquea nada: informa para que alguien
              decida.
            </span>
          </div>
        </div>

        {error && (
          <div
            className="flex items-center gap-2.5 rounded-xl px-4 py-3 mb-6 text-[11px]"
            style={{
              background: "color-mix(in srgb, var(--status-error) 10%, transparent)",
              border: "1px solid color-mix(in srgb, var(--status-error) 25%, transparent)",
              color: "var(--status-error)",
            }}
          >
            <AlertTriangle size={14} /> {error}
          </div>
        )}

        {/* ── KPIs ─────────────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 @xl:grid-cols-3 @5xl:grid-cols-5 gap-3 mb-6">
          {kpis.map((k, i) => (
            <KpiCard
              key={k.label}
              label={k.label}
              valor={k.valor}
              color={k.color}
              detalle={k.detalle}
              index={i}
            />
          ))}
        </div>

        {/* ── Avisos de contexto ───────────────────────────────────────────── */}
        {marcajeApagado && (
          <div
            className="flex items-start gap-2.5 rounded-xl px-4 py-3 mb-5 text-[10.5px] leading-relaxed"
            style={{
              background: "color-mix(in srgb, var(--status-warning) 10%, transparent)",
              border: "1px solid color-mix(in srgb, var(--status-warning) 28%, transparent)",
              color: "var(--text-secondary)",
            }}
          >
            <QrCode size={14} className="mt-0.5 shrink-0" style={{ color: "var(--status-warning)" }} />
            <span>
              <strong style={{ color: "var(--text-primary)" }}>
                Ese día no se registró ningún marcaje en esta obra.
              </strong>{" "}
              Todo lo que aparece abajo se pagaría sin respaldo de marcaje QR. No
              es lo mismo que “todo cuadra”: es que no hay contra qué contrastar
              — revisa si el QR estuvo publicado y operativo.
            </span>
          </div>
        )}

        {todoCuadra && !marcajeApagado && (
          <div
            className="flex items-start gap-2.5 rounded-xl px-4 py-3 mb-5 text-[10.5px] leading-relaxed"
            style={{
              background: "color-mix(in srgb, var(--status-success) 10%, transparent)",
              border: "1px solid color-mix(in srgb, var(--status-success) 28%, transparent)",
              color: "var(--text-secondary)",
            }}
          >
            <CheckCircle2 size={14} className="mt-0.5 shrink-0" style={{ color: "var(--status-success)" }} />
            <span>
              <strong style={{ color: "var(--text-primary)" }}>Todo cuadra.</strong>{" "}
              Las {data?.jornadas.length ?? 0} jornadas del día tienen marcaje y
              registro manual coherentes dentro de la tolerancia. No hay nada que
              decidir.
            </span>
          </div>
        )}

        {/* ── Tabla ────────────────────────────────────────────────────────── */}
        <div
          className="rounded-2xl overflow-hidden"
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
          }}
        >
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <h2
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--text-primary)" }}
            >
              Detalle por trabajador
            </h2>
            <span className="text-[9.5px]" style={{ color: "var(--text-muted)" }}>
              Orden: primero lo que requiere revisión
            </span>
          </div>

          {cargando ? (
            <div className="flex items-center justify-center py-20">
              <Loader2
                size={22}
                className="animate-spin"
                style={{ color: "var(--primary)" }}
              />
            </div>
          ) : sinDatos ? (
            <div className="px-6 py-16 text-center">
              {data?.huboMarcajes ? (
                <>
                  <ShieldCheck
                    size={26}
                    className="mx-auto mb-3"
                    style={{ color: "var(--text-muted)" }}
                  />
                  <p className="text-[12px]" style={{ color: "var(--text-secondary)" }}>
                    Hubo marcajes ese día, pero ninguno corresponde a un
                    trabajador con jornada conciliable.
                  </p>
                </>
              ) : (
                <>
                  <QrCode
                    size={26}
                    className="mx-auto mb-3"
                    style={{ color: "var(--text-muted)" }}
                  />
                  <p
                    className="text-[12px] mb-1.5"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Sin datos del día: no hay ningún marcaje QR{" "}
                    <em>ni</em> ningún registro manual para esta obra.
                  </p>
                  <p className="text-[10.5px]" style={{ color: "var(--text-muted)" }}>
                    Esto no significa que la jornada cuadre — significa que nadie
                    la registró.{" "}
                    <Link
                      href="/dashboard/rrhh/asistencia"
                      style={{ color: "var(--primary)" }}
                    >
                      Ir a Asistencia Diaria
                    </Link>
                  </p>
                </>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full min-w-[960px] text-left border-collapse">
                <thead>
                  <tr>
                    {[
                      { label: "Trabajador", extra: "" },
                      { label: "Marcaje QR", extra: "Respaldo legal — prevalece" },
                      { label: "Registro manual", extra: "Digitado por el capataz" },
                      { label: "Conciliado", extra: "Lo que corresponde pagar" },
                      { label: "Discrepancias", extra: "" },
                    ].map((col) => (
                      <th
                        key={col.label}
                        className="px-3 py-2.5 align-bottom"
                        style={{
                          background: "var(--bg-elevated)",
                          borderBottom: "1px solid var(--border-default)",
                        }}
                      >
                        <div
                          className="text-[9.5px] font-bold uppercase tracking-wider"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {col.label}
                        </div>
                        {col.extra && (
                          <div
                            className="text-[9.5px] font-normal normal-case mt-0.5"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {col.extra}
                          </div>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(data?.jornadas ?? []).map((fila) => (
                    <FilaJornada key={fila.trabajadorId} fila={fila} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <p
          className="text-[9.5px] mt-4 leading-relaxed"
          style={{ color: "var(--text-muted)" }}
        >
          Tolerancias del motor de conciliación: 0,05 h (3 min) en horas y 5 min
          en atrasos — bajo ese umbral la diferencia se considera redondeo y no se
          reporta. Ninguna cifra de esta vista se escribe en Firestore.
        </p>
      </div>
    </div>
  );
}
