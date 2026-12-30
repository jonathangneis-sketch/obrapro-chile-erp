"use client";

/**
 * RecepcionOCModal — Recepción conforme de una Orden de Compra
 *
 * Llama a `procesarRecepcionOCAction` (Server Action, Admin SDK, una sola
 * transacción): sube el stock, registra el movimiento de auditoría, libera el
 * COMPROMETIDO e imputa el INCURRIDO en el Cost Ledger, acumula lo recibido
 * por ítem, cierra la OC solo si quedó completa, genera la cuenta por pagar
 * provisoria y deja el registro `recepciones_oc` (guía, foto y novedades).
 *
 * Reglas (oct-2026):
 *  - Nunca se acepta más de lo pendiente. Lo que llegó de más se declara como
 *    EXCEDENTE con justificación: no entra a stock ni al costo; Compras decide.
 *  - Lo que llegó dañado o no corresponde se declara como RECHAZO con motivo:
 *    no entra; la línea sigue pendiente para que el proveedor reponga.
 *  - Con novedades, el folio de la guía de despacho es obligatorio.
 *  - Foto de la guía opcional, desde la cámara del teléfono.
 *
 * La recepción conforme es el hecho que dispara el plazo legal de pago a
 * proveedores (Ley 21.131 / 21.217). Permite recepción PARCIAL.
 */

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Camera, PackageCheck } from "lucide-react";
import { toast } from "sonner";
import { procesarRecepcionOCAction } from "@/app/actions/bodegaActions";
import { useAuth } from "@/contexts/AuthContext";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BModal } from "@/components/b2b/B2BModal";
import { pendienteDeItem } from "@/lib/domain/abastecimiento/recepcionOC";
import {
  MOTIVOS_RECHAZO,
  analizarNovedadesRecepcion,
  excedentesSinCompletar,
  normalizarFolioGuia,
  type NovedadLineaEntrada,
} from "@/lib/domain/abastecimiento/novedadesRecepcion";
import { uploadGuiaRecepcionFoto } from "@/lib/services/storageService";
import { fechaISOChile } from "@/lib/utils/fechaChile";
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

const CAMPO =
  "border border-[var(--border-default)] bg-[var(--bg-base)] px-2 py-1.5 text-[12px] text-[var(--text-primary)]";
const ROTULO = "mb-1 block text-[9.5px] font-bold uppercase tracking-[0.08em] text-[var(--text-muted)]";

export default function RecepcionOCModal({
  oc,
  organizationId,
  responsableNombre,
  onClose,
  onRecibida,
}: Props) {
  const { user } = useAuth();
  // Cantidades recibidas por ítem. Si no se tocan, se asume el saldo completo.
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [tocado, setTocado] = useState(false);
  const [novedades, setNovedades] = useState<Record<string, NovedadLineaEntrada>>({});
  const [abiertas, setAbiertas] = useState<Record<string, boolean>>({});
  const [folio, setFolio] = useState("");
  const [foto, setFoto] = useState<File | null>(null);
  const [observacion, setObservacion] = useState("");
  const [guardando, setGuardando] = useState(false);

  // Cada vez que se abre otra OC se parte de cero.
  const ocId = oc?.id;
  useEffect(() => {
    setCantidades({});
    setTocado(false);
    setNovedades({});
    setAbiertas({});
    setFolio("");
    setFoto(null);
    setObservacion("");
    setGuardando(false);
  }, [ocId]);

  const items = useMemo(
    () => (oc?.items ?? []).filter((it) => pendienteDeItem(it) > 0),
    [oc],
  );

  const cantidadDe = (itemId: string, pendiente: number) =>
    tocado ? (cantidades[itemId] ?? 0) : pendiente;

  const setCantidad = (itemId: string, valor: number) => {
    if (!tocado) {
      const base: Record<string, number> = {};
      for (const it of items) base[it.id] = pendienteDeItem(it);
      base[itemId] = valor;
      setCantidades(base);
      setTocado(true);
      return;
    }
    setCantidades((prev) => ({ ...prev, [itemId]: valor }));
  };

  const setNovedad = (itemId: string, cambio: Partial<NovedadLineaEntrada>) =>
    setNovedades((prev) => ({ ...prev, [itemId]: { ...prev[itemId], itemOCId: itemId, ...cambio } }));

  // Validación en vivo con la MISMA función que usa el servidor.
  const folioNormal = normalizarFolioGuia(folio);
  const analisis = useMemo(
    () => analizarNovedadesRecepcion(oc?.items ?? [], Object.values(novedades), folioNormal),
    [oc, novedades, folioNormal],
  );
  const recibidoPorItem = new Map(items.map((it) => [it.id, cantidadDe(it.id, pendienteDeItem(it))]));
  const sinCompletar = excedentesSinCompletar(items, recibidoPorItem, analisis.novedades);
  const totalRecibido = [...recibidoPorItem.values()].reduce((s, v) => s + v, 0);
  const hayExceso = items.some((it) => (recibidoPorItem.get(it.id) ?? 0) > pendienteDeItem(it));
  const errores = [
    ...(hayExceso ? ["No se puede recibir más de lo pendiente: declara lo que sobra como excedente."] : []),
    ...analisis.errores,
    ...(sinCompletar.length > 0 ? [`Excedente sin recibir antes lo pendiente: ${sinCompletar.join(", ")}.`] : []),
  ];
  const puedeGuardar =
    !guardando && errores.length === 0 && (totalRecibido > 0 || analisis.novedades.length > 0);

  const confirmar = async () => {
    if (!oc || !puedeGuardar) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      toast.error("Sin conexión: la recepción necesita internet. Anota el folio y regístrala al volver a tener señal.");
      return;
    }
    setGuardando(true);
    try {
      const idToken = await user?.getIdToken();
      if (!idToken) throw new Error("Sesión expirada: vuelve a iniciar sesión.");

      let guiaFotoRuta: string | undefined;
      if (foto) {
        try {
          guiaFotoRuta = await uploadGuiaRecepcionFoto(
            organizationId,
            oc.proyectoId,
            fechaISOChile(),
            `${oc.id}-${Date.now()}`,
            foto,
          );
        } catch (e) {
          console.error("[RecepcionOCModal] no se pudo subir la foto de la guía:", e);
          toast.warning("No se pudo subir la foto de la guía; la recepción se registra sin ella.");
        }
      }

      const itemsRecepcion: ItemRecepcion[] = items
        .map((it) => ({
          itemOCId: it.id,
          recursoId: it.recursoId,
          recursoCodigo: it.recursoCodigo,
          descripcion: it.descripcion,
          unidad: it.unidad,
          cantidadPedida: it.cantidad,
          cantidadRecibida: recibidoPorItem.get(it.id) ?? 0,
        }))
        .filter((it) => it.cantidadRecibida > 0);

      const resp = await procesarRecepcionOCAction(idToken, oc.proyectoId, {
        ocId: oc.id,
        ocNumero: oc.numero,
        proyectoId: oc.proyectoId,
        items: itemsRecepcion,
        observacion: observacion.trim() || undefined,
        guiaDespachoFolio: folioNormal || undefined,
        guiaFotoRuta,
        novedades: Object.values(novedades),
        responsableUid: user?.uid ?? "",
        responsableNombre,
      });

      if (!resp.ok) {
        toast.error(resp.error);
        return;
      }
      const resultado = resp.resultado;

      toast.success(
        itemsRecepcion.length > 0
          ? `Recepción registrada: ${itemsRecepcion.length} ítem(s) ingresaron a bodega.`
          : "Novedad registrada: no ingresó material a bodega.",
      );
      for (const aviso of resultado.advertencias.slice(0, 3)) toast.warning(aviso);
      onRecibida();
      onClose();
    } catch (e) {
      console.error("[RecepcionOCModal] error al recibir OC:", e);
      toast.error(
        mensajeErrorUsuario(
          e,
          "No se pudo registrar la recepción. El stock no fue modificado.",
        ),
      );
    } finally {
      setGuardando(false);
    }
  };

  const pie = (
    <div className="flex w-full flex-col gap-2">
      {errores.length > 0 && (
        <div className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)]">
          <AlertTriangle size={13} className="mt-0.5 shrink-0 text-[var(--status-error)]" />
          <span>{errores[0]}</span>
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <B2BButton variant="outline" onClick={onClose} disabled={guardando}>
          Cancelar
        </B2BButton>
        <B2BButton icon={PackageCheck} onClick={confirmar} disabled={!puedeGuardar} cargando={guardando}>
          Confirmar recepción
        </B2BButton>
      </div>
    </div>
  );

  return (
    <B2BModal
      abierto={Boolean(oc)}
      onCerrar={onClose}
      titulo={`Recepción conforme · ${oc?.numero ?? ""}`}
      descripcion={`${oc?.proveedorNombre ?? ""} · el material ingresa a bodega y el costo se imputa a las partidas`}
      icono={PackageCheck}
      tamano="md"
      pie={pie}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className={ROTULO}>Folio guía de despacho</span>
          <input
            inputMode="numeric"
            value={folio}
            onChange={(e) => setFolio(e.target.value)}
            placeholder="Ej: 12345"
            className={`${CAMPO} w-full font-mono`}
          />
        </label>
        <label>
          <span className={ROTULO}>Foto de la guía (opcional)</span>
          <span className={`${CAMPO} flex min-h-[34px] cursor-pointer items-center gap-2`}>
            <Camera size={14} className="shrink-0 text-[var(--text-muted)]" />
            <span className="truncate">{foto ? foto.name : "Tomar o elegir foto"}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => setFoto(e.target.files?.[0] ?? null)}
            />
          </span>
        </label>
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_70px_90px] gap-2.5 border-b border-[var(--border-subtle)] py-1.5 text-[9.5px] font-bold uppercase tracking-[0.08em] text-[var(--text-muted)]">
        <div>Descripción</div>
        <div className="text-right">Pendiente</div>
        <div className="text-right">Recibido</div>
      </div>

      {items.length === 0 && (
        <p className="py-4 text-[12px] text-[var(--text-muted)]">Todas las líneas de esta OC ya fueron recibidas.</p>
      )}

      {items.map((it) => {
        const pendiente = pendienteDeItem(it);
        const recibido = recibidoPorItem.get(it.id) ?? 0;
        const nov = novedades[it.id] ?? { itemOCId: it.id };
        const abierta = abiertas[it.id] ?? false;
        return (
          <div key={it.id} className="border-b border-[var(--border-subtle)] py-2.5">
            <div className="grid grid-cols-[minmax(0,1fr)_70px_90px] items-center gap-2.5">
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <div className="text-[12px] font-medium text-[var(--text-primary)]">{it.descripcion}</div>
                <div className="text-[9.5px] text-[var(--text-muted)]">
                  {it.unidad} · pedido {it.cantidad}
                  {it.cantidadRecibidaAcumulada ? ` · ya recibido ${it.cantidadRecibidaAcumulada}` : ""}
                  {it.partidaId ? " · imputa a partida" : " · sin partida"}
                  {recibido > 0 && recibido < pendiente ? " · recepción parcial" : ""}
                </div>
                <B2BButton
                  type="button"
                  variant="ghost"
                  tamano="sm"
                  onClick={() => setAbiertas((p) => ({ ...p, [it.id]: !abierta }))}
                  className="mt-1 text-[10.5px] font-semibold text-[var(--text-secondary)] underline underline-offset-2"
                >
                  {abierta ? "Ocultar novedad" : "Llegó dañado o de más"}
                </B2BButton>
              </div>
              <div className="text-right font-mono text-[12px] text-[var(--text-secondary)]">{pendiente}</div>
              <input aria-label="Cantidad recibida"
                type="number"
                min={0}
                max={pendiente}
                value={recibido}
                onChange={(e) => setCantidad(it.id, Math.max(0, Number(e.target.value)))}
                className={`${CAMPO} w-[90px] text-right font-mono ${recibido > pendiente ? "border-[var(--status-error)]" : ""}`}
              />
            </div>
            {abierta && (
              <div className="mt-2 grid gap-2 bg-[var(--bg-elevated)] p-2.5 sm:grid-cols-2">
                <label>
                  <span className={ROTULO}>Rechazado (no entra)</span>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0}
                      value={nov.cantidadRechazada ?? 0}
                      onChange={(e) => setNovedad(it.id, { cantidadRechazada: Math.max(0, Number(e.target.value)) })}
                      className={`${CAMPO} w-20 text-right font-mono`}
                    />
                    <select
                      value={nov.motivoRechazo ?? ""}
                      onChange={(e) => setNovedad(it.id, { motivoRechazo: e.target.value })}
                      className={`${CAMPO} min-w-0 flex-1`}
                    >
                      <option value="">Motivo…</option>
                      {MOTIVOS_RECHAZO.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </label>
                <label>
                  <span className={ROTULO}>Excedente (sobre lo pedido)</span>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0}
                      value={nov.cantidadExcedente ?? 0}
                      onChange={(e) => setNovedad(it.id, { cantidadExcedente: Math.max(0, Number(e.target.value)) })}
                      className={`${CAMPO} w-20 text-right font-mono`}
                    />
                    <input
                      value={nov.justificacionExcedente ?? ""}
                      onChange={(e) => setNovedad(it.id, { justificacionExcedente: e.target.value })}
                      placeholder="Por qué llegó de más"
                      className={`${CAMPO} min-w-0 flex-1`}
                    />
                  </div>
                </label>
              </div>
            )}
          </div>
        );
      })}

      <label className="mt-3 block">
        <span className={ROTULO}>Observación</span>
        <input
          value={observacion}
          onChange={(e) => setObservacion(e.target.value)}
          placeholder="Ej: llegó en dos camiones."
          className={`${CAMPO} w-full`}
        />
      </label>
    </B2BModal>
  );
}
