"use client";

/**
 * ObraPro Chile — Solicitudes de Materiales (requisición de obra)
 *
 * Esta pantalla es la puerta de entrada de la cadena Solicitud → Cotización →
 * OC → Recepción → Costo (ver la nota de dominio en `types/abastecimiento.ts`).
 * Toda la lógica de negocio vive en `solicitudesApplicationService` a través de
 * `useSolicitudes`: aquí NO se escribe `estado` a mano ni se revalidan reglas
 * del service. Si esta página duplicara la máquina de estados, reintroduciría
 * el defecto de "dos caminos para el mismo cambio de estado" que documenta el
 * propio service.
 */

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  ClipboardList,
  Plus,
  Trash2,
  Loader2,
  AlertCircle,
  PackageSearch,
  Send,
  CheckCircle2,
  XCircle,
  CalendarClock,
  User,
  Boxes,
  FileText,
  ExternalLink,
  Info,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { TelemetryCard } from "@/components/kernel/BaseElements";
import { BackLink } from "@/components/kernel/BackLink";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BButton } from "@/components/b2b/B2BButton";
import { useProject } from "@/contexts/ProjectContext";
import { usePartidasProyecto } from "@/hooks/usePartidasProyecto";
import { SelectorPartida } from "@/components/abastecimiento/SelectorPartida";
import { aFechaLocal, formatFechaCL } from "@/lib/utils/fechaChile";
import { useSolicitudes } from "@/hooks/useSolicitudes";
import { useBodega } from "@/hooks/useBodega";
import { usePermissions } from "@/hooks/usePermissions";
import {
  ESTADO_SOLICITUD_LABELS,
  ESTADO_SOLICITUD_COLOR,
  PRIORIDAD_LABELS,
  TRANSICIONES_SOLICITUD,
  type SolicitudMaterial,
  type ItemSolicitud,
  type EstadoSolicitud,
  type PrioridadSolicitud,
} from "@/types/abastecimiento";

// ── Estilos compartidos (mismo lenguaje visual que proveedores/bodega) ───────

const inputSt: React.CSSProperties = {
  width: "100%",
  padding: "8px 8px",
  background: "var(--bg-elevated)",
  border: "1px solid var(--border-default)",
  borderRadius: 7,
  color: "var(--text-primary)",
  fontSize: 13,
  outline: "none",
  boxSizing: "border-box",
};
const labelSt: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  color: "var(--text-secondary)",
};
const btnPrimSt: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  padding: "8px 16px",
  borderRadius: 8,
  border: "none",
  background: "var(--primary)",
  color: "var(--text-inverse)",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
};
const btnSecSt: React.CSSProperties = {
  padding: "8px 16px",
  borderRadius: 8,
  fontSize: 13,
  cursor: "pointer",
  background: "var(--bg-elevated)",
  border: "1px solid var(--border-default)",
  color: "var(--text-secondary)",
};

const PRIORIDAD_COLOR: Record<PrioridadSolicitud, string> = {
  normal: "var(--text-muted)",
  urgente: "var(--status-warning)",
  critica: "var(--status-error)",
};

const ESTADOS = Object.keys(ESTADO_SOLICITUD_LABELS) as EstadoSolicitud[];
const PRIORIDADES = Object.keys(PRIORIDAD_LABELS) as PrioridadSolicitud[];

/**
 * Transiciones que ESTA pantalla ofrece como botón.
 *
 * `TRANSICIONES_SOLICITUD` también permite EN_COTIZACION y ADJUDICADA, pero
 * esos pasos no son un simple cambio de estado: exigen crear la cotización o
 * la OC asociada (el service lo hace en `abrirCotizacion` / `adjudicar`).
 * Ofrecerlos como botón suelto aquí dejaría solicitudes marcadas "En
 * Cotización" sin cotización detrás. Se gestionan desde el módulo Cotizaciones.
 */
const ACCIONES_UI: Partial<
  Record<EstadoSolicitud, { label: string; icon: React.ElementType; color: string }>
> = {
  PENDIENTE_APROBACION: {
    label: "Enviar a aprobación",
    icon: Send,
    color: "var(--primary)",
  },
  APROBADA: { label: "Aprobar", icon: CheckCircle2, color: "var(--status-success)" },
  RECHAZADA: { label: "Rechazar", icon: XCircle, color: "var(--status-error)" },
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtFecha(d: Date | null): string {
  return formatFechaCL(d);
}

interface CoincidenciaBodega {
  nombre: string;
  unidad: string;
  stockActual: number;
}

/**
 * Busca en la bodega del proyecto un material que coincida con lo que el
 * usuario está escribiendo. El objetivo declarado del módulo es evitar comprar
 * material que YA está en bodega (consecuencia #3 de la nota de dominio), y
 * eso solo funciona si el aviso aparece mientras se pide, no después.
 *
 * El match es por inclusión en ambos sentidos (el usuario escribe "cemento" y
 * la bodega tiene "Cemento Polpaico 25kg", o al revés). Se exigen 3 caracteres
 * porque con 1-2 letras la inclusión hace match con casi todo el inventario y
 * el aviso pasa a ser ruido que se aprende a ignorar.
 */
function buscarEnBodega(
  descripcion: string,
  itemsBodega: CoincidenciaBodega[],
): CoincidenciaBodega | null {
  const q = descripcion.trim().toLowerCase();
  if (q.length < 3) return null;
  return (
    itemsBodega.find((it) => {
      const n = (it.nombre ?? "").toLowerCase();
      return n.length > 0 && (n.includes(q) || q.includes(n));
    }) ?? null
  );
}

// ── Badges ───────────────────────────────────────────────────────────────────

/**
 * El color viene de `ESTADO_SOLICITUD_COLOR`, que guarda valores CSS reales
 * (var(--status-error), var(--primary)…), NO nombres de la escala de Tailwind. Se aplica
 * como estilo inline por la misma razón documentada en OCStatusBadge:
 * interpolarlo en un className genera clases que el JIT de Tailwind nunca
 * compila, y el badge termina sin color.
 */
function EstadoBadge({ estado }: { estado: EstadoSolicitud }) {
  const color = ESTADO_SOLICITUD_COLOR[estado] || "var(--text-muted)";
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        fontSize: 11,
        fontWeight: 600,
        padding: "3.0px 8px",
        borderRadius: 99,
        whiteSpace: "nowrap",
        color,
        border: `1px solid ${color}`,
        background: `color-mix(in srgb, ${color} 15%, transparent)`,
      }}
    >
      {ESTADO_SOLICITUD_LABELS[estado] || estado}
    </span>
  );
}

function PrioridadBadge({ prioridad }: { prioridad: PrioridadSolicitud }) {
  const color = PRIORIDAD_COLOR[prioridad];
  return (
    <span
      style={{
        fontSize: 10,
        fontWeight: 600,
        padding: "2.0px 8px",
        borderRadius: 99,
        whiteSpace: "nowrap",
        color,
        background: `color-mix(in srgb, ${color} 12%, transparent)`,
        border: `1px solid color-mix(in srgb, ${color} 35%, transparent)`,
      }}
    >
      {PRIORIDAD_LABELS[prioridad]}
    </span>
  );
}

// ── Formulario: fila de ítem ─────────────────────────────────────────────────

interface FilaItem {
  key: string;
  descripcion: string;
  unidad: string;
  cantidad: string; // string para no pelear con el input mientras se escribe
  observacion: string;
  /** Partida del presupuesto que consumirá el material (id de documento). */
  partidaId?: string;
}

const filaVacia = (): FilaItem => ({
  key: `it-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  descripcion: "",
  unidad: "",
  cantidad: "",
  observacion: "",
});

// ── Página ───────────────────────────────────────────────────────────────────

export default function SolicitudesMaterialesPage() {
  const { activeProject } = useProject();
  const proyectoId = activeProject?.id ?? "";
  const sinProyecto = !proyectoId;

  const { solicitudes, loading, error, crear, transicionar, filtrar } =
    useSolicitudes();
  const { items: itemsBodega } = useBodega(proyectoId);
  const { partidas, loading: cargandoPartidas } = usePartidasProyecto(proyectoId);
  const { canWrite } = usePermissions();
  const puedeEscribir = canWrite("abastecimiento");

  const [fEstado, setFEstado] = useState<EstadoSolicitud | "">("");
  const [fPrioridad, setFPrioridad] = useState<PrioridadSolicitud | "">("");

  // Los filtros se empujan al hook (que consulta Firestore) en vez de filtrar
  // el array en cliente: el proyecto es parte del filtro y la bandeja de una
  // obra grande no cabe en memoria sin acotar.
  useEffect(() => {
    filtrar({
      proyectoId: proyectoId || undefined,
      estado: fEstado || undefined,
      prioridad: fPrioridad || undefined,
    });
  }, [proyectoId, fEstado, fPrioridad, filtrar]);

  const [detalle, setDetalle] = useState<SolicitudMaterial | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [transicionandoId, setTransicionandoId] = useState<string | null>(null);

  // Rechazo: el service lanza Error si el motivo viene vacío, así que se pide
  // en un modal propio antes de llamar a transicionar (un confirm() del
  // navegador no permite escribir el motivo).
  const [rechazando, setRechazando] = useState<SolicitudMaterial | null>(null);
  const [motivoRechazo, setMotivoRechazo] = useState("");

  const [prioridad, setPrioridad] = useState<PrioridadSolicitud>("normal");
  const [fechaNecesidad, setFechaNecesidad] = useState("");
  const [justificacion, setJustificacion] = useState("");
  const [filas, setFilas] = useState<FilaItem[]>([filaVacia()]);

  const bodegaLookup = useMemo<CoincidenciaBodega[]>(
    () =>
      itemsBodega.map((it) => ({
        nombre: it.nombre,
        unidad: it.unidad,
        stockActual: it.stockActual,
      })),
    [itemsBodega],
  );

  const kpis = useMemo(() => {
    let pendientes = 0;
    let criticas = 0;
    for (const s of solicitudes) {
      if (s.estado === "PENDIENTE_APROBACION") pendientes++;
      if (s.prioridad === "critica" && s.estado !== "RECHAZADA") criticas++;
    }
    return { pendientes, criticas };
  }, [solicitudes]);

  const resetForm = () => {
    setPrioridad("normal");
    setFechaNecesidad("");
    setJustificacion("");
    setFilas([filaVacia()]);
    setSaveError(null);
  };

  const cerrarModal = () => {
    setModalOpen(false);
    resetForm();
  };

  const setFila = (key: string, patch: Partial<FilaItem>) =>
    setFilas((prev) =>
      prev.map((f) => (f.key === key ? { ...f, ...patch } : f)),
    );

  const onDescripcionChange = (fila: FilaItem, valor: string) => {
    const match = buscarEnBodega(valor, bodegaLookup);
    // Se autocompleta la unidad SOLO si está vacía: si la solicitud pide "sc"
    // y la bodega lleva "kg", la comparación de stock que hace el aprobador es
    // engañosa. Nunca se pisa lo que el usuario ya escribió.
    const patch: Partial<FilaItem> = { descripcion: valor };
    if (match && !fila.unidad.trim()) patch.unidad = match.unidad;
    setFila(fila.key, patch);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);

    const filasUtiles = filas.filter((f) => f.descripcion.trim().length > 0);
    if (filasUtiles.length === 0) {
      setSaveError("Agrega al menos un material a la solicitud.");
      return;
    }
    if (!justificacion.trim()) {
      setSaveError(
        "La justificación es obligatoria: sin ella quien aprueba no puede decidir.",
      );
      return;
    }

    const items: ItemSolicitud[] = filasUtiles.map((f, i) => {
      const match = buscarEnBodega(f.descripcion, bodegaLookup);
      const item: ItemSolicitud = {
        id: `${Date.now()}-${i}`,
        descripcion: f.descripcion.trim(),
        unidad: f.unidad.trim() || "un",
        cantidad: Number(f.cantidad),
      };
      // Firestore rechaza documentos con campos `undefined`, así que los
      // opcionales se añaden solo cuando tienen valor en vez de asignar
      // `undefined` y confiar en que se ignore.
      if (f.observacion.trim()) item.observacion = f.observacion.trim();
      // Sin partida el costo no llega al presupuesto (ni comprometido ni
      // incurrido) cuando esta solicitud se convierta en OC.
      if (f.partidaId) {
        item.partidaId = f.partidaId;
        const p = partidas.find((x) => x.id === f.partidaId);
        if (p?.codigo) item.partidaCodigo = p.codigo;
      }
      if (match) item.stockDisponibleAlSolicitar = match.stockActual;
      return item;
    });

    setSaving(true);
    try {
      await crear({
        proyectoId,
        estado: "BORRADOR",
        prioridad,
        items,
        // `new Date("2026-08-19")` se interpreta como UTC y en Chile retrocede
        // al día anterior; `aFechaLocal` ancla la fecha a mediodía local.
        fechaNecesidad: aFechaLocal(fechaNecesidad),
        justificacion: justificacion.trim(),
        // El repositorio lo sobrescribe con el nombre real de la sesión; el
        // tipo lo exige igual, así que se manda vacío en vez de inventar uno.
        solicitadoPorNombre: "",
      });
      toast.success("Solicitud creada como borrador. Envíala a aprobación.");
      cerrarModal();
    } catch (err) {
      const msg = (err as Error).message;
      setSaveError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const ejecutarTransicion = async (
    s: SolicitudMaterial,
    destino: EstadoSolicitud,
    extra?: { motivoRechazo?: string },
  ) => {
    setTransicionandoId(s.id);
    try {
      await transicionar(s, destino, extra);
      toast.success(
        `${s.numero}: ${ESTADO_SOLICITUD_LABELS[destino].toLowerCase()}.`,
      );
      // El detalle abierto quedaría mostrando el estado viejo; se cierra en vez
      // de sincronizarlo a mano contra el objeto recargado por el hook.
      setDetalle((d) => (d && d.id === s.id ? null : d));
    } catch (err) {
      toast.error(mensajeErrorUsuario(err));
    } finally {
      setTransicionandoId(null);
    }
  };

  const confirmarRechazo = async () => {
    if (!rechazando) return;
    const s = rechazando;
    const motivo = motivoRechazo;
    setRechazando(null);
    setMotivoRechazo("");
    await ejecutarTransicion(s, "RECHAZADA", { motivoRechazo: motivo });
  };

  const accionesDe = (s: SolicitudMaterial): EstadoSolicitud[] =>
    (TRANSICIONES_SOLICITUD[s.estado] ?? []).filter((d) => !!ACCIONES_UI[d]);

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div
      className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8"
      style={{
        background: "transparent",
        display: "flex",
        flexDirection: "column",
        gap: 24,
      }}
    >
      <BackLink
        href="/dashboard/abastecimiento"
        label="Volver a Abastecimiento"
      />

      <EncabezadoPagina
        className="mb-0!"
        seccion="Abastecimiento"
        icono={ClipboardList}
        titulo="Solicitudes de materiales"
        descripcion={
          sinProyecto
            ? "Sin proyecto activo"
            : `${activeProject?.nombre ?? ""} · ${solicitudes.length} solicitud${
                solicitudes.length !== 1 ? "es" : ""
              }`
        }
        acciones={
          <B2BButton
            onClick={() => setModalOpen(true)}
            disabled={sinProyecto || !puedeEscribir}
            title={
              !puedeEscribir
                ? "Tu rol no permite crear solicitudes"
                : sinProyecto
                  ? "Selecciona un proyecto"
                  : undefined
            }
            style={{
              ...btnPrimSt,
              justifyContent: "center",
              cursor: sinProyecto || !puedeEscribir ? "not-allowed" : "pointer",
              opacity: sinProyecto || !puedeEscribir ? 0.5 : 1,
            }}
          >
            <Plus size={14} aria-hidden /> Nueva Solicitud
          </B2BButton>
        }
      />

      {sinProyecto ? (
        /* Igual que bodega-central: las solicitudes son por-obra, sin proyecto
           activo no hay bandeja que mostrar (ni bodega contra la cual avisar). */
        <div
          style={{
            textAlign: "center",
            padding: "72px 24px",
            border: "1px dashed var(--border-default)",
            borderRadius: 16,
            background: "var(--bg-surface)",
          }}
        >
          <PackageSearch
            size={40}
            style={{
              color: "var(--text-muted)",
              margin: "0 auto 16px",
              display: "block",
            }}
          />
          <p
            style={{
              color: "var(--text-primary)",
              fontSize: 14,
              fontWeight: 600,
              margin: "0 0 8px",
            }}
          >
            Selecciona un proyecto activo
          </p>
          <p
            style={{
              color: "var(--text-muted)",
              fontSize: 12,
              margin: 0,
              maxWidth: 420,
              marginInline: "auto",
            }}
          >
            Las solicitudes de material pertenecen a una obra: el stock que se
            revisa al pedir es el de la bodega de ese proyecto.
          </p>
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
              gap: 16,
            }}
          >
            <TelemetryCard
              label="Solicitudes"
              value={loading ? "…" : String(solicitudes.length)}
              icon={ClipboardList}
              color="navy"
            />
            <TelemetryCard
              label="Pendientes de Aprobación"
              value={loading ? "…" : String(kpis.pendientes)}
              icon={CalendarClock}
              color="orange"
            />
            <TelemetryCard
              label="Críticas Abiertas"
              value={loading ? "…" : String(kpis.criticas)}
              icon={AlertCircle}
              color="red"
            />
          </div>

          {/* Filtros */}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <select
              value={fEstado}
              onChange={(e) => setFEstado(e.target.value as EstadoSolicitud | "")}
              style={{ ...inputSt, width: "auto", minWidth: 200 }}
            >
              <option value="">Todos los estados</option>
              {ESTADOS.map((e) => (
                <option key={e} value={e}>
                  {ESTADO_SOLICITUD_LABELS[e]}
                </option>
              ))}
            </select>
            <select
              value={fPrioridad}
              onChange={(e) =>
                setFPrioridad(e.target.value as PrioridadSolicitud | "")
              }
              style={{ ...inputSt, width: "auto", minWidth: 200 }}
            >
              <option value="">Todas las prioridades</option>
              {PRIORIDADES.map((p) => (
                <option key={p} value={p}>
                  {PRIORIDAD_LABELS[p]}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: 16,
                background: "color-mix(in srgb, var(--status-error) 8%, transparent)",
                border: "1px solid color-mix(in srgb, var(--status-error) 30%, transparent)",
                borderRadius: 8,
                color: "var(--status-error)",
                fontSize: 13,
              }}
            >
              <AlertCircle size={14} /> {error}
            </div>
          )}

          {/* Listado */}
          {loading ? (
            <div
              style={{ display: "flex", justifyContent: "center", padding: 64 }}
            >
              <Loader2
                size={24}
                style={{
                  color: "var(--primary)",
                  animation: "spin 1s linear infinite",
                }}
              />
            </div>
          ) : solicitudes.length === 0 ? (
            <div style={{ textAlign: "center", padding: "64px 24px" }}>
              <PackageSearch
                size={40}
                style={{
                  color: "var(--text-muted)",
                  margin: "0 auto 16px",
                  display: "block",
                }}
              />
              <p
                style={{
                  color: "var(--text-muted)",
                  fontSize: 14,
                  margin: "0 0 16px",
                }}
              >
                {fEstado || fPrioridad
                  ? "Ninguna solicitud coincide con los filtros."
                  : "Esta obra todavía no registra solicitudes de material."}
              </p>
              {puedeEscribir && !fEstado && !fPrioridad && (
                <B2BButton onClick={() => setModalOpen(true)} style={btnPrimSt}>
                  Crear la primera
                </B2BButton>
              )}
            </div>
          ) : (
            <AnimatePresence>
              {solicitudes.map((s, i) => {
                const acciones = accionesDe(s);
                const ocupado = transicionandoId === s.id;
                return (
                  <motion.div
                    key={s.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15, delay: i * 0.025 }}
                    style={{ marginBottom: 8 }}
                  >
                    <div
                      onClick={() => setDetalle(s)}
                      style={{
                        background: "var(--bg-surface)",
                        border: "1px solid var(--border-default)",
                        borderRadius: 16,
                        cursor: "pointer",
                        padding: "16px 16px",
                        boxShadow: "var(--shadow-card)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 16,
                          flexWrap: "wrap",
                        }}
                      >
                        <div
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: 8,
                            background: "var(--bg-elevated)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          <FileText size={16} style={{ color: "var(--primary)" }} />
                        </div>

                        <div style={{ minWidth: 150, maxWidth: "100%" }}>
                          <div
                            style={{
                              fontSize: 13,
                              fontWeight: 700,
                              color: "var(--text-primary)",
                              fontFamily: "var(--font-mono)",
                              overflowWrap: "anywhere",
                            }}
                          >
                            {s.numero || "SM sin número"}
                          </div>
                          <div
                            style={{
                              fontSize: 11,
                              color: "var(--text-muted)",
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                            }}
                          >
                            <User size={11} /> {s.solicitadoPorNombre || "—"}
                          </div>
                        </div>

                        <div style={{ flex: 1, minWidth: 120 }}>
                          <PrioridadBadge prioridad={s.prioridad} />
                        </div>

                        <div
                          style={{
                            fontSize: 11,
                            color: "var(--text-secondary)",
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            minWidth: 140,
                          }}
                        >
                          <CalendarClock size={12} />
                          Necesidad: {fmtFecha(s.fechaNecesidad)}
                        </div>

                        <div
                          style={{
                            fontSize: 11,
                            color: "var(--text-secondary)",
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            minWidth: 90,
                          }}
                        >
                          <Boxes size={12} />
                          {s.items.length} ítem{s.items.length !== 1 ? "s" : ""}
                        </div>

                        <EstadoBadge estado={s.estado} />

                        {/* Acciones: solo transiciones válidas desde el estado
                            actual y solo si el rol puede escribir. */}
                        {puedeEscribir && acciones.length > 0 && (
                          <div
                            style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            {acciones.map((destino) => {
                              const cfg = ACCIONES_UI[destino]!;
                              const Icon = cfg.icon;
                              return (
                                <B2BButton
                                  key={destino}
                                  disabled={ocupado}
                                  onClick={() =>
                                    destino === "RECHAZADA"
                                      ? (setMotivoRechazo(""), setRechazando(s))
                                      : ejecutarTransicion(s, destino)
                                  }
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 8,
                                    padding: "8px 8px",
                                    borderRadius: 7,
                                    fontSize: 11,
                                    fontWeight: 600,
                                    cursor: ocupado ? "wait" : "pointer",
                                    opacity: ocupado ? 0.6 : 1,
                                    color: cfg.color,
                                    background: "transparent",
                                    border: `1px solid ${cfg.color}`,
                                  }}
                                >
                                  {ocupado ? (
                                    <Loader2
                                      size={11}
                                      style={{
                                        animation: "spin 1s linear infinite",
                                      }}
                                    />
                                  ) : (
                                    <Icon size={11} />
                                  )}
                                  {cfg.label}
                                </B2BButton>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </>
      )}

      {/* ── Modal: nueva solicitud ───────────────────────────────────────── */}
      <Dialog open={modalOpen} onOpenChange={(open) => !open && cerrarModal()}>
        <DialogContent
          style={{
            background: "var(--bg-surface)",
            maxWidth: "min(720px, calc(100vw - 2rem))",
            maxHeight: "90dvh",
            overflowY: "auto",
          }}
        >
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-primary)" }}>
              Nueva Solicitud de Materiales
            </DialogTitle>
          </DialogHeader>

          <form
            onSubmit={onSubmit}
            style={{ display: "flex", flexDirection: "column", gap: 16 }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
                gap: 16,
              }}
            >
              <div>
                <label htmlFor="solicitudes-prioridad" style={labelSt}>Prioridad *</label>
                <select id="solicitudes-prioridad"
                  value={prioridad}
                  onChange={(e) =>
                    setPrioridad(e.target.value as PrioridadSolicitud)
                  }
                  style={{ ...inputSt, marginTop: 4.0 }}
                >
                  {PRIORIDADES.map((p) => (
                    <option key={p} value={p}>
                      {PRIORIDAD_LABELS[p]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="solicitudes-fecha-de-necesidad-en-obra" style={labelSt}>Fecha de necesidad en obra</label>
                <input id="solicitudes-fecha-de-necesidad-en-obra"
                  type="date"
                  value={fechaNecesidad}
                  onChange={(e) => setFechaNecesidad(e.target.value)}
                  style={{ ...inputSt, marginTop: 4.0 }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="solicitudes-justificacion" style={labelSt}>Justificación *</label>
              <textarea id="solicitudes-justificacion"
                value={justificacion}
                onChange={(e) => setJustificacion(e.target.value)}
                rows={3}
                placeholder="¿Para qué partida o actividad se necesita? ¿Qué pasa si no llega?"
                style={{ ...inputSt, marginTop: 4.0, resize: "vertical" }}
              />
              <p
                style={{
                  fontSize: 10,
                  color: "var(--text-muted)",
                  margin: "4.0px 0 0",
                }}
              >
                Obligatoria: quien aprueba no ve la obra, solo este texto.
              </p>
            </div>

            {/* Ítems */}
            <div
              style={{
                paddingTop: 8,
                borderTop: "1px solid var(--border-subtle)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 8,
                  marginBottom: 8,
                }}
              >
                <p style={{ ...labelSt, margin: 0 }}>Materiales solicitados *</p>
                <B2BButton
                  type="button"
                  onClick={() => setFilas((f) => [...f, filaVacia()])}
                  style={{ ...btnSecSt, padding: "8px 8px", fontSize: 11 }}
                >
                  <Plus size={11} style={{ verticalAlign: "-1px" }} /> Agregar
                  ítem
                </B2BButton>
              </div>

              <div
                style={{ display: "flex", flexDirection: "column", gap: 8 }}
              >
                {filas.map((fila, idx) => {
                  const match = buscarEnBodega(fila.descripcion, bodegaLookup);
                  return (
                    <div
                      key={fila.key}
                      style={{
                        border: "1px solid var(--border-subtle)",
                        borderRadius: 10,
                        padding: 8,
                        background: "var(--bg-subtle)",
                      }}
                    >
                      <div
                        className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_36px] sm:grid-cols-[minmax(0,2fr)_80px_90px_32px]"
                        style={{
                          gap: 8,
                          alignItems: "end",
                        }}
                      >
                        <div className="col-span-3 sm:col-span-1">
                          <label style={{ ...labelSt, fontSize: 10 }}>
                            Descripción
                          </label>
                          <input aria-label="Descripción"
                            value={fila.descripcion}
                            onChange={(e) =>
                              onDescripcionChange(fila, e.target.value)
                            }
                            placeholder="Cemento, fierro A63-42H 8mm…"
                            style={{ ...inputSt, marginTop: 3.0 }}
                          />
                        </div>
                        <div>
                          <label style={{ ...labelSt, fontSize: 10 }}>
                            Unidad
                          </label>
                          <input aria-label="Unidad"
                            value={fila.unidad}
                            onChange={(e) =>
                              setFila(fila.key, { unidad: e.target.value })
                            }
                            placeholder="sc"
                            style={{ ...inputSt, marginTop: 3.0 }}
                          />
                        </div>
                        <div>
                          <label style={{ ...labelSt, fontSize: 10 }}>
                            Cantidad
                          </label>
                          <input aria-label="Cantidad"
                            type="number"
                            min={0}
                            step="any"
                            value={fila.cantidad}
                            onChange={(e) =>
                              setFila(fila.key, { cantidad: e.target.value })
                            }
                            placeholder="0"
                            style={{ ...inputSt, marginTop: 3.0 }}
                          />
                        </div>
                        <B2BButton
                          type="button"
                          onClick={() =>
                            setFilas((f) =>
                              // Nunca se deja el formulario sin filas: quedaría
                              // un modal vacío sin forma obvia de continuar.
                              f.length === 1
                                ? [filaVacia()]
                                : f.filter((x) => x.key !== fila.key),
                            )
                          }
                          title="Quitar ítem"
                          aria-label="Quitar ítem"
                          style={{
                            height: 34,
                            borderRadius: 7,
                            border: "1px solid var(--border-default)",
                            background: "var(--bg-elevated)",
                            color: "var(--status-error)",
                            cursor: "pointer",
                          }}
                        >
                          <Trash2 size={13} />
                        </B2BButton>
                      </div>

                      <input aria-label="Observación (opcional): marca, calidad, dónde entregar…"
                        value={fila.observacion}
                        onChange={(e) =>
                          setFila(fila.key, { observacion: e.target.value })
                        }
                        placeholder="Observación (opcional): marca, calidad, dónde entregar…"
                        style={{ ...inputSt, marginTop: 8, fontSize: 12 }}
                      />

                      <div style={{ marginTop: 8 }}>
                        <label style={{ ...labelSt, fontSize: 10 }}>
                          Partida que consumirá este material
                        </label>
                        <div style={{ marginTop: 3.0 }}>
                          <SelectorPartida
                            partidas={partidas}
                            loading={cargandoPartidas}
                            value={fila.partidaId}
                            onChange={(partidaId) => setFila(fila.key, { partidaId })}
                          />
                        </div>
                      </div>

                      {/* Aviso de stock: la razón de ser del módulo. */}
                      {match && match.stockActual > 0 && (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            marginTop: 8,
                            padding: "8px 8px",
                            borderRadius: 7,
                            fontSize: 11,
                            fontWeight: 600,
                            color: "var(--status-warning)",
                            background:
                              "color-mix(in srgb, var(--status-warning) 10%, transparent)",
                            border:
                              "1px solid color-mix(in srgb, var(--status-warning) 30%, transparent)",
                          }}
                        >
                          <Info size={12} />
                          Hay {match.stockActual} {match.unidad} en bodega (
                          {match.nombre}). Revisa antes de comprar.
                        </div>
                      )}
                      {match && match.stockActual <= 0 && (
                        <p
                          style={{
                            fontSize: 11,
                            color: "var(--text-muted)",
                            margin: "8px 0 0",
                          }}
                        >
                          {match.nombre} existe en bodega pero está sin stock.
                        </p>
                      )}
                      {idx === filas.length - 1 && bodegaLookup.length === 0 && (
                        <p
                          style={{
                            fontSize: 10,
                            color: "var(--text-muted)",
                            margin: "8px 0 0",
                          }}
                        >
                          La bodega de esta obra no tiene inventario cargado: no
                          se puede avisar de stock disponible.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {saveError && (
              <p style={{ color: "var(--status-error)", fontSize: 12, margin: 0 }}>
                {saveError}
              </p>
            )}

            <DialogFooter>
              <B2BButton type="button" onClick={cerrarModal} style={btnSecSt}>
                Cancelar
              </B2BButton>
              <B2BButton type="submit" disabled={saving} style={btnPrimSt}>
                {saving ? (
                  <Loader2
                    size={14}
                    style={{ animation: "spin 1s linear infinite" }}
                  />
                ) : (
                  <Plus size={14} />
                )}
                {saving ? "Guardando…" : "Crear Solicitud"}
              </B2BButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Modal: motivo de rechazo ─────────────────────────────────────── */}
      <Dialog
        open={!!rechazando}
        onOpenChange={(open) => {
          if (!open) {
            setRechazando(null);
            setMotivoRechazo("");
          }
        }}
      >
        <DialogContent style={{ background: "var(--bg-surface)", maxWidth: "min(460px, calc(100vw - 2rem))", maxHeight: "90dvh", overflowY: "auto" }}>
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-primary)" }}>
              Rechazar {rechazando?.numero}
            </DialogTitle>
          </DialogHeader>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <label htmlFor="solicitudes-motivo-del-rechazo" style={labelSt}>Motivo del rechazo *</label>
            <textarea id="solicitudes-motivo-del-rechazo"
              value={motivoRechazo}
              onChange={(e) => setMotivoRechazo(e.target.value)}
              rows={3}
              placeholder="Ej: el material ya está en bodega / cotizar primero / fuera de presupuesto"
              style={{ ...inputSt, resize: "vertical" }}
            />
            <p style={{ fontSize: 11, color: "var(--text-muted)", margin: 0 }}>
              Sin motivo la obra no sabe si debe corregir el pedido o buscar el
              material por otra vía.
            </p>
          </div>
          <DialogFooter>
            <B2BButton
              type="button"
              onClick={() => {
                setRechazando(null);
                setMotivoRechazo("");
              }}
              style={btnSecSt}
            >
              Cancelar
            </B2BButton>
            <B2BButton
              type="button"
              onClick={confirmarRechazo}
              style={{ ...btnPrimSt, background: "var(--status-error)" }}
            >
              <XCircle size={14} /> Rechazar
            </B2BButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Panel de detalle ─────────────────────────────────────────────── */}
      <Sheet
        open={!!detalle}
        onOpenChange={(open: boolean) => !open && setDetalle(null)}
      >
        <SheetContent
          style={{
            background: "var(--bg-surface)",
            width: "min(440px, 100vw)",
            maxWidth: "100vw",
            borderLeft: "1px solid var(--border-default)",
            overflowY: "auto",
            // Encima de la barra de navegación móvil (z-60, fija abajo).
            zIndex: 60,
          }}
        >
          {detalle && (
            <>
              <SheetHeader>
                <SheetTitle
                  style={{ color: "var(--text-primary)", fontSize: 15, paddingRight: 32, overflowWrap: "anywhere" }}
                >
                  {detalle.numero || "Solicitud"}
                </SheetTitle>
              </SheetHeader>

              <div
                style={{
                  marginTop: 16,
                  padding: "0 16px 16px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 16,
                }}
              >
                <div
                  style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}
                >
                  <EstadoBadge estado={detalle.estado} />
                  <PrioridadBadge prioridad={detalle.prioridad} />
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
                    gap: 16,
                    overflowWrap: "anywhere",
                  }}
                >
                  <div>
                    <p
                      style={{
                        fontSize: 10,
                        color: "var(--text-muted)",
                        margin: 0,
                      }}
                    >
                      Solicitante
                    </p>
                    <p
                      style={{
                        fontSize: 13,
                        color: "var(--text-primary)",
                        margin: 0,
                      }}
                    >
                      {detalle.solicitadoPorNombre || "—"}
                    </p>
                  </div>
                  <div>
                    <p
                      style={{
                        fontSize: 10,
                        color: "var(--text-muted)",
                        margin: 0,
                      }}
                    >
                      Fecha de necesidad
                    </p>
                    <p
                      style={{
                        fontSize: 13,
                        color: "var(--text-primary)",
                        margin: 0,
                      }}
                    >
                      {fmtFecha(detalle.fechaNecesidad)}
                    </p>
                  </div>
                </div>

                <div>
                  <p style={labelSt}>Justificación</p>
                  <p
                    style={{
                      fontSize: 13,
                      color: "var(--text-secondary)",
                      margin: "4.0px 0 0",
                      lineHeight: 1.5,
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    {detalle.justificacion || "—"}
                  </p>
                </div>

                {detalle.motivoRechazo && (
                  <div
                    style={{
                      padding: 8,
                      borderRadius: 8,
                      background: "color-mix(in srgb, var(--status-error) 8%, transparent)",
                      border:
                        "1px solid color-mix(in srgb, var(--status-error) 30%, transparent)",
                    }}
                  >
                    <p
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        color: "var(--status-error)",
                        margin: 0,
                      }}
                    >
                      Motivo del rechazo
                    </p>
                    <p
                      style={{
                        fontSize: 12,
                        color: "var(--text-primary)",
                        margin: "4.0px 0 0",
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {detalle.motivoRechazo}
                    </p>
                  </div>
                )}

                {/* Ítems */}
                <div>
                  <p style={labelSt}>
                    Materiales ({detalle.items.length})
                  </p>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                      marginTop: 8,
                    }}
                  >
                    {detalle.items.length === 0 && (
                      <p
                        style={{
                          fontSize: 12,
                          color: "var(--text-muted)",
                          margin: 0,
                        }}
                      >
                        Sin ítems registrados.
                      </p>
                    )}
                    {detalle.items.map((it) => (
                      <div
                        key={it.id}
                        style={{
                          border: "1px solid var(--border-subtle)",
                          borderRadius: 8,
                          padding: "8px 8px",
                          background: "var(--bg-elevated)",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: 8,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 12,
                              fontWeight: 600,
                              color: "var(--text-primary)",
                              minWidth: 0,
                              overflowWrap: "anywhere",
                            }}
                          >
                            {it.descripcion}
                          </span>
                          <span
                            style={{
                              fontSize: 12,
                              color: "var(--text-secondary)",
                              whiteSpace: "nowrap",
                              fontFamily: "var(--font-mono)",
                            }}
                          >
                            {it.cantidad} {it.unidad}
                          </span>
                        </div>
                        {it.observacion && (
                          <p
                            style={{
                              fontSize: 11,
                              color: "var(--text-muted)",
                              margin: "3.0px 0 0",
                            }}
                          >
                            {it.observacion}
                          </p>
                        )}
                        {/* Snapshot histórico, NO el stock de hoy: sirve para
                            auditar si se compró algo que ya estaba disponible. */}
                        {typeof it.stockDisponibleAlSolicitar === "number" && (
                          <p
                            style={{
                              fontSize: 10,
                              margin: "3.0px 0 0",
                              color:
                                it.stockDisponibleAlSolicitar > 0
                                  ? "var(--status-warning)"
                                  : "var(--text-muted)",
                            }}
                          >
                            Stock en bodega al solicitar:{" "}
                            {it.stockDisponibleAlSolicitar} {it.unidad}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Trazabilidad hacia adelante */}
                {(detalle.cotizacionId || detalle.ocGeneradaId) && (
                  <div
                    style={{
                      paddingTop: 16,
                      borderTop: "1px solid var(--border-subtle)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <p style={labelSt}>Documentos generados</p>
                    {detalle.cotizacionId && (
                      <Link
                        href="/dashboard/abastecimiento/cotizaciones"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 8,
                          fontSize: 12,
                          color: "var(--primary)",
                          textDecoration: "none",
                        }}
                      >
                        <ExternalLink size={12} /> Ver cotización asociada
                      </Link>
                    )}
                    {detalle.ocGeneradaId && (
                      <Link
                        href="/dashboard/abastecimiento/ordenes-compra"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 8,
                          fontSize: 12,
                          color: "var(--primary)",
                          textDecoration: "none",
                        }}
                      >
                        <ExternalLink size={12} /> Ver orden de compra generada
                      </Link>
                    )}
                  </div>
                )}

                {/* Acciones (mismas reglas que la lista) */}
                {puedeEscribir && accionesDe(detalle).length > 0 && (
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      flexWrap: "wrap",
                      paddingTop: 16,
                      borderTop: "1px solid var(--border-subtle)",
                    }}
                  >
                    {accionesDe(detalle).map((destino) => {
                      const cfg = ACCIONES_UI[destino]!;
                      const Icon = cfg.icon;
                      return (
                        <B2BButton
                          key={destino}
                          disabled={transicionandoId === detalle.id}
                          onClick={() =>
                            destino === "RECHAZADA"
                              ? (setMotivoRechazo(""), setRechazando(detalle))
                              : ejecutarTransicion(detalle, destino)
                          }
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 8,
                            padding: "8px 16px",
                            borderRadius: 8,
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: "pointer",
                            color: cfg.color,
                            background: "transparent",
                            border: `1px solid ${cfg.color}`,
                          }}
                        >
                          <Icon size={12} /> {cfg.label}
                        </B2BButton>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
