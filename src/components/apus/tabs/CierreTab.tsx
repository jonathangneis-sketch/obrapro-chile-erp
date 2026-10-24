import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import React from "react";
import { useApuPptoStore } from "@/hooks/useApuPptoStore";

export function CierreTab() {
  const store = useApuPptoStore();

  return (
    <div className="flex flex-col gap-4">
      <section className="bg-[#f4ecda] border-2 border-[#2b2318] shadow-[5px_6px_0_rgba(0,0,0,0.18)] relative">
        <div className="absolute -top-3 left-3 bg-[var(--primary)] text-[#f4ecda] text-[10px] font-bold px-2 py-1 uppercase font-oswald border-2 border-[#2b2318]">
          Cierre
        </div>

        <div className="p-4 pt-6">
          <p className="mb-4 text-[10px] text-[#5c5138] leading-relaxed bg-[#eee2c6] p-2 border-l-2 border-[var(--primary)]">
            <strong className="font-oswald uppercase text-[#2b2318]">
              Integración estudio + ejecución.
            </strong>{" "}
            Sumario formal.
          </p>

          <div className="flex flex-col gap-1">
            <FlowRow
              label="1. Costo directo (itemizado)"
              value={store.pptoCD}
            />
            <FlowRow
              label={`2. GG / indirectos (${store.ggMode === "det" ? "detalle" : `${store.ggPct}%`})`}
              value={store.cGg}
            />
            <FlowRow
              label={`3. Utilidad (${store.utilPct}%)`}
              value={store.cUtil}
            />
            <FlowRow label="4. Subtotal neto" value={store.cNeto} big />
            <FlowRow
              label={`5. IVA (${store.ivaPct}%)`}
              value={store.cNeto * (store.ivaPct / 100)}
            />
            <FlowRow label="6. TOTAL PRESUPUESTO" value={store.cTotal} total />

            <div className="mt-2 flex justify-between gap-4 p-2 bg-[#eee2c6] border-l-[3px] border-[#cabb96] text-sm">
              <span className="font-oswald uppercase tracking-wide">
                APU unitario ajustado en curso
              </span>
              <span className="font-bold text-[var(--primary-hover)]">
                {formatCLPCanonical(Math.round(store.apuCD || 0))}
              </span>
            </div>
            <div className="mt-1 flex justify-between gap-4 p-2 bg-[#eee2c6] border-l-[3px] border-[var(--status-success)] text-sm">
              <span className="font-oswald uppercase tracking-wide">
                EP valorizado / líquido
              </span>
              <span className="font-bold text-[var(--status-success)]">
                {formatCLPCanonical(Math.round(store.epVal || 0))} /{" "}
                {formatCLPCanonical(Math.round(store.epLiq || 0))}
              </span>
            </div>
          </div>

          <div className="mt-10 flex gap-6 flex-wrap">
            <div className="flex-1 min-w-[160px] text-center">
              <div className="border-b-2 border-[#2b2318] h-8 mb-2"></div>
              <div className="text-[10px] text-[#5c5138] font-oswald uppercase">
                {store.empresa || "OBRA PRO Spa"}
              </div>
              <div className="text-[10px] text-[#5c5138]">
                Responsable técnico
              </div>
            </div>
            <div className="flex-1 min-w-[160px] text-center">
              <div className="border-b-2 border-[#2b2318] h-8 mb-2"></div>
              <div className="text-[10px] text-[#5c5138] font-oswald uppercase">
                V° B° Mandante
              </div>
              <div className="text-[10px] text-[#5c5138]">
                {store.mandante || "Cliente"}
              </div>
            </div>
          </div>

          <div className="mt-6 text-center text-[10px] text-[#5c5138] tracking-widest uppercase font-oswald">
            Generado por OBRA PRO · NCh 1156 · APU ajustado · Estados de pago ·
            Control
          </div>
        </div>
      </section>
    </div>
  );
}

function FlowRow({
  label,
  value,
  big,
  total,
}: {
  label: string;
  value: number;
  big?: boolean;
  total?: boolean;
}) {
  if (total) {
    return (
      <div className="flex justify-between gap-4 p-2 bg-[#1f1c18] text-[#f4ecda] border-l-[3px] border-[var(--primary)] font-bold text-sm">
        <span className="font-oswald uppercase tracking-wide">{label}</span>
        <span className="text-[var(--primary)]">
          {formatCLPCanonical(Math.round(value))}
        </span>
      </div>
    );
  }
  if (big) {
    return (
      <div className="flex justify-between gap-4 p-2 bg-[#eee2c6] border-l-[3px] border-[var(--primary)] font-bold text-sm">
        <span className="font-oswald uppercase tracking-wide">{label}</span>
        <span>{formatCLPCanonical(Math.round(value))}</span>
      </div>
    );
  }
  return (
    <div className="flex justify-between gap-4 p-2 bg-[#eee2c6] border-l-[3px] border-[#cabb96] text-xs">
      <span className="font-oswald uppercase tracking-wide">{label}</span>
      <span className="font-mono">{formatCLPCanonical(Math.round(value))}</span>
    </div>
  );
}
