"use client";

/**
 * PartidaCardHeader — cabecera clicable del acordeón de PartidaCard
 * (código, descripción, unidad/cantidad, barra de distribución, PU/Total
 * y acciones de envío a Itemizado/Presupuesto + eliminar). Extraído de
 * PartidaCard.tsx al dividir ese archivo (backlog H4 auditoría ago-2026,
 * 1286 líneas). Sin cambios de comportamiento, solo movimiento de código.
 */

import { useState } from "react";
import {
  Trash2,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import type { APUDetallado } from "@/lib/engines/apuEngine";
import { UNIDADES_MEDIDA } from "@/lib/data/apuData";
import { enviarAPUAPresupuesto } from "@/lib/services/presupuestoMaestroBridge";
import { enviarAPUAItemizado } from "@/lib/services/apuItemizadoBridge";
import { MONO, pesos } from "./apuShared";

export default function PartidaCardHeader({
  partida,
  leyesPct,
  proyectoId,
  expanded,
  onToggleExpanded,
  pctMat,
  pctMO,
  pctHerr,
  pu,
  total,
  isPuFlash,
  onUpdateField,
  onRemove,
}: {
  partida: APUDetallado;
  leyesPct: number;
  proyectoId: string | null;
  expanded: boolean;
  onToggleExpanded: () => void;
  pctMat: number;
  pctMO: number;
  pctHerr: number;
  pu: number;
  total: number;
  isPuFlash: boolean;
  onUpdateField: (key: keyof APUDetallado, val: string | number) => void;
  onRemove: () => void;
}) {
  const [sending, setSending] = useState(false);
  const [sendingItemiz, setSendingItemiz] = useState(false);

  return (
    <div
      className="flex flex-wrap items-center gap-4 px-4 py-4 cursor-pointer select-none transition-colors"
      style={{ background: expanded ? "var(--bg-elevated)" : "var(--bg-surface)" }}
      onClick={onToggleExpanded}
      onMouseEnter={(e) => (e.currentTarget.style.background = "var(--bg-elevated)")}
      onMouseLeave={(e) =>
        (e.currentTarget.style.background = expanded ? "var(--bg-elevated)" : "var(--bg-surface)")
      }
    >
      {/* Código + descripción */}
      <div
        className="flex items-center gap-2 flex-shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <input aria-label="Código"
          value={partida.codigo}
          onChange={(e) => onUpdateField("codigo", e.target.value)}
          className="rounded px-2 py-0.5 text-caption font-black focus:outline-none"
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--bg-elevated)",
            color: "var(--border-strong)",
            width: "52px",
          }}
          placeholder="Código"
        />
      </div>

      <div className="flex-[1_1_200px] min-w-0" onClick={(e) => e.stopPropagation()}>
        <input aria-label="Descripción de la partida"
          value={partida.descripcion}
          onChange={(e) => onUpdateField("descripcion", e.target.value)}
          className="text-caption font-black focus:outline-none bg-transparent w-full truncate"
          style={{ color: "var(--text-primary)", maxWidth: "260px" }}
          placeholder="Descripción de la partida"
        />
        <div className="flex flex-wrap items-center gap-2 mt-2">
          <select
            aria-label="Unidad de la partida"
            value={partida.unidad}
            onChange={(e) => onUpdateField("unidad", e.target.value)}
            className="text-caption focus:outline-none rounded px-1 py-0.5"
            style={{
              background: "var(--border-subtle)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            {UNIDADES_MEDIDA.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <span className="text-caption" style={{ color: "var(--text-secondary)" }}>
            Cant:
          </span>
          <input
            type="number"
            aria-label="Cantidad de la partida"
            value={partida.cantidad}
            onChange={(e) => onUpdateField("cantidad", Number(e.target.value))}
            className="text-caption text-center rounded px-2 py-0.5 focus:outline-none"
            style={{
              background: "var(--border-subtle)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-primary)",
              width: "60px",
              fontFamily: MONO,
            }}
          />
        </div>
      </div>

      {/* Barra distribución mini */}
      <div className="hidden @5xl:flex flex-col gap-2 flex-shrink-0 w-28">
        <div
          className="flex gap-0 h-1.5 rounded-full overflow-hidden w-full"
          style={{ background: "var(--border-subtle)" }}
        >
          <div
            style={{
              width: `${pctMat}%`,
              background: "var(--text-primary)",
              transition: "width 400ms",
            }}
          />
          <div
            style={{
              width: `${pctMO}%`,
              background: "var(--primary)",
              transition: "width 400ms",
            }}
          />
          <div
            style={{
              width: `${pctHerr}%`,
              background: "var(--text-secondary)",
              transition: "width 400ms",
            }}
          />
        </div>
        <div className="flex gap-2 text-caption" style={{ color: "var(--text-secondary)" }}>
          <span style={{ color: "var(--text-primary)" }}>{pctMat.toFixed(0)}%</span>
          <span style={{ color: "var(--primary)" }}>{pctMO.toFixed(0)}%</span>
          <span style={{ color: "var(--text-secondary)" }}>{pctHerr.toFixed(0)}%</span>
        </div>
      </div>

      {/* PU — FLASH */}
      <div className="text-right flex-shrink-0 w-32">
        <p
          className="text-caption font-black uppercase tracking-widest mb-2"
          style={{ color: "var(--text-secondary)" }}
        >
          P. Unitario
        </p>
        <p
          style={{
            fontFamily: MONO,
            fontSize: "var(--tipo-cuerpo)",
            fontWeight: 900,
            color: isPuFlash ? "var(--status-success)" : "var(--text-primary)",
            transition: "color 350ms ease",
            textShadow: "none",
          }}
        >
          {pesos(pu)}
        </p>
        <p className="text-caption" style={{ color: "var(--text-secondary)" }}>
          {partida.unidad}
        </p>
      </div>

      {/* Total */}
      <div className="text-right flex-shrink-0 w-28">
        <p
          className="text-caption font-black uppercase tracking-widest mb-2"
          style={{ color: "var(--text-secondary)" }}
        >
          Total Neto
        </p>
        <p
          style={{
            fontFamily: MONO,
            fontSize: "var(--tipo-caption)",
            fontWeight: 900,
            color: "var(--status-warning)",
          }}
        >
          {pesos(total)}
        </p>
        <p className="text-caption" style={{ color: "var(--text-secondary)" }}>
          {partida.cantidad} {partida.unidad}
        </p>
      </div>

      {/* Acciones */}
      <div
        className="flex items-center gap-2 flex-shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Bridge → Itemizado */}
        <button
          disabled={sendingItemiz || !proyectoId}
          onClick={async () => {
            if (!proyectoId) return;
            setSendingItemiz(true);
            try {
              const r = await enviarAPUAItemizado(
                proyectoId,
                partida,
                leyesPct,
              );
              toast.success(
                `"${partida.descripcion || "APU"}" → Itemizado (${r.totalItems} ítems)`,
              );
            } catch (err) {
              toast.error("Error al enviar al Itemizado");
              console.error(err);
            } finally {
              setSendingItemiz(false);
            }
          }}
          className="flex items-center gap-2 px-2 py-1 rounded-lg text-caption font-black uppercase tracking-wider transition-opacity hover:opacity-80 disabled:opacity-40"
          style={{
            background: "transparent",
            border: "1px solid var(--border-default)",
            color: "var(--text-primary)",
          }}
          title="Enviar esta partida al Itemizado de Obras"
        >
          {sendingItemiz ? (
            "…"
          ) : (
            <>
              <ArrowRight size={10} /> Itemizado
            </>
          )}
        </button>
        {/* Bridge → Presupuesto Maestro */}
        <button
          disabled={sending || !proyectoId}
          onClick={async () => {
            if (!proyectoId) return;
            setSending(true);
            try {
              const resultado = await enviarAPUAPresupuesto(
                proyectoId,
                partida,
                leyesPct,
              );
              toast.success(
                `Partida "${partida.descripcion || "APU"}" enviada → Presupuesto (${resultado.codigoAsignado})`,
              );
            } catch (err) {
              toast.error("Error al enviar al Presupuesto Maestro");
              console.error(err);
            } finally {
              setSending(false);
            }
          }}
          className="flex items-center gap-2 px-2 py-1 rounded-lg text-caption font-black uppercase tracking-wider transition-opacity hover:opacity-80 disabled:opacity-40"
          style={{
            background: "transparent",
            border: "1px solid var(--border-default)",
            color: "var(--text-primary)",
          }}
          title="Enviar esta partida al Presupuesto Maestro"
        >
          {sending ? (
            "…"
          ) : (
            <>
              <TrendingUp size={10} /> Presupuesto
            </>
          )}
        </button>
        <button
          onClick={onRemove}
          aria-label="Eliminar partida"
          className="p-2 min-h-9 min-w-9 @3xl:min-h-0 @3xl:min-w-0 flex items-center justify-center rounded-lg transition-colors hover:bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)]"
          style={{ color: "var(--text-muted)" }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "var(--status-error)")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
        >
          <Trash2 size={12} aria-hidden />
        </button>
      </div>

      {expanded ? (
        <ChevronUp size={13} style={{ color: "var(--text-secondary)", flexShrink: 0 }} />
      ) : (
        <ChevronDown size={13} style={{ color: "var(--text-secondary)", flexShrink: 0 }} />
      )}
    </div>
  );
}
