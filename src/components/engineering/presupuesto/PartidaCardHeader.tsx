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
      className="flex flex-wrap items-center gap-3 px-4 py-3 cursor-pointer select-none transition-colors"
      style={{ background: expanded ? "#FAFBFC" : "#fff" }}
      onClick={onToggleExpanded}
      onMouseEnter={(e) => (e.currentTarget.style.background = "#F8FAFC")}
      onMouseLeave={(e) =>
        (e.currentTarget.style.background = expanded ? "#FAFBFC" : "#fff")
      }
    >
      {/* Código + descripción */}
      <div
        className="flex items-center gap-2 flex-shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          value={partida.codigo}
          onChange={(e) => onUpdateField("codigo", e.target.value)}
          className="rounded px-2 py-0.5 text-[10.5px] font-black focus:outline-none"
          style={{
            background: "#EEF4FF",
            border: "1px solid #DBEAFE",
            color: "#2D6BE4",
            width: "52px",
          }}
          placeholder="Código"
        />
      </div>

      <div className="flex-[1_1_200px] min-w-0" onClick={(e) => e.stopPropagation()}>
        <input
          value={partida.descripcion}
          onChange={(e) => onUpdateField("descripcion", e.target.value)}
          className="text-[12.5px] font-black focus:outline-none bg-transparent w-full truncate"
          style={{ color: "#1E3A5F", maxWidth: "260px" }}
          placeholder="Descripción de la partida"
        />
        <div className="flex flex-wrap items-center gap-2 mt-0.5">
          <select
            value={partida.unidad}
            onChange={(e) => onUpdateField("unidad", e.target.value)}
            className="text-[10.5px] focus:outline-none rounded px-1 py-0.5"
            style={{
              background: "#F1F5F9",
              border: "1px solid #E2E8F0",
              color: "#64748B",
            }}
          >
            {UNIDADES_MEDIDA.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <span className="text-[9.5px]" style={{ color: "#64748B" }}>
            Cant:
          </span>
          <input
            type="number"
            value={partida.cantidad}
            onChange={(e) => onUpdateField("cantidad", Number(e.target.value))}
            className="text-[10.5px] text-center rounded px-2 py-0.5 focus:outline-none"
            style={{
              background: "#F1F5F9",
              border: "1px solid #E2E8F0",
              color: "#1E3A5F",
              width: "60px",
              fontFamily: MONO,
            }}
          />
        </div>
      </div>

      {/* Barra distribución mini */}
      <div className="hidden @5xl:flex flex-col gap-1 flex-shrink-0 w-28">
        <div
          className="flex gap-0 h-1.5 rounded-full overflow-hidden w-full"
          style={{ background: "#F1F5F9" }}
        >
          <div
            style={{
              width: `${pctMat}%`,
              background: "#0EA5E9",
              transition: "width 400ms",
            }}
          />
          <div
            style={{
              width: `${pctMO}%`,
              background: "#F97316",
              transition: "width 400ms",
            }}
          />
          <div
            style={{
              width: `${pctHerr}%`,
              background: "#A855F7",
              transition: "width 400ms",
            }}
          />
        </div>
        <div className="flex gap-2 text-[9.5px]" style={{ color: "#64748B" }}>
          <span style={{ color: "#0EA5E9" }}>{pctMat.toFixed(0)}%</span>
          <span style={{ color: "#F97316" }}>{pctMO.toFixed(0)}%</span>
          <span style={{ color: "#A855F7" }}>{pctHerr.toFixed(0)}%</span>
        </div>
      </div>

      {/* PU — FLASH */}
      <div className="text-right flex-shrink-0 w-32">
        <p
          className="text-[9.5px] font-black uppercase tracking-widest mb-0.5"
          style={{ color: "#64748B" }}
        >
          P. Unitario
        </p>
        <p
          style={{
            fontFamily: MONO,
            fontSize: "14px",
            fontWeight: 900,
            color: isPuFlash ? "#16A34A" : "#16A34A",
            transition: "color 350ms ease",
            textShadow: isPuFlash ? "0 0 12px rgba(22,163,74,0.4)" : "none",
          }}
        >
          {pesos(pu)}
        </p>
        <p className="text-[9.5px]" style={{ color: "#64748B" }}>
          {partida.unidad}
        </p>
      </div>

      {/* Total */}
      <div className="text-right flex-shrink-0 w-28">
        <p
          className="text-[9.5px] font-black uppercase tracking-widest mb-0.5"
          style={{ color: "#64748B" }}
        >
          Total Neto
        </p>
        <p
          style={{
            fontFamily: MONO,
            fontSize: "12px",
            fontWeight: 900,
            color: "#D97706",
          }}
        >
          {pesos(total)}
        </p>
        <p className="text-[9.5px]" style={{ color: "#64748B" }}>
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
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all hover:opacity-80 disabled:opacity-40"
          style={{
            background: "rgba(59,130,246,0.08)",
            border: "1px solid rgba(59,130,246,0.25)",
            color: "#2563EB",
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
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all hover:opacity-80 disabled:opacity-40"
          style={{
            background: "rgba(22,163,74,0.08)",
            border: "1px solid rgba(22,163,74,0.25)",
            color: "#16A34A",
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
          className="p-1.5 min-h-9 min-w-9 @3xl:min-h-0 @3xl:min-w-0 flex items-center justify-center rounded-lg transition-colors hover:bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)]"
          style={{ color: "#94A3B8" }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "#DC2626")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "#94A3B8")}
        >
          <Trash2 size={12} />
        </button>
      </div>

      {expanded ? (
        <ChevronUp size={13} style={{ color: "#64748B", flexShrink: 0 }} />
      ) : (
        <ChevronDown size={13} style={{ color: "#64748B", flexShrink: 0 }} />
      )}
    </div>
  );
}
