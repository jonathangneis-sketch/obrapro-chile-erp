"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Activity, AlertTriangle, ArrowDownRight, ArrowUpRight } from "lucide-react";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BField } from "@/components/b2b/B2BField";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import { B2BModal } from "@/components/b2b/B2BModal";
import { formatNumeroDecimal } from "@/lib/formato/moneda";
import type { ItemBodega } from "@/types/bodega";
import type { Partida } from "@/lib/services/presupuestoMaestroService";

type TipoMovimiento = "ENTRADA" | "SALIDA";

interface Props {
  abierto: boolean;
  onCerrar: () => void;
  items: ItemBodega[];
  partidas: Partida[];
  cargandoPartidas: boolean;
  onEntrar: (itemId: string, cantidad: number, obs?: string) => Promise<void>;
  onSalir: (
    itemId: string,
    cantidad: number,
    partidaId: string,
    partidaCodigo: string,
    obs?: string,
  ) => Promise<void>;
}

const FORM_INICIAL = {
  itemId: "",
  tipo: "ENTRADA" as TipoMovimiento,
  cantidad: "",
  partidaId: "",
  observacion: "",
};

/**
 * Registro de entrada o salida de bodega. La salida exige partida porque el
 * consumo debe llegar al Cost Ledger; sin partida el sistema no puede imputar
 * el costo y el movimiento quedaría huérfano.
 */
export function MovimientoBodegaModal({
  abierto,
  onCerrar,
  items,
  partidas,
  cargandoPartidas,
  onEntrar,
  onSalir,
}: Props) {
  const [form, setForm] = useState(FORM_INICIAL);
  const [saving, setSaving] = useState(false);

  const itemSeleccionado = items.find((item) => item.id === form.itemId);
  const sinPartidas = !cargandoPartidas && partidas.length === 0;
  const salidaIncompleta = form.tipo === "SALIDA" && !form.partidaId;

  const cerrar = () => {
    setForm(FORM_INICIAL);
    onCerrar();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cantidad = Number(form.cantidad);
    if (!form.itemId || !Number.isFinite(cantidad) || cantidad <= 0) {
      toast.error("Selecciona un material y una cantidad válida.");
      return;
    }
    if (form.tipo === "SALIDA" && !form.partidaId) {
      toast.error("Selecciona la partida que consume esta salida.");
      return;
    }

    setSaving(true);
    try {
      if (form.tipo === "ENTRADA") {
        await onEntrar(form.itemId, cantidad, form.observacion || undefined);
        toast.success("Ingreso registrado correctamente.");
      } else {
        const partida = partidas.find((p) => p.id === form.partidaId);
        await onSalir(
          form.itemId,
          cantidad,
          form.partidaId,
          partida?.codigo ?? "",
          form.observacion || undefined,
        );
        toast.success("Salida registrada correctamente.");
      }
      cerrar();
    } catch (err) {
      console.error("Error al registrar movimiento de bodega:", err);
      toast.error(
        err instanceof Error
          ? err.message
          : "No se pudo registrar el movimiento.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <B2BModal
      abierto={abierto}
      onCerrar={cerrar}
      titulo="Registrar movimiento"
      descripcion="Entrada de material a pañol o consumo imputado a una partida."
      icono={Activity}
      tamano="md"
      pie={
        <>
          <B2BButton type="button" variant="outline" onClick={cerrar}>
            Cancelar
          </B2BButton>
          <B2BButton
            type="submit"
            form="form-movimiento-bodega"
            variant={form.tipo === "SALIDA" ? "peligro" : "primary"}
            cargando={saving}
            disabled={salidaIncompleta}
          >
            {form.tipo === "ENTRADA" ? "Confirmar ingreso" : "Confirmar salida"}
          </B2BButton>
        </>
      }
    >
      <form
        id="form-movimiento-bodega"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <div className="grid grid-cols-2 gap-2">
          <B2BButton
            type="button"
            variant={form.tipo === "ENTRADA" ? "primary" : "outline"}
            icon={ArrowDownRight}
            onClick={() => setForm((prev) => ({ ...prev, tipo: "ENTRADA" }))}
          >
            Ingreso
          </B2BButton>
          <B2BButton
            type="button"
            variant={form.tipo === "SALIDA" ? "peligro" : "outline"}
            icon={ArrowUpRight}
            onClick={() => setForm((prev) => ({ ...prev, tipo: "SALIDA" }))}
          >
            Salida
          </B2BButton>
        </div>

        <B2BField id="movimiento-material" label="Material" required>
          <B2BSelect
            value={form.itemId}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                itemId: e.target.value,
                partidaId: "",
              }))
            }
            required
          >
            <option value="">Selecciona un material</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.nombre} — {formatNumeroDecimal(item.stockActual, 2)}{" "}
                {item.unidad}
              </option>
            ))}
          </B2BSelect>
        </B2BField>

        {form.tipo === "SALIDA" && (
          <B2BField
            id="movimiento-partida"
            label="Partida que consume"
            help="Sin partida el consumo no llega al Cost Ledger."
            required
          >
            <B2BSelect
              value={form.partidaId}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, partidaId: e.target.value }))
              }
              disabled={cargandoPartidas}
              required
            >
              <option value="">
                {cargandoPartidas
                  ? "Cargando partidas…"
                  : sinPartidas
                    ? "Proyecto sin partidas"
                    : "Selecciona la partida destino"}
              </option>
              {partidas.map((partida) => (
                <option key={partida.id} value={partida.id}>
                  {partida.codigo ? `${partida.codigo} · ` : ""}
                  {partida.descripcion}
                </option>
              ))}
            </B2BSelect>
          </B2BField>
        )}

        {form.tipo === "SALIDA" && sinPartidas && (
          <p
            role="status"
            className="flex items-start gap-2 border border-[var(--status-warning)] p-4 text-caption text-[var(--status-warning)]"
          >
            <AlertTriangle size={14} aria-hidden className="mt-2 shrink-0" />
            Este proyecto no tiene partidas en su presupuesto: no se puede
            imputar el consumo.
          </p>
        )}

        <B2BField
          id="movimiento-cantidad"
          label={
            itemSeleccionado
              ? `Cantidad (${itemSeleccionado.unidad})`
              : "Cantidad"
          }
          required
        >
          <B2BInput
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={form.cantidad}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, cantidad: e.target.value }))
            }
            placeholder="0,00"
            required
          />
        </B2BField>

        <B2BField
          id="movimiento-observacion"
          label="Observaciones"
          help="N.º de guía, vale de consumo o solicitante."
        >
          <textarea
            id="movimiento-observacion"
            value={form.observacion}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, observacion: e.target.value }))
            }
            rows={3}
            className="w-full resize-none border border-[var(--text-primary)] bg-transparent px-4 py-2 text-caption text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--text-primary)]"
            placeholder="Detalle del movimiento"
          />
        </B2BField>
      </form>
    </B2BModal>
  );
}
