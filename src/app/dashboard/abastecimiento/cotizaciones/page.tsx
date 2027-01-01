"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Scale,
  Plus,
  Loader2,
  AlertCircle,
  AlertTriangle,
  PackageSearch,
  ChevronDown,
  ChevronRight,
  Trophy,
  FileText,
  Gavel,
  CalendarClock,
  Users,
  Send,
  Paperclip,
  ExternalLink,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { BackLink } from "@/components/kernel/BackLink";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";
import { useAuth } from "@/contexts/AuthContext";
import { useCotizaciones } from "@/hooks/useCotizaciones";
import { useSolicitudes } from "@/hooks/useSolicitudes";
import { useProveedores } from "@/hooks/useProveedores";
import { usePermissions } from "@/hooks/usePermissions";
import {
  uploadOfertaDocumento,
  TIPOS_DOCUMENTO_OFERTA,
  MAX_BYTES_DOCUMENTO_OFERTA,
} from "@/lib/services/storageService";
import {
  hayCompetencia,
  requiereJustificacion,
  type OfertaEvaluada,
  type ResultadoComparacion,
} from "@/lib/domain/abastecimiento/comparacionOfertas";
import {
  CRITERIO_LABELS,
  ESTADO_COTIZACION_COLOR,
  ESTADO_COTIZACION_LABELS,
  type Cotizacion,
  type CriterioAdjudicacion,
  type EstadoCotizacion,
  type ItemOferta,
  type Proveedor,
  type SolicitudMaterial,
} from "@/types/abastecimiento";

// ── Formato ───────────────────────────────────────────────────────────────────

/** Pesos chilenos sin decimales: $1.234.567. */

function formatFecha(d: Date | null | undefined): string {
  return formatFechaCL(d, "Sin fecha de cierre");
}

// ── Estilos compartidos (mismo lenguaje visual que proveedores/page.tsx) ──────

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
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  padding: "8px 16px",
  borderRadius: 8,
  fontSize: 13,
  cursor: "pointer",
  background: "var(--bg-elevated)",
  border: "1px solid var(--border-default)",
  color: "var(--text-secondary)",
};
const cardSt: React.CSSProperties = {
  background: "var(--bg-surface)",
  border: "1px solid var(--border-default)",
  borderRadius: 16,
  boxShadow: "var(--shadow-card)",
  overflow: "hidden",
};
const celdaSt: React.CSSProperties = {
  padding: "8px 16px",
  fontSize: 12,
  borderBottom: "1px solid var(--border-subtle)",
  whiteSpace: "nowrap",
};

const COLOR_ALERTA = "var(--status-warning)";
const COLOR_ERROR = "var(--status-error)";
const COLOR_OK = "var(--status-success)";

const CRITERIOS = Object.keys(CRITERIO_LABELS) as CriterioAdjudicacion[];
const ESTADOS = Object.keys(ESTADO_COTIZACION_LABELS) as EstadoCotizacion[];

// ── Badge de estado ───────────────────────────────────────────────────────────

/**
 * `ESTADO_COTIZACION_COLOR` guarda valores CSS reales (hex / var(--*)), no
 * nombres de la escala de Tailwind: se aplican como estilo inline, nunca
 * interpolados en un className (Tailwind JIT no compila clases construidas en
 * runtime y el badge quedaría sin color). Mismo patrón que `OCStatusBadge`.
 */
function EstadoBadge({ estado }: { estado: EstadoCotizacion }) {
  const color = ESTADO_COTIZACION_COLOR[estado] || "var(--text-muted)";
  return (
    <span
      style={{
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
      {ESTADO_COTIZACION_LABELS[estado] || estado}
    </span>
  );
}

/**
 * Link al documento de respaldo de una oferta (o aviso de que no tiene uno).
 * Es la evidencia documental que hace auditable la comparación: sin esto,
 * `OfertaProveedor` es solo texto tipeado por quien registró la oferta.
 */
function DocumentoOfertaLink({
  url,
  nombre,
}: {
  url?: string;
  nombre?: string;
}) {
  if (!url) {
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          fontSize: 12,
          color: "var(--text-muted)",
        }}
      >
        <Paperclip size={12} /> Sin adjunto
      </span>
    );
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={nombre || "Documento de la oferta"}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        fontSize: 12,
        fontWeight: 600,
        color: "var(--primary)",
        textDecoration: "none",
      }}
    >
      <Paperclip size={12} />
      {nombre ? (nombre.length > 22 ? `${nombre.slice(0, 19)}…` : nombre) : "Ver documento"}
      <ExternalLink size={11} />
    </a>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label style={labelSt}>{label}</label>
      <div style={{ marginTop: 4.0 }}>{children}</div>
    </div>
  );
}

// ── Modal: nueva cotización ───────────────────────────────────────────────────

function ModalNuevaCotizacion({
  solicitudesAprobadas,
  proveedoresActivos,
  onCerrar,
  onAbrir,
}: {
  solicitudesAprobadas: SolicitudMaterial[];
  proveedoresActivos: Proveedor[];
  onCerrar: () => void;
  onAbrir: (
    solicitud: SolicitudMaterial,
    invitados: string[],
    cierraEn: Date | null,
  ) => Promise<void>;
}) {
  const [solicitudId, setSolicitudId] = useState("");
  const [invitados, setInvitados] = useState<string[]>([]);
  const [cierra, setCierra] = useState("");
  const [guardando, setGuardando] = useState(false);

  const solicitud = solicitudesAprobadas.find((s) => s.id === solicitudId);

  const toggle = (id: string) =>
    setInvitados((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!solicitud) {
      toast.error("Elige la solicitud aprobada que se va a cotizar.");
      return;
    }
    if (invitados.length === 0) {
      toast.error("Invita al menos un proveedor a cotizar.");
      return;
    }
    setGuardando(true);
    try {
      // La fecha se ancla al final del día: una cotización que "cierra el 20"
      // se entiende cerrada al terminar el 20, no a las 00:00 de ese día.
      await onAbrir(
        solicitud,
        invitados,
        cierra ? new Date(`${cierra}T23:59:59`) : null,
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent
        style={{
          background: "var(--bg-surface)",
          maxWidth: "min(560px, calc(100vw - 2rem))",
          maxHeight: "90dvh",
          overflowY: "auto",
        }}
      >
        <DialogHeader>
          <DialogTitle style={{ color: "var(--text-primary)" }}>
            Nueva cotización
          </DialogTitle>
        </DialogHeader>

        <form
          onSubmit={submit}
          style={{ display: "flex", flexDirection: "column", gap: 16 }}
        >
          <Field label="Solicitud a cotizar (solo aprobadas) *">
            {solicitudesAprobadas.length === 0 ? (
              <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>
                No hay solicitudes aprobadas disponibles para cotizar.
              </p>
            ) : (
              <select
                value={solicitudId}
                onChange={(e) => setSolicitudId(e.target.value)}
                style={inputSt}
              >
                <option value="">Seleccionar…</option>
                {solicitudesAprobadas.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.numero} — {s.items.length} ítem
                    {s.items.length !== 1 ? "s" : ""}
                  </option>
                ))}
              </select>
            )}
          </Field>

          {solicitud && (
            <div
              style={{
                background: "var(--bg-subtle)",
                border: "1px solid var(--border-subtle)",
                borderRadius: 8,
                padding: 8,
                fontSize: 12,
                color: "var(--text-secondary)",
              }}
            >
              {solicitud.items.slice(0, 4).map((i) => (
                <div key={i.id}>
                  • {i.descripcion} — {i.cantidad} {i.unidad}
                </div>
              ))}
              {solicitud.items.length > 4 && (
                <div style={{ color: "var(--text-muted)" }}>
                  +{solicitud.items.length - 4} ítem(s) más
                </div>
              )}
            </div>
          )}

          <div>
            <label style={labelSt}>
              Proveedores invitados * ({invitados.length} seleccionado
              {invitados.length !== 1 ? "s" : ""})
            </label>
            <div
              style={{
                marginTop: 8,
                maxHeight: 200,
                overflowY: "auto",
                border: "1px solid var(--border-default)",
                borderRadius: 8,
                padding: 8,
                background: "var(--bg-elevated)",
              }}
            >
              {proveedoresActivos.length === 0 ? (
                <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>
                  No hay proveedores activos.
                </p>
              ) : (
                proveedoresActivos.map((p) => (
                  <label
                    key={p.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "8px 4.0px",
                      fontSize: 12,
                      color: "var(--text-primary)",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={invitados.includes(p.id)}
                      onChange={() => toggle(p.id)}
                    />
                    <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{p.razonSocial}</span>
                    <span style={{ fontSize: 11, color: "var(--text-muted)", flexShrink: 0 }}>
                      {p.evaluacion > 0 ? `${p.evaluacion}/5` : "sin calificar"}
                    </span>
                  </label>
                ))
              )}
            </div>
            <p style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4.0 }}>
              Con menos de dos ofertas no hay comparación posible: invita al
              menos tres para que el cuadro comparativo tenga sentido.
            </p>
          </div>

          <Field label="Cierre de recepción de ofertas (opcional)">
            <input
              type="date"
              value={cierra}
              onChange={(e) => setCierra(e.target.value)}
              style={inputSt}
            />
          </Field>

          <DialogFooter>
            <B2BButton type="button" onClick={onCerrar} style={btnSecSt}>
              Cancelar
            </B2BButton>
            <B2BButton type="submit" disabled={guardando} style={btnPrimSt}>
              {guardando ? (
                <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} />
              ) : (
                <Send size={14} />
              )}
              {guardando ? "Abriendo…" : "Abrir cotización"}
            </B2BButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Modal: registrar oferta ───────────────────────────────────────────────────

interface LineaForm {
  cantidad: string;
  precio: string;
  noDisponible: boolean;
}

function ModalRegistrarOferta({
  cotizacion,
  solicitud,
  proveedoresPorId,
  onCerrar,
  onRegistrar,
}: {
  cotizacion: Cotizacion;
  solicitud: SolicitudMaterial;
  proveedoresPorId: Map<string, Proveedor>;
  onCerrar: () => void;
  onRegistrar: (
    proveedor: { id: string; nombre: string; evaluacion: number },
    datos: {
      plazoEntregaDias: number;
      condicionesPago: string;
      validezDias?: number;
      observaciones?: string;
      items: ItemOferta[];
      documentoUrl?: string;
      documentoNombre?: string;
    },
  ) => Promise<void>;
}) {
  const { sesion } = useAuth();
  const [proveedorId, setProveedorId] = useState("");
  const [plazo, setPlazo] = useState("");
  const [condiciones, setCondiciones] = useState("");
  const [validez, setValidez] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [guardando, setGuardando] = useState(false);
  // La cantidad se precarga con la pedida en la solicitud: lo habitual es que
  // el proveedor cotice exactamente lo pedido, y solo a veces ajuste.
  const [lineas, setLineas] = useState<Record<string, LineaForm>>(() =>
    Object.fromEntries(
      solicitud.items.map((i) => [
        i.id,
        { cantidad: String(i.cantidad), precio: "", noDisponible: false },
      ]),
    ),
  );

  const setLinea = (id: string, patch: Partial<LineaForm>) =>
    setLineas((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  const totalEstimado = solicitud.items.reduce((acc, i) => {
    const l = lineas[i.id];
    if (!l || l.noDisponible) return acc;
    const c = Number(l.cantidad) || 0;
    const p = Number(l.precio) || 0;
    return acc + Math.max(0, c) * Math.max(0, p);
  }, 0);

  const yaOferto = cotizacion.ofertas.some((o) => o.proveedorId === proveedorId);

  /**
   * Valida tipo y tamaño en el cliente antes de aceptar el archivo — no tiene
   * sentido esperar la subida a Storage para descubrir que es un .docx o que
   * pesa 40 MB, cuando storage.rules lo va a rechazar igual.
   */
  const handleArchivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    // Limpia el input para poder volver a elegir el mismo archivo si se
    // corrige un error (ej. lo rechazó por tamaño, se comprime, se reintenta).
    e.target.value = "";
    if (!f) return;
    if (!TIPOS_DOCUMENTO_OFERTA.includes(f.type as (typeof TIPOS_DOCUMENTO_OFERTA)[number])) {
      toast.error("Solo se aceptan documentos PDF, JPG o PNG.");
      return;
    }
    if (f.size > MAX_BYTES_DOCUMENTO_OFERTA) {
      toast.error(
        `El documento supera el tamaño máximo permitido (${Math.round(MAX_BYTES_DOCUMENTO_OFERTA / (1024 * 1024))} MB).`,
      );
      return;
    }
    setArchivo(f);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const proveedor = proveedoresPorId.get(proveedorId);
    if (!proveedorId) {
      toast.error("Elige el proveedor que envió la oferta.");
      return;
    }
    if (!condiciones.trim()) {
      toast.error("Indica las condiciones de pago ofrecidas.");
      return;
    }
    const items: ItemOferta[] = solicitud.items.map((i) => {
      const l = lineas[i.id];
      return {
        itemSolicitudId: i.id,
        descripcion: i.descripcion,
        unidad: i.unidad,
        cantidadOfertada: l?.noDisponible ? 0 : Math.max(0, Number(l?.cantidad) || 0),
        precioUnitario: l?.noDisponible ? 0 : Math.max(0, Number(l?.precio) || 0),
        noDisponible: !!l?.noDisponible,
      };
    });
    const hayAlgoCotizado = items.some(
      (i) => !i.noDisponible && i.precioUnitario > 0 && i.cantidadOfertada > 0,
    );
    if (!hayAlgoCotizado) {
      toast.error(
        "La oferta no cotiza ningún ítem: ingresa al menos un precio o marca la cotización como desierta.",
      );
      return;
    }

    setGuardando(true);
    try {
      // El documento se sube ANTES de registrar la oferta: si la subida
      // falla, no queremos una oferta sin respaldo guardada a medias.
      let documento: { documentoUrl?: string; documentoNombre?: string } = {};
      if (archivo) {
        if (!sesion?.organizationId) {
          toast.error("Sin sesión activa: no se puede subir el documento de la oferta.");
          return;
        }
        try {
          const documentoUrl = await uploadOfertaDocumento(
            sesion.organizationId,
            cotizacion.id,
            proveedorId,
            archivo,
          );
          documento = { documentoUrl, documentoNombre: archivo.name };
        } catch (err) {
          toast.error(
            `No se pudo subir el documento de la oferta: ${(err as Error).message}`,
          );
          return;
        }
      }

      await onRegistrar(
        {
          id: proveedorId,
          // Si el proveedor invitado ya no está en el maestro (dado de baja),
          // igual se registra la oferta con su id para no perder el dato.
          nombre: proveedor?.razonSocial ?? proveedorId,
          evaluacion: proveedor?.evaluacion ?? 0,
        },
        {
          plazoEntregaDias: Math.max(0, Number(plazo) || 0),
          condicionesPago: condiciones.trim(),
          ...(Number(validez) > 0 ? { validezDias: Number(validez) } : {}),
          ...(observaciones.trim() ? { observaciones: observaciones.trim() } : {}),
          items,
          ...documento,
        },
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onCerrar()}>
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
            Registrar oferta — {cotizacion.numero}
          </DialogTitle>
        </DialogHeader>

        <form
          onSubmit={submit}
          style={{ display: "flex", flexDirection: "column", gap: 16 }}
        >
          <Field label="Proveedor invitado *">
            <select
              value={proveedorId}
              onChange={(e) => setProveedorId(e.target.value)}
              style={inputSt}
            >
              <option value="">Seleccionar…</option>
              {cotizacion.proveedoresInvitados.map((id) => (
                <option key={id} value={id}>
                  {proveedoresPorId.get(id)?.razonSocial ?? id}
                  {cotizacion.ofertas.some((o) => o.proveedorId === id)
                    ? " (ya ofertó)"
                    : ""}
                </option>
              ))}
            </select>
          </Field>

          {yaOferto && (
            <p style={{ fontSize: 11, color: COLOR_ALERTA, margin: 0 }}>
              Este proveedor ya tiene una oferta registrada: al guardar se
              reemplaza por esta (corrección de cotización).
            </p>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(160px, 100%), 1fr))", gap: 16 }}>
            <Field label="Plazo de entrega (días) *">
              <input
                type="number"
                min={0}
                value={plazo}
                onChange={(e) => setPlazo(e.target.value)}
                placeholder="7"
                style={inputSt}
              />
            </Field>
            <Field label="Condiciones de pago *">
              <input aria-label="Condiciones de pago"
                value={condiciones}
                onChange={(e) => setCondiciones(e.target.value)}
                placeholder="30 días"
                style={inputSt}
              />
            </Field>
            <Field label="Validez del precio (días)">
              <input
                type="number"
                min={0}
                value={validez}
                onChange={(e) => setValidez(e.target.value)}
                placeholder="15"
                style={inputSt}
              />
            </Field>
          </div>

          <div>
            <label style={labelSt}>Ítems cotizados</label>
            <div
              style={{
                marginTop: 8,
                border: "1px solid var(--border-default)",
                borderRadius: 8,
                overflow: "hidden",
              }}
            >
              <div className="overflow-x-auto">
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 520 }}>
                  <thead>
                    <tr style={{ background: "var(--bg-subtle)" }}>
                      {["Material", "Cant.", "Precio unitario", "Sin cotizar"].map((h) => (
                        <th
                          key={h}
                          style={{
                            ...celdaSt,
                            textAlign: "left",
                            fontSize: 11,
                            color: "var(--text-secondary)",
                          }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {solicitud.items.map((item) => {
                      const l = lineas[item.id];
                      const off = !!l?.noDisponible;
                      return (
                        <tr key={item.id} style={{ opacity: off ? 0.45 : 1 }}>
                          <td style={{ ...celdaSt, whiteSpace: "normal", color: "var(--text-primary)" }}>
                            {item.descripcion}
                            <span style={{ color: "var(--text-muted)" }}>
                              {" "}
                              ({item.cantidad} {item.unidad})
                            </span>
                          </td>
                          <td style={celdaSt}>
                            <input
                              type="number"
                              min={0}
                              disabled={off}
                              value={l?.cantidad ?? ""}
                              onChange={(e) => setLinea(item.id, { cantidad: e.target.value })}
                              style={{ ...inputSt, width: 90 }}
                            />
                          </td>
                          <td style={celdaSt}>
                            <input
                              type="number"
                              min={0}
                              disabled={off}
                              value={l?.precio ?? ""}
                              onChange={(e) => setLinea(item.id, { precio: e.target.value })}
                              placeholder="0"
                              style={{ ...inputSt, width: 130 }}
                            />
                          </td>
                          <td style={{ ...celdaSt, textAlign: "center" }}>
                            <input
                              type="checkbox"
                              checked={off}
                              onChange={(e) =>
                                setLinea(item.id, { noDisponible: e.target.checked })
                              }
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            <p style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4.0 }}>
              Marcar &quot;Sin cotizar&quot; excluye la línea del total y deja
              la oferta como incompleta: ese saldo habrá que comprarlo aparte.
            </p>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
              padding: "8px 16px",
              borderRadius: 8,
              background: "var(--bg-subtle)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <span style={{ fontSize: 12, color: "var(--text-secondary)", minWidth: 0 }}>
              Total estimado (neto) — el definitivo lo recalcula el sistema
            </span>
            <span
              style={{ fontSize: 15, fontWeight: 700, color: "var(--text-primary)", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}
            >
              {formatCLP(totalEstimado)}
            </span>
          </div>

          <Field label="Observaciones">
            <textarea aria-label="Flete incluido, despacho a obra, etc."
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              rows={2}
              placeholder="Flete incluido, despacho a obra, etc."
              style={{ ...inputSt, resize: "vertical" }}
            />
          </Field>

          <Field label="Documento de la oferta (PDF, JPG o PNG, máx. 10 MB)">
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <label
                style={{
                  ...btnSecSt,
                  padding: "8px 16px",
                  fontSize: 12,
                }}
              >
                <Paperclip size={13} />
                {archivo ? "Cambiar archivo" : "Adjuntar archivo"}
                <input
                  type="file"
                  accept={TIPOS_DOCUMENTO_OFERTA.join(",")}
                  onChange={handleArchivo}
                  style={{ display: "none" }}
                />
              </label>
              <span
                style={{
                  fontSize: 12,
                  color: archivo ? "var(--primary)" : "var(--text-muted)",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  minWidth: 0,
                  overflowWrap: "anywhere",
                }}
              >
                {archivo ? archivo.name : "Sin documento adjunto (opcional)"}
              </span>
              {archivo && (
                <B2BButton
                  type="button"
                  onClick={() => setArchivo(null)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--text-muted)",
                    fontSize: 11,
                    cursor: "pointer",
                    textDecoration: "underline",
                    padding: 0,
                  }}
                >
                  Quitar
                </B2BButton>
              )}
            </div>
            <p style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4.0 }}>
              Es la evidencia de que el precio ingresado corresponde a lo que
              cotizó el proveedor: recomendado para que la comparación sea
              auditable.
            </p>
          </Field>

          <DialogFooter>
            <B2BButton type="button" onClick={onCerrar} style={btnSecSt}>
              Cancelar
            </B2BButton>
            <B2BButton type="submit" disabled={guardando} style={btnPrimSt}>
              {guardando ? (
                <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} />
              ) : (
                <Plus size={14} />
              )}
              {guardando ? "Guardando…" : "Registrar oferta"}
            </B2BButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Modal: adjudicar ──────────────────────────────────────────────────────────

function ModalAdjudicar({
  oferta,
  resultado,
  criterio,
  onCerrar,
  onConfirmar,
}: {
  oferta: OfertaEvaluada;
  resultado: ResultadoComparacion;
  criterio: CriterioAdjudicacion;
  onCerrar: () => void;
  onConfirmar: (justificacion: string) => Promise<void>;
}) {
  const [texto, setTexto] = useState("");
  const [guardando, setGuardando] = useState(false);

  // Misma regla que aplica el application service: apartarse de la
  // recomendación es legítimo, pero nunca en silencio. Se evalúa aquí para
  // exigir el texto ANTES de llamar al service y evitar el ida y vuelta.
  const exige = requiereJustificacion(resultado, oferta.proveedorId);

  const confirmar = async () => {
    if (exige && !texto.trim()) return;
    setGuardando(true);
    try {
      await onConfirmar(texto.trim());
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent style={{ background: "var(--bg-surface)", maxWidth: "min(520px, calc(100vw - 2rem))", maxHeight: "90dvh", overflowY: "auto" }}>
        <DialogHeader>
          <DialogTitle style={{ color: "var(--text-primary)" }}>
            Adjudicar a {oferta.proveedorNombre}
          </DialogTitle>
        </DialogHeader>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div
            style={{
              padding: 16,
              borderRadius: 8,
              background: "var(--bg-subtle)",
              border: "1px solid var(--border-subtle)",
              fontSize: 12,
              color: "var(--text-secondary)",
              lineHeight: 1.6,
            }}
          >
            <div>
              Total: <strong style={{ color: "var(--text-primary)" }}>{formatCLP(oferta.total)}</strong>
            </div>
            <div>Plazo: {oferta.plazoEntregaDias} días</div>
            <div>Criterio declarado: {CRITERIO_LABELS[criterio]}</div>
            {!oferta.completa && (
              <div style={{ color: COLOR_ALERTA, marginTop: 4.0 }}>
                No cotizó {oferta.itemsNoDisponibles} ítem(s): esas líneas quedan
                fuera de la OC y requieren una compra aparte.
              </div>
            )}
          </div>

          {exige ? (
            <div
              style={{
                padding: 16,
                borderRadius: 8,
                border: `1px solid ${COLOR_ALERTA}`,
                background: `color-mix(in srgb, ${COLOR_ALERTA} 10%, transparent)`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  color: COLOR_ALERTA,
                  fontSize: 12,
                  fontWeight: 700,
                  marginBottom: 8,
                }}
              >
                <AlertTriangle size={14} /> Te estás apartando de la recomendación
              </div>
              <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: "0 0 8px" }}>
                El sistema recomienda a{" "}
                <strong>{resultado.recomendada?.proveedorNombre}</strong>. Escribe
                el motivo de elegir a {oferta.proveedorNombre}: quedará registrado
                en la cotización y en la orden de compra generada.
              </p>
              <textarea aria-label="Ej: único proveedor con stock certificado para la partida…"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                rows={3}
                placeholder="Ej: único proveedor con stock certificado para la partida…"
                style={{ ...inputSt, resize: "vertical" }}
              />
            </div>
          ) : (
            <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: 0 }}>
              Es la oferta recomendada por el criterio seleccionado. Se guardará
              la justificación auto-generada de la comparación. La OC nace en
              borrador: adjudicar no aprueba el gasto.
            </p>
          )}

          <DialogFooter>
            <B2BButton type="button" onClick={onCerrar} style={btnSecSt}>
              Cancelar
            </B2BButton>
            <B2BButton
              type="button"
              onClick={confirmar}
              disabled={guardando || (exige && !texto.trim())}
              style={{
                ...btnPrimSt,
                opacity: guardando || (exige && !texto.trim()) ? 0.55 : 1,
                cursor: exige && !texto.trim() ? "not-allowed" : "pointer",
              }}
            >
              {guardando ? (
                <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} />
              ) : (
                <Gavel size={14} />
              )}
              {guardando ? "Adjudicando…" : "Adjudicar y generar OC"}
            </B2BButton>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Cuadro comparativo ────────────────────────────────────────────────────────

function KPI({
  label,
  valor,
  detalle,
  color,
}: {
  label: string;
  valor: string;
  detalle: string;
  color?: string;
}) {
  return (
    <div
      style={{
        flex: 1,
        minWidth: "min(180px, 100%)",
        padding: 16,
        borderRadius: 10,
        background: "var(--bg-elevated)",
        border: "1px solid var(--border-subtle)",
      }}
    >
      <div style={{ fontSize: 10, color: "var(--text-muted)", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase" }}>
        {label}
      </div>
      <div
        style={{
          fontSize: 20,
          fontWeight: 700,
          color: color ?? "var(--text-primary)",
          marginTop: 2.0,
          overflowWrap: "anywhere",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {valor}
      </div>
      <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2.0 }}>
        {detalle}
      </div>
    </div>
  );
}

function CuadroComparativo({
  cotizacion,
  resultado,
  criterio,
  onCambiarCriterio,
  puedeEscribir,
  onAdjudicar,
}: {
  cotizacion: Cotizacion;
  resultado: ResultadoComparacion;
  criterio: CriterioAdjudicacion;
  onCambiarCriterio: (c: CriterioAdjudicacion) => void;
  puedeEscribir: boolean;
  onAdjudicar: (oferta: OfertaEvaluada) => void;
}) {
  const competencia = hayCompetencia(cotizacion.ofertas);
  const adjudicada = cotizacion.estado === "ADJUDICADA";
  const cerrada = adjudicada || cotizacion.estado === "DESIERTA";
  const ofertaAdjudicada = adjudicada
    ? cotizacion.ofertas.find((o) => o.proveedorId === cotizacion.proveedorAdjudicadoId)
    : undefined;

  /** Cada fila del cuadro es un atributo; cada columna, un proveedor. */
  const filas: {
    label: string;
    valor: (o: OfertaEvaluada) => React.ReactNode;
  }[] = [
    {
      label: "Total ofertado (neto)",
      valor: (o) => (
        <strong style={{ fontSize: 13, color: "var(--text-primary)" }}>
          {formatCLP(o.total)}
        </strong>
      ),
    },
    { label: "Plazo de entrega", valor: (o) => `${o.plazoEntregaDias} días` },
    {
      label: "Evaluación histórica",
      valor: (o) => (o.sinCalificar ? "Sin calificar" : `${o.evaluacionProveedor.toFixed(1)} / 5`),
    },
    {
      label: "Puntaje ponderado",
      valor: (o) => (
        <span>
          <strong style={{ color: "var(--text-primary)" }}>{o.puntajeTotal}</strong>
          <span style={{ color: "var(--text-muted)" }}> / 100</span>
          <div style={{ fontSize: 10, color: "var(--text-muted)" }}>
            precio {o.puntajePrecio} · plazo {o.puntajePlazo} · eval{" "}
            {o.puntajeEvaluacion}
          </div>
        </span>
      ),
    },
    {
      label: "Sobrecosto vs. la mejor",
      valor: (o) =>
        o.sobrecostoVsMinimo === 0 ? (
          <span style={{ color: COLOR_OK }}>La más barata</span>
        ) : (
          <span style={{ color: COLOR_ALERTA }}>
            +{formatCLP(o.sobrecostoVsMinimo)}
          </span>
        ),
    },
    {
      label: "Días extra vs. la mejor",
      valor: (o) =>
        o.diasExtraVsMinimo === 0 ? (
          <span style={{ color: COLOR_OK }}>El más rápido</span>
        ) : (
          <span style={{ color: COLOR_ALERTA }}>+{o.diasExtraVsMinimo} días</span>
        ),
    },
    {
      label: "Cobertura de la solicitud",
      valor: (o) =>
        o.completa ? (
          <span style={{ color: COLOR_OK }}>Cotizó todo</span>
        ) : (
          <span style={{ color: COLOR_ERROR, fontWeight: 600 }}>
            Incompleta · {o.itemsNoDisponibles} ítem(s) sin cotizar
          </span>
        ),
    },
    {
      label: "Documento de respaldo",
      valor: (o) => {
        const oferta = cotizacion.ofertas.find(
          (of) => of.proveedorId === o.proveedorId,
        );
        return (
          <DocumentoOfertaLink
            url={oferta?.documentoUrl}
            nombre={oferta?.documentoNombre}
          />
        );
      },
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Criterio */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <Scale size={15} style={{ color: "var(--primary)" }} />
        <span style={{ ...labelSt, fontSize: 12 }}>Criterio de adjudicación</span>
        <select
          value={criterio}
          onChange={(e) => onCambiarCriterio(e.target.value as CriterioAdjudicacion)}
          style={{ ...inputSt, width: "auto", minWidth: "min(280px, 100%)", maxWidth: "100%" }}
        >
          {CRITERIOS.map((c) => (
            <option key={c} value={c}>
              {CRITERIO_LABELS[c]}
            </option>
          ))}
        </select>
        <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
          El ranking se recalcula al cambiarlo.
        </span>
      </div>

      {/* Advertencia de oferta única */}
      {!competencia && (
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 8,
            padding: 16,
            borderRadius: 8,
            color: COLOR_ALERTA,
            border: `1px solid ${COLOR_ALERTA}`,
            background: `color-mix(in srgb, ${COLOR_ALERTA} 10%, transparent)`,
            fontSize: 12,
          }}
        >
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1.0 }} />
          <span>
            <strong>Sin competencia.</strong> Se recibió una sola oferta válida:
            no se comparó nada. Se puede adjudicar igual, pero no hay evidencia
            de precio de mercado — considera reabrir la cotización invitando más
            proveedores.
          </span>
        </div>
      )}

      {/* KPIs */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <KPI
          label="Dispersión de precios"
          valor={formatCLP(resultado.dispersionPrecio)}
          detalle="Diferencia entre la oferta más cara y la más barata"
        />
        <KPI
          label="Ahorro vs. la más cara"
          valor={formatCLP(resultado.ahorroVsMasCara)}
          detalle="Lo que se ahorra siguiendo la recomendación"
          color={resultado.ahorroVsMasCara > 0 ? COLOR_OK : undefined}
        />
        <KPI
          label="Ofertas comparadas"
          valor={`${resultado.ranking.length} / ${cotizacion.proveedoresInvitados.length}`}
          detalle="Válidas recibidas sobre proveedores invitados"
        />
      </div>

      {/* Tabla comparativa: filas = atributos, columnas = proveedores */}
      <div style={{ overflowX: "auto", border: "1px solid var(--border-default)", borderRadius: 10 }}>
        <div className="overflow-x-auto">
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 520 }}>
            <thead>
              <tr>
                <th
                  style={{
                    ...celdaSt,
                    textAlign: "left",
                    background: "var(--bg-subtle)",
                    color: "var(--text-secondary)",
                    fontSize: 11,
                    minWidth: 190,
                  }}
                >
                  Concepto
                </th>
                {resultado.ranking.map((o, idx) => {
                  const esRecomendada =
                    resultado.recomendada?.proveedorId === o.proveedorId;
                  return (
                    <th
                      key={o.proveedorId}
                      style={{
                        ...celdaSt,
                        textAlign: "left",
                        minWidth: 190,
                        background: esRecomendada
                          ? `color-mix(in srgb, ${COLOR_OK} 12%, var(--bg-subtle))`
                          : "var(--bg-subtle)",
                        borderTop: esRecomendada ? `2px solid ${COLOR_OK}` : undefined,
                        borderLeft: esRecomendada ? `2px solid ${COLOR_OK}` : undefined,
                        borderRight: esRecomendada ? `2px solid ${COLOR_OK}` : undefined,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          fontSize: 13,
                          color: "var(--text-primary)",
                        }}
                      >
                        <span style={{ color: "var(--text-muted)", fontSize: 11 }}>
                          #{idx + 1}
                        </span>
                        {o.proveedorNombre}
                      </div>
                      <div style={{ display: "flex", gap: 8, marginTop: 4.0, flexWrap: "wrap" }}>
                        {esRecomendada && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 8,
                              fontSize: 10,
                              fontWeight: 700,
                              padding: "2.0px 8px",
                              borderRadius: 99,
                              color: COLOR_OK,
                              border: `1px solid ${COLOR_OK}`,
                              background: `color-mix(in srgb, ${COLOR_OK} 15%, transparent)`,
                            }}
                          >
                            <Trophy size={10} /> Recomendada
                          </span>
                        )}
                        {!o.completa && (
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              padding: "2.0px 8px",
                              borderRadius: 99,
                              color: COLOR_ERROR,
                              border: `1px solid ${COLOR_ERROR}`,
                              background: `color-mix(in srgb, ${COLOR_ERROR} 12%, transparent)`,
                            }}
                          >
                            Incompleta
                          </span>
                        )}
                        {cotizacion.proveedorAdjudicadoId === o.proveedorId && (
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              padding: "2.0px 8px",
                              borderRadius: 99,
                              color: "var(--primary)",
                              border: "1px solid var(--primary)",
                            }}
                          >
                            Adjudicada
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {filas.map((fila) => (
                <tr key={fila.label}>
                  <td
                    style={{
                      ...celdaSt,
                      color: "var(--text-secondary)",
                      background: "var(--bg-elevated)",
                      fontWeight: 600,
                    }}
                  >
                    {fila.label}
                  </td>
                  {resultado.ranking.map((o) => {
                    const esRecomendada =
                      resultado.recomendada?.proveedorId === o.proveedorId;
                    return (
                      <td
                        key={o.proveedorId}
                        style={{
                          ...celdaSt,
                          color: "var(--text-secondary)",
                          background: esRecomendada
                            ? `color-mix(in srgb, ${COLOR_OK} 7%, transparent)`
                            : "transparent",
                          borderLeft: esRecomendada ? `2px solid ${COLOR_OK}` : undefined,
                          borderRight: esRecomendada ? `2px solid ${COLOR_OK}` : undefined,
                        }}
                      >
                        {fila.valor(o)}
                      </td>
                    );
                  })}
                </tr>
              ))}
  
              {/* Acción por oferta */}
              <tr>
                <td
                  style={{
                    ...celdaSt,
                    color: "var(--text-secondary)",
                    background: "var(--bg-elevated)",
                    fontWeight: 600,
                    borderBottom: "none",
                  }}
                >
                  Decisión
                </td>
                {resultado.ranking.map((o) => {
                  const esRecomendada =
                    resultado.recomendada?.proveedorId === o.proveedorId;
                  return (
                    <td
                      key={o.proveedorId}
                      style={{
                        ...celdaSt,
                        borderBottom: "none",
                        background: esRecomendada
                          ? `color-mix(in srgb, ${COLOR_OK} 7%, transparent)`
                          : "transparent",
                        borderLeft: esRecomendada ? `2px solid ${COLOR_OK}` : undefined,
                        borderRight: esRecomendada ? `2px solid ${COLOR_OK}` : undefined,
                      }}
                    >
                      <B2BButton
                        type="button"
                        disabled={!puedeEscribir || cerrada}
                        onClick={() => onAdjudicar(o)}
                        style={{
                          ...(esRecomendada ? btnPrimSt : btnSecSt),
                          padding: "8px 8px",
                          fontSize: 12,
                          opacity: !puedeEscribir || cerrada ? 0.5 : 1,
                          cursor: !puedeEscribir || cerrada ? "not-allowed" : "pointer",
                        }}
                      >
                        <Gavel size={12} /> Adjudicar
                      </B2BButton>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Justificación auto-generada: es lo que hace auditable la decisión */}
      <div
        style={{
          padding: 16,
          borderRadius: 10,
          background: "var(--bg-subtle)",
          border: "1px solid var(--border-subtle)",
          borderLeftWidth: 3,
          borderLeftColor: "var(--primary)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 11,
            fontWeight: 700,
            color: "var(--text-secondary)",
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            marginBottom: 8,
          }}
        >
          <FileText size={13} /> Por qué se recomienda esta oferta
        </div>
        <p
          style={{
            fontSize: 13,
            color: "var(--text-primary)",
            margin: 0,
            lineHeight: 1.6,
          }}
        >
          {resultado.justificacion}
        </p>
      </div>

      {adjudicada && cotizacion.justificacionAdjudicacion && (
        <div
          style={{
            padding: 16,
            borderRadius: 10,
            border: `1px solid ${COLOR_OK}`,
            background: `color-mix(in srgb, ${COLOR_OK} 8%, transparent)`,
            fontSize: 12,
            color: "var(--text-secondary)",
          }}
        >
          <strong style={{ color: "var(--text-primary)" }}>
            Justificación registrada:
          </strong>{" "}
          {cotizacion.justificacionAdjudicacion}
        </div>
      )}

      {/* Detalle de la cotización adjudicada: el respaldo documental es lo
          primero que pide una auditoría, no solo la justificación escrita. */}
      {adjudicada && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            padding: "8px 16px",
            borderRadius: 8,
            background: "var(--bg-subtle)",
            border: "1px solid var(--border-subtle)",
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
            Documento de la oferta adjudicada
            {ofertaAdjudicada ? ` (${ofertaAdjudicada.proveedorNombre})` : ""}
          </span>
          <DocumentoOfertaLink
            url={ofertaAdjudicada?.documentoUrl}
            nombre={ofertaAdjudicada?.documentoNombre}
          />
        </div>
      )}
    </div>
  );
}

// ── Panel de una cotización expandida ────────────────────────────────────────

function PanelCotizacion({
  cotizacion,
  solicitud,
  comparar,
  puedeEscribir,
  onRegistrarOferta,
  onAdjudicar,
  onDeclararDesierta,
}: {
  cotizacion: Cotizacion;
  solicitud: SolicitudMaterial | undefined;
  comparar: (c: Cotizacion, criterio?: CriterioAdjudicacion) => ResultadoComparacion;
  puedeEscribir: boolean;
  onRegistrarOferta: () => void;
  onAdjudicar: (
    oferta: OfertaEvaluada,
    resultado: ResultadoComparacion,
    criterio: CriterioAdjudicacion,
  ) => void;
  onDeclararDesierta: () => void;
}) {
  // El criterio vive en el panel, no en la página: cada cotización se puede
  // estar mirando con un criterio distinto sin arrastrar el de la anterior.
  const [criterio, setCriterio] = useState<CriterioAdjudicacion>("ponderado");

  // `comparar` es puro y síncrono: se memoiza solo para no recalcular el
  // ranking en cada render de la lista.
  const resultado = useMemo(
    () => comparar(cotizacion, criterio),
    [comparar, cotizacion, criterio],
  );

  const puedeRecibirOfertas =
    cotizacion.estado === "ABIERTA" || cotizacion.estado === "EN_EVALUACION";

  return (
    <div
      style={{
        padding: "16px 16px",
        borderTop: "1px solid var(--border-subtle)",
        background: "var(--bg-surface)",
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <B2BButton
          type="button"
          onClick={onRegistrarOferta}
          disabled={!puedeEscribir || !puedeRecibirOfertas || !solicitud}
          style={{
            ...btnSecSt,
            opacity:
              !puedeEscribir || !puedeRecibirOfertas || !solicitud ? 0.5 : 1,
            cursor:
              !puedeEscribir || !puedeRecibirOfertas || !solicitud
                ? "not-allowed"
                : "pointer",
          }}
        >
          <Plus size={13} /> Registrar oferta
        </B2BButton>
        {puedeRecibirOfertas && (
          <B2BButton
            type="button"
            onClick={onDeclararDesierta}
            disabled={!puedeEscribir}
            title="Ninguna oferta sirve: devuelve la solicitud a Aprobada para cotizar de nuevo o comprar directo"
            style={{
              ...btnSecSt,
              color: "var(--status-error)",
              opacity: !puedeEscribir ? 0.5 : 1,
              cursor: !puedeEscribir ? "not-allowed" : "pointer",
            }}
          >
            Declarar desierta
          </B2BButton>
        )}
        {!solicitud && (
          <span style={{ fontSize: 11, color: COLOR_ALERTA }}>
            No se encontró la solicitud {cotizacion.solicitudNumero}: sin sus
            ítems no se puede registrar una oferta ni adjudicar.
          </span>
        )}
      </div>

      {cotizacion.ofertas.length === 0 ? (
        <div
          style={{
            textAlign: "center",
            padding: "32px 16px",
            color: "var(--text-muted)",
            fontSize: 13,
            border: "1px dashed var(--border-default)",
            borderRadius: 10,
          }}
        >
          Aún no se recibe ninguna oferta de los{" "}
          {cotizacion.proveedoresInvitados.length} proveedores invitados. El
          cuadro comparativo aparece con la primera oferta registrada.
        </div>
      ) : (
        <CuadroComparativo
          cotizacion={cotizacion}
          resultado={resultado}
          criterio={criterio}
          onCambiarCriterio={setCriterio}
          puedeEscribir={puedeEscribir && !!solicitud}
          onAdjudicar={(oferta) => onAdjudicar(oferta, resultado, criterio)}
        />
      )}
    </div>
  );
}

// ── Página ────────────────────────────────────────────────────────────────────

export default function CotizacionesPage() {
  const router = useRouter();
  const {
    cotizaciones,
    loading,
    error,
    abrir,
    registrarOferta,
    comparar,
    adjudicar,
    declararDesierta,
    filtrar,
  } = useCotizaciones();
  const { solicitudes, recargar: recargarSolicitudes } = useSolicitudes();
  const { proveedores } = useProveedores();
  const { canWrite } = usePermissions();

  const puedeEscribir = canWrite("abastecimiento");

  const [filtroEstado, setFiltroEstado] = useState<EstadoCotizacion | "">("");
  const [expandidaId, setExpandidaId] = useState<string | null>(null);
  const [modalNueva, setModalNueva] = useState(false);
  const [ofertaPara, setOfertaPara] = useState<Cotizacion | null>(null);
  const [adjudicacion, setAdjudicacion] = useState<{
    cotizacion: Cotizacion;
    oferta: OfertaEvaluada;
    resultado: ResultadoComparacion;
    criterio: CriterioAdjudicacion;
  } | null>(null);
  const [cotizacionDesierta, setCotizacionDesierta] = useState<Cotizacion | null>(null);
  const [declarandoDesierta, setDeclarandoDesierta] = useState(false);

  const proveedoresPorId = useMemo(
    () =>
      new Map<string, Proveedor>(
        proveedores.map((p) => [p.id, p] as [string, Proveedor]),
      ),
    [proveedores],
  );
  const proveedoresActivos = useMemo(
    () => proveedores.filter((p) => p.estado === "activo"),
    [proveedores],
  );
  const solicitudesAprobadas = useMemo(
    () => solicitudes.filter((s) => s.estado === "APROBADA"),
    [solicitudes],
  );
  const solicitudDe = (c: Cotizacion) =>
    solicitudes.find((s) => s.id === c.solicitudId);

  const cambiarFiltro = (v: EstadoCotizacion | "") => {
    setFiltroEstado(v);
    filtrar(v ? { estado: v } : {});
  };

  const handleAbrir = async (
    solicitud: SolicitudMaterial,
    invitados: string[],
    cierraEn: Date | null,
  ) => {
    try {
      await abrir(solicitud, invitados, cierraEn);
      // La solicitud pasa a EN_COTIZACION dentro del service: hay que recargar
      // su lista para que deje de aparecer como cotizable.
      recargarSolicitudes();
      setModalNueva(false);
      toast.success(`Cotización abierta con ${invitados.length} proveedor(es) invitado(s).`);
    } catch (e) {
      toast.error(mensajeErrorUsuario(e));
    }
  };

  const handleRegistrarOferta = async (
    cotizacion: Cotizacion,
    proveedor: { id: string; nombre: string; evaluacion: number },
    datos: {
      plazoEntregaDias: number;
      condicionesPago: string;
      validezDias?: number;
      observaciones?: string;
      items: ItemOferta[];
      documentoUrl?: string;
      documentoNombre?: string;
    },
  ) => {
    try {
      // El `total` se omite a propósito: lo recalcula el service desde las
      // líneas (un total que no cuadra invalidaría toda la comparación).
      await registrarOferta(cotizacion, {
        proveedorId: proveedor.id,
        proveedorNombre: proveedor.nombre,
        evaluacionProveedor: proveedor.evaluacion,
        recibidaEn: new Date(),
        ...datos,
      });
      setOfertaPara(null);
      toast.success(`Oferta de ${proveedor.nombre} registrada.`);
    } catch (e) {
      toast.error(mensajeErrorUsuario(e));
    }
  };

  const handleDeclararDesierta = (cotizacion: Cotizacion) => {
    setCotizacionDesierta(cotizacion);
  };

  const confirmarDeclararDesierta = async () => {
    if (!cotizacionDesierta) return;
    setDeclarandoDesierta(true);
    try {
      await declararDesierta(cotizacionDesierta, cotizacionDesierta.solicitudId || null);
      recargarSolicitudes();
      toast.success(`Cotización ${cotizacionDesierta.numero} declarada desierta.`);
      setCotizacionDesierta(null);
    } catch (e) {
      toast.error(mensajeErrorUsuario(e));
    } finally {
      setDeclarandoDesierta(false);
    }
  };

  const handleAdjudicar = async (justificacion: string) => {
    if (!adjudicacion) return;
    const { cotizacion, oferta, criterio } = adjudicacion;
    const solicitud = solicitudDe(cotizacion);
    if (!solicitud) {
      toast.error(
        `No se encontró la solicitud ${cotizacion.solicitudNumero}: no se puede generar la OC.`,
      );
      return;
    }
    try {
      const ocId = await adjudicar(
        cotizacion,
        solicitud,
        oferta.proveedorId,
        criterio,
        justificacion || undefined,
      );
      recargarSolicitudes();
      setAdjudicacion(null);
      // `adjudicar` devuelve el id del documento de la OC (el correlativo
      // OC-2026-XXXX lo asigna el repositorio al crearla), así que el toast
      // ofrece el salto al listado en lugar de mostrar un número que no tenemos.
      toast.success(
        `Adjudicada a ${oferta.proveedorNombre}. Orden de compra generada en borrador (ref. ${ocId}).`,
        {
          action: {
            label: "Ver órdenes de compra",
            onClick: () => router.push("/dashboard/abastecimiento/ordenes-compra"),
          },
        },
      );
    } catch (e) {
      // El service lanza con el mensaje ya redactado cuando falta la
      // justificación al apartarse de la recomendación: se muestra tal cual.
      toast.error(mensajeErrorUsuario(e));
    }
  };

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
      <BackLink href="/dashboard/abastecimiento" label="Volver a Abastecimiento" />

      <EncabezadoPagina
        className="!mb-0"
        seccion="Abastecimiento"
        icono={Scale}
        titulo="Cotizaciones"
        descripcion={
          <>
            {cotizaciones.length} {cotizaciones.length === 1 ? "cotización" : "cotizaciones"} · comparación de ofertas y
            adjudicación auditable
          </>
        }
        acciones={
          <>
            <select
              value={filtroEstado}
              onChange={(e) => cambiarFiltro(e.target.value as EstadoCotizacion | "")}
              aria-label="Filtrar por estado"
              style={{ ...inputSt, width: "auto", maxWidth: "100%" }}
            >
              <option value="">Todos los estados</option>
              {ESTADOS.map((e) => (
                <option key={e} value={e}>
                  {ESTADO_COTIZACION_LABELS[e]}
                </option>
              ))}
            </select>
            <B2BButton
              onClick={() => setModalNueva(true)}
              disabled={!puedeEscribir}
              style={{
                ...btnPrimSt,
                opacity: puedeEscribir ? 1 : 0.5,
                cursor: puedeEscribir ? "pointer" : "not-allowed",
              }}
            >
              <Plus size={14} aria-hidden /> Nueva cotización
            </B2BButton>
          </>
        }
      />

      {error && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: 16,
            borderRadius: 8,
            color: COLOR_ERROR,
            border: `1px solid ${COLOR_ERROR}`,
            background: `color-mix(in srgb, ${COLOR_ERROR} 8%, transparent)`,
            fontSize: 13,
          }}
        >
          <AlertCircle size={14} /> {error}
        </div>
      )}

      {/* Listado */}
      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 64 }}>
          <Loader2
            size={24}
            style={{ color: "var(--primary)", animation: "spin 1s linear infinite" }}
          />
        </div>
      ) : cotizaciones.length === 0 ? (
        <div style={{ textAlign: "center", padding: "64px 24px" }}>
          <PackageSearch
            size={40}
            style={{ color: "var(--text-muted)", margin: "0 auto 16px", display: "block" }}
          />
          <p style={{ color: "var(--text-muted)", fontSize: 14, margin: "0 0 8px" }}>
            {filtroEstado
              ? "No hay cotizaciones en ese estado"
              : "Todavía no se ha abierto ninguna cotización"}
          </p>
          <p style={{ color: "var(--text-muted)", fontSize: 12, margin: "0 0 16px" }}>
            Una cotización se abre desde una solicitud de materiales aprobada.
          </p>
          {puedeEscribir && (
            <B2BButton onClick={() => setModalNueva(true)} style={btnPrimSt}>
              <Plus size={14} /> Abrir la primera
            </B2BButton>
          )}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {cotizaciones.map((cot) => {
            const expandida = expandidaId === cot.id;
            const nOfertas = cot.ofertas.length;
            const nInvitados = cot.proveedoresInvitados.length;
            return (
              <div key={cot.id} style={cardSt}>
                <div
                  onClick={() => setExpandidaId(expandida ? null : cot.id)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 16,
                    padding: "16px 16px",
                    cursor: "pointer",
                  }}
                >
                  <span style={{ color: "var(--text-muted)", flexShrink: 0 }}>
                    {expandida ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </span>

                  <div style={{ flex: "1 1 160px", minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color: "var(--text-primary)",
                        fontFamily: "var(--font-mono)",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {cot.numero}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                      Solicitud {cot.solicitudNumero}
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 12,
                      color:
                        nOfertas === 0 ? "var(--text-muted)" : "var(--text-secondary)",
                      flexShrink: 0,
                    }}
                  >
                    <Users size={13} />
                    {nOfertas} / {nInvitados} ofertas
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 12,
                      color: "var(--text-secondary)",
                      flexShrink: 0,
                      minWidth: 150,
                    }}
                  >
                    <CalendarClock size={13} />
                    {formatFecha(cot.cierraEn)}
                  </div>

                  <EstadoBadge estado={cot.estado} />
                </div>

                {expandida && (
                  <PanelCotizacion
                    cotizacion={cot}
                    solicitud={solicitudDe(cot)}
                    comparar={comparar}
                    puedeEscribir={puedeEscribir}
                    onRegistrarOferta={() => setOfertaPara(cot)}
                    onDeclararDesierta={() => handleDeclararDesierta(cot)}
                    onAdjudicar={(oferta, resultado, criterio) =>
                      setAdjudicacion({ cotizacion: cot, oferta, resultado, criterio })
                    }
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {modalNueva && (
        <ModalNuevaCotizacion
          solicitudesAprobadas={solicitudesAprobadas}
          proveedoresActivos={proveedoresActivos}
          onCerrar={() => setModalNueva(false)}
          onAbrir={handleAbrir}
        />
      )}

      {ofertaPara && solicitudDe(ofertaPara) && (
        <ModalRegistrarOferta
          cotizacion={ofertaPara}
          solicitud={solicitudDe(ofertaPara) as SolicitudMaterial}
          proveedoresPorId={proveedoresPorId}
          onCerrar={() => setOfertaPara(null)}
          onRegistrar={(proveedor, datos) =>
            handleRegistrarOferta(ofertaPara, proveedor, datos)
          }
        />
      )}

      {adjudicacion && (
        <ModalAdjudicar
          oferta={adjudicacion.oferta}
          resultado={adjudicacion.resultado}
          criterio={adjudicacion.criterio}
          onCerrar={() => setAdjudicacion(null)}
          onConfirmar={handleAdjudicar}
        />
      )}

      <B2BConfirmModal
        abierto={cotizacionDesierta !== null}
        onCerrar={() => setCotizacionDesierta(null)}
        onConfirmar={confirmarDeclararDesierta}
        titulo="Declarar cotización desierta"
        mensaje={
          cotizacionDesierta
            ? `¿Declarar desierta la cotización ${cotizacionDesierta.numero}? La solicitud ${cotizacionDesierta.solicitudNumero} vuelve a "Aprobada".`
            : ""
        }
        textoConfirmar="Declarar desierta"
        cargando={declarandoDesierta}
      />

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
