"use client";

/**
 * RecepcionOCModal — Recepción conforme de una Orden de Compra
 *
 * ── Por qué existe (07-ago-2026) ──────────────────────────────────────────────
 * El último eslabón del circuito del dinero estaba abierto. Todo el motor de
 * recepción ya existía y era correcto (`bodegaRepository.procesarRecepcionOC`:
 * writeBatch atómico que sube stock, registra movimientos de auditoría y marca
 * la OC como RECEPCIONADA), con su servicio y su hook — pero NINGUNA pantalla
 * lo llamaba.
 *
 * Lo que sí hacía la UI era peor que no hacer nada: el botón "Recepcionada" de
 * la lista de OC llamaba a `actualizarEstado(oc.id, "RECEPCIONADA")`, que
 * cambia únicamente el string del estado. Es decir, la OC quedaba marcada como
 * recibida, pero el material NUNCA entraba a bodega y el costo nunca se
 * imputaba. Stock y contabilidad quedaban desincronizados en silencio, y la OC
 * ya no permitía reintentarlo (RECEPCIONADA es un estado terminal).
 *
 * ── Por qué importa más de lo que parece ──────────────────────────────────────
 * La recepción conforme no es un trámite interno: es el hecho que en Chile
 * dispara el plazo legal de pago a proveedores (Ley 21.131 y su modificación
 * por la Ley 21.217 — el plazo corre desde la recepción de la factura habiendo
 * recepción conforme). Sin registrarla, la constructora no puede sostener ni
 * sus plazos ni sus reclamos.
 *
 * Permite recepción PARCIAL: en obra rara vez llega el 100 % del pedido en un
 * solo camión.
 */

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PackageCheck, X, Loader2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { recibirOC } from "@/lib/services/bodegaService";
import type { OrdenCompra } from "@/types/abastecimiento";
import type { ItemRecepcion } from "@/types/bodega";

interface Props {
  oc: OrdenCompra | null;
  organizationId: string;
  responsableUid: string;
  responsableNombre: string;
  onClose: () => void;
  /** Se invoca tras una recepción exitosa para que la lista se recargue. */
  onRecibida: () => void;
}

export default function RecepcionOCModal({
  oc,
  organizationId,
  responsableUid,
  responsableNombre,
  onClose,
  onRecibida,
}: Props) {
  // Cantidades recibidas por id de ítem. Se inicializan al abrir con lo pedido,
  // que es el caso más frecuente: llegó todo.
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [observacion, setObservacion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [tocado, setTocado] = useState(false);

  const items = useMemo(() => oc?.items ?? [], [oc]);

  // Valor efectivo: si el usuario no tocó nada, se asume el pedido completo.
  const cantidadDe = (itemId: string, pedida: number) =>
    tocado ? (cantidades[itemId] ?? 0) : pedida;

  const totalRecibido = items.reduce(
    (s, it) => s + cantidadDe(it.id, it.cantidad),
    0,
  );
  const hayExceso = items.some(
    (it) => cantidadDe(it.id, it.cantidad) > it.cantidad,
  );
  const puedeGuardar = totalRecibido > 0 && !hayExceso && !guardando;

  const setCantidad = (itemId: string, valor: number) => {
    if (!tocado) {
      // Primer toque: materializar todas las cantidades por defecto para no
      // perder las de los ítems que el usuario no editó.
      const base: Record<string, number> = {};
      for (const it of items) base[it.id] = it.cantidad;
      base[itemId] = valor;
      setCantidades(base);
      setTocado(true);
      return;
    }
    setCantidades((prev) => ({ ...prev, [itemId]: valor }));
  };

  const confirmar = async () => {
    if (!oc || !puedeGuardar) return;
    setGuardando(true);
    try {
      const itemsRecepcion: ItemRecepcion[] = items
        .map((it) => ({
          itemOCId: it.id,
          recursoId: it.recursoId,
          recursoCodigo: it.recursoCodigo,
          descripcion: it.descripcion,
          unidad: it.unidad,
          cantidadPedida: it.cantidad,
          cantidadRecibida: cantidadDe(it.id, it.cantidad),
        }))
        .filter((it) => it.cantidadRecibida > 0);

      await recibirOC(
        oc.proyectoId,
        {
          ocId: oc.id,
          ocNumero: oc.numero,
          proyectoId: oc.proyectoId,
          items: itemsRecepcion,
          observacion: observacion.trim() || undefined,
          responsableUid,
          responsableNombre,
        },
        organizationId,
      );

      toast.success(
        `Recepción registrada: ${itemsRecepcion.length} ítem(s) ingresaron a bodega.`,
      );
      onRecibida();
      onClose();
    } catch (e) {
      console.error("[RecepcionOCModal] error al recibir OC:", e);
      toast.error(
        "No se pudo registrar la recepción. El stock no fue modificado.",
      );
    } finally {
      setGuardando(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: 90,
    padding: "5px 8px",
    fontSize: 12,
    textAlign: "right",
    fontFamily: "var(--font-mono, monospace)",
    background: "var(--bg-base)",
    color: "var(--text-primary)",
    border: "1px solid var(--border-default)",
    borderRadius: 6,
  };

  return (
    <AnimatePresence>
      {oc && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.1 }}
          onClick={onClose}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            zIndex: 60,
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.175 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 660,
              maxHeight: "88vh",
              display: "flex",
              flexDirection: "column",
              background: "var(--bg-surface)",
              border: "1px solid var(--border-default)",
              borderRadius: 14,
              overflow: "hidden",
            }}
          >
            {/* Cabecera */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "14px 18px",
                borderBottom: "1px solid var(--border-subtle)",
              }}
            >
              <PackageCheck size={16} style={{ color: "var(--primary)" }} />
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: "var(--text-primary)",
                  }}
                >
                  Recepción conforme · {oc.numero}
                </div>
                <div style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                  {oc.proveedorNombre} · el material ingresa a bodega y el costo
                  se imputa a las partidas
                </div>
              </div>
              <button
                onClick={onClose}
                aria-label="Cerrar"
                style={{
                  padding: 5,
                  borderRadius: 6,
                  border: "1px solid var(--border-default)",
                  background: "var(--bg-elevated)",
                  color: "var(--text-muted)",
                  cursor: "pointer",
                }}
              >
                <X size={13} />
              </button>
            </div>

            {/* Ítems */}
            <div style={{ overflowY: "auto", padding: "10px 18px" }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 70px 90px",
                  gap: 10,
                  padding: "6px 0",
                  fontSize: 9.5,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: "var(--text-muted)",
                  borderBottom: "1px solid var(--border-subtle)",
                }}
              >
                <div>Descripción</div>
                <div style={{ textAlign: "right" }}>Pedido</div>
                <div style={{ textAlign: "right" }}>Recibido</div>
              </div>

              {items.map((it) => {
                const recibido = cantidadDe(it.id, it.cantidad);
                const excede = recibido > it.cantidad;
                const parcial = recibido > 0 && recibido < it.cantidad;
                return (
                  <div
                    key={it.id}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 70px 90px",
                      gap: 10,
                      alignItems: "center",
                      padding: "9px 0",
                      borderBottom: "1px solid var(--border-subtle)",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--text-primary)",
                          fontWeight: 500,
                        }}
                      >
                        {it.descripcion}
                      </div>
                      <div
                        style={{ fontSize: 9.5, color: "var(--text-muted)" }}
                      >
                        {it.unidad}
                        {it.partidaId ? " · imputa a partida" : " · sin partida"}
                        {parcial ? " · recepción parcial" : ""}
                      </div>
                    </div>
                    <div
                      style={{
                        textAlign: "right",
                        fontSize: 12,
                        fontFamily: "var(--font-mono, monospace)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      {it.cantidad}
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={it.cantidad}
                      value={recibido}
                      onChange={(e) =>
                        setCantidad(it.id, Math.max(0, Number(e.target.value)))
                      }
                      style={{
                        ...inputStyle,
                        borderColor: excede
                          ? "var(--danger, #D64545)"
                          : "var(--border-default)",
                      }}
                    />
                  </div>
                );
              })}

              <div style={{ marginTop: 12 }}>
                <label
                  style={{
                    fontSize: 9.5,
                    color: "var(--text-muted)",
                    display: "block",
                    marginBottom: 4,
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    fontWeight: 700,
                  }}
                >
                  Observación (guía de despacho, diferencias, daños)
                </label>
                <input
                  value={observacion}
                  onChange={(e) => setObservacion(e.target.value)}
                  placeholder="Ej: Guía 12345. Faltan 2 sacos por rotura."
                  style={{
                    ...inputStyle,
                    width: "100%",
                    textAlign: "left",
                    fontFamily: "var(--font-sans, sans-serif)",
                  }}
                />
              </div>
            </div>

            {/* Pie */}
            <div
              style={{
                borderTop: "1px solid var(--border-subtle)",
                padding: "12px 18px",
                background: "var(--bg-elevated)",
              }}
            >
              {hayExceso && (
                <div
                  style={{
                    display: "flex",
                    gap: 7,
                    alignItems: "flex-start",
                    marginBottom: 10,
                  }}
                >
                  <AlertTriangle
                    size={13}
                    style={{
                      color: "var(--danger, #D64545)",
                      flexShrink: 0,
                      marginTop: 1,
                    }}
                  />
                  <span
                    style={{ fontSize: 10.5, color: "var(--text-secondary)" }}
                  >
                    No se puede recibir más de lo pedido. Si llegó material
                    adicional, emite una orden de compra nueva — así el costo
                    extra queda con respaldo.
                  </span>
                </div>
              )}
              <div
                style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}
              >
                <button
                  onClick={onClose}
                  disabled={guardando}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 8,
                    fontSize: 11,
                    fontWeight: 700,
                    border: "1px solid var(--border-default)",
                    background: "var(--bg-surface)",
                    color: "var(--text-secondary)",
                    cursor: guardando ? "not-allowed" : "pointer",
                  }}
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmar}
                  disabled={!puedeGuardar}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 7,
                    padding: "8px 16px",
                    borderRadius: 8,
                    fontSize: 11,
                    fontWeight: 700,
                    border: "none",
                    background: puedeGuardar
                      ? "var(--primary)"
                      : "var(--bg-surface)",
                    color: puedeGuardar ? "var(--text-inverse)" : "var(--text-muted)",
                    cursor: puedeGuardar ? "pointer" : "not-allowed",
                  }}
                >
                  {guardando ? (
                    <>
                      <Loader2 size={13} className="animate-spin" /> Registrando…
                    </>
                  ) : (
                    <>
                      <PackageCheck size={13} /> Confirmar recepción
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
