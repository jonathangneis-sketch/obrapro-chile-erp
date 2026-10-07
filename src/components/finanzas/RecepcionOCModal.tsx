"use client";

/**
 * RecepcionOCModal — Recepción conforme de una Orden de Compra
 *
 * Llama a `procesarRecepcionOCAction` (Server Action, Admin SDK, una sola
 * transacción): sube el stock, registra el movimiento de auditoría, libera el
 * COMPROMETIDO e imputa el INCURRIDO en el Cost Ledger, acumula lo recibido
 * por ítem, cierra la OC solo si quedó completa y genera la cuenta por pagar
 * provisoria.
 *
 * Historial: hasta oct-2026 este modal usaba una copia legada del repositorio
 * de bodega (writeBatch desde el cliente) que marcaba la OC RECEPCIONADA
 * incondicionalmente y NO escribía en el Cost Ledger. Además proponía como
 * cantidad la TOTAL pedida en vez de la PENDIENTE, así que la segunda
 * recepción parcial de una OC siempre fallaba.
 *
 * La recepción conforme es el hecho que dispara el plazo legal de pago a
 * proveedores (Ley 21.131 / 21.217). Permite recepción PARCIAL.
 */

import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PackageCheck, X, Loader2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { procesarRecepcionOCAction } from "@/app/actions/bodegaActions";
import { useAuth } from "@/contexts/AuthContext";
import { pendienteDeItem } from "@/lib/domain/abastecimiento/recepcionOC";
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
  responsableNombre,
  onClose,
  onRecibida,
}: Props) {
  const { user } = useAuth();
  // Cantidades recibidas por id de ítem. Se inicializan al abrir con lo
  // PENDIENTE (pedido − ya recibido), que es el caso más frecuente: llega el
  // saldo completo.
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [observacion, setObservacion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [tocado, setTocado] = useState(false);

  // Cada vez que se abre otra OC se parte de cero (el componente queda
  // montado y arrastraba cantidades de la OC anterior).
  const ocId = oc?.id;
  useEffect(() => {
    setCantidades({});
    setObservacion("");
    setTocado(false);
    setGuardando(false);
  }, [ocId]);

  // Solo se listan las líneas que aún tienen saldo por recibir.
  const items = useMemo(
    () => (oc?.items ?? []).filter((it) => pendienteDeItem(it) > 0),
    [oc],
  );

  // Valor efectivo: si el usuario no tocó nada, se asume el saldo completo.
  const cantidadDe = (itemId: string, pendiente: number) =>
    tocado ? (cantidades[itemId] ?? 0) : pendiente;

  const totalRecibido = items.reduce(
    (s, it) => s + cantidadDe(it.id, pendienteDeItem(it)),
    0,
  );
  const hayExceso = items.some(
    (it) => cantidadDe(it.id, pendienteDeItem(it)) > pendienteDeItem(it),
  );
  const puedeGuardar = totalRecibido > 0 && !hayExceso && !guardando;

  const setCantidad = (itemId: string, valor: number) => {
    if (!tocado) {
      // Primer toque: materializar todas las cantidades por defecto para no
      // perder las de los ítems que el usuario no editó.
      const base: Record<string, number> = {};
      for (const it of items) base[it.id] = pendienteDeItem(it);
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
      const idToken = await user?.getIdToken();
      if (!idToken) throw new Error("Sesión expirada: vuelve a iniciar sesión.");

      const itemsRecepcion: ItemRecepcion[] = items
        .map((it) => ({
          itemOCId: it.id,
          recursoId: it.recursoId,
          recursoCodigo: it.recursoCodigo,
          descripcion: it.descripcion,
          unidad: it.unidad,
          cantidadPedida: it.cantidad,
          cantidadRecibida: cantidadDe(it.id, pendienteDeItem(it)),
        }))
        .filter((it) => it.cantidadRecibida > 0);

      // El responsable real lo toma la action del token verificado; el nombre
      // es solo la etiqueta legible del movimiento.
      const resultado = await procesarRecepcionOCAction(idToken, oc.proyectoId, {
        ocId: oc.id,
        ocNumero: oc.numero,
        proyectoId: oc.proyectoId,
        items: itemsRecepcion,
        observacion: observacion.trim() || undefined,
        responsableUid: user?.uid ?? "",
        responsableNombre,
      });

      toast.success(
        `Recepción registrada: ${itemsRecepcion.length} ítem(s) ingresaron a bodega.`,
      );
      // Lo que NO se imputó al presupuesto se informa: antes era silencioso.
      for (const aviso of resultado.advertencias.slice(0, 3)) {
        toast.warning(aviso);
      }
      onRecibida();
      onClose();
    } catch (e) {
      console.error("[RecepcionOCModal] error al recibir OC:", e);
      toast.error(
        e instanceof Error && e.message
          ? `No se pudo registrar la recepción: ${e.message}`
          : "No se pudo registrar la recepción. El stock no fue modificado.",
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
            background: "color-mix(in srgb, var(--ink) 50%, transparent)",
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
              maxHeight: "88dvh",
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
              <PackageCheck size={16} style={{ color: "var(--primary)", flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: "var(--text-primary)",
                  }}
                >
                  Recepción conforme · {oc.numero}
                </div>
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                  {oc.proveedorNombre} · el material ingresa a bodega y el costo
                  se imputa a las partidas
                </div>
              </div>
              <button
                onClick={onClose}
                aria-label="Cerrar"
                className="h-9 w-9 shrink-0 flex items-center justify-center"
                style={{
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
                  gridTemplateColumns: "minmax(0, 1fr) 70px 90px",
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
                <div style={{ textAlign: "right" }}>Pendiente</div>
                <div style={{ textAlign: "right" }}>Recibido</div>
              </div>

              {items.length === 0 && (
                <div
                  style={{
                    padding: "18px 0",
                    fontSize: 12,
                    color: "var(--text-muted)",
                  }}
                >
                  Todas las líneas de esta OC ya fueron recibidas.
                </div>
              )}

              {items.map((it) => {
                const pendiente = pendienteDeItem(it);
                const recibido = cantidadDe(it.id, pendiente);
                const excede = recibido > pendiente;
                const parcial = recibido > 0 && recibido < pendiente;
                return (
                  <div
                    key={it.id}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "minmax(0, 1fr) 70px 90px",
                      gap: 10,
                      alignItems: "center",
                      padding: "9px 0",
                      borderBottom: "1px solid var(--border-subtle)",
                    }}
                  >
                    <div style={{ minWidth: 0, overflowWrap: "anywhere" }}>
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
                        {it.unidad} · pedido {it.cantidad}
                        {it.cantidadRecibidaAcumulada
                          ? ` · ya recibido ${it.cantidadRecibidaAcumulada}`
                          : ""}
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
                      {pendiente}
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={pendiente}
                      value={recibido}
                      onChange={(e) =>
                        setCantidad(it.id, Math.max(0, Number(e.target.value)))
                      }
                      style={{
                        ...inputStyle,
                        borderColor: excede
                          ? "var(--status-error)"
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
                      color: "var(--status-error)",
                      flexShrink: 0,
                      marginTop: 1,
                    }}
                  />
                  <span
                    style={{ fontSize: 11, color: "var(--text-secondary)" }}
                  >
                    No se puede recibir más de lo pendiente. Si llegó material
                    adicional, emite una orden de compra nueva — así el costo
                    extra queda con respaldo.
                  </span>
                </div>
              )}
              <div
                style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "flex-end" }}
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
