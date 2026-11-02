import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import React from "react";
import { useApuPptoStore, GgItem } from "@/hooks/useApuPptoStore";

export function CostosTab() {
  const store = useApuPptoStore();

  return (
    <div className="flex flex-col gap-4">
      <section className="bg-[#f4ecda] border-2 border-[#2b2318] shadow-[5px_6px_0_rgba(0,0,0,0.18)] relative">
        <div className="absolute -top-3 left-3 bg-[var(--primary)] text-[#f4ecda] text-[10px] font-bold px-2 py-1 uppercase font-oswald border-2 border-[#2b2318]">
          Costos
        </div>

        <div className="p-4 pt-6">
          <p className="mb-4 text-[10px] text-[#5c5138] leading-relaxed bg-[#eee2c6] p-2 border-l-2 border-[var(--primary)]">
            <strong className="font-oswald uppercase text-[#2b2318]">
              Directo
            </strong>{" "}
            = partidas.{" "}
            <strong className="font-oswald uppercase text-[#2b2318]">
              Indirectos/GG
            </strong>{" "}
            = admin, seguros, oficina (no van dentro del APU).{" "}
            <strong className="font-oswald uppercase text-[#2b2318]">
              Utilidad
            </strong>{" "}
            = margen.
          </p>

          <div className="grid grid-cols-1 @sm:grid-cols-2 @4xl:grid-cols-4 gap-[2px] bg-[#2b2318] border-2 border-[#2b2318] mb-6">
            <Kpi label="Costo directo" value={store.cDirecto} />
            <Kpi label="GG / indirectos" value={store.cGg} />
            <Kpi label="Utilidad" value={store.cUtil} />
            <div className="min-w-0 bg-[var(--primary)] p-3 text-[#1f1c18]">
              <span className="block text-[10px] font-oswald uppercase tracking-wide font-bold">
                Subtotal neto
              </span>
              <b className="text-xl font-bold tracking-tight break-all">
                {formatCLPCanonical(Math.round(store.cNeto))}
              </b>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-[400px]">
            <Field
              label="GG %"
              value={store.ggPct}
              onChange={(v: string | number) => store.setField("ggPct", Number(v))}
              type="number"
              step="0.1"
            />
            <Field
              label="Utilidad %"
              value={store.utilPct}
              onChange={(v: string | number) => store.setField("utilPct", Number(v))}
              type="number"
              step="0.1"
            />
            <Field
              label="IVA %"
              value={store.ivaPct}
              onChange={(v: string | number) => store.setField("ivaPct", Number(v))}
              type="number"
              step="1"
            />
          </div>
        </div>
      </section>

      <section className="bg-[#f4ecda] border-2 border-[#2b2318] shadow-[5px_6px_0_rgba(0,0,0,0.18)]">
        <div className="flex flex-wrap justify-between items-center gap-2 px-4 py-3 border-b-2 border-[#2b2318] bg-[var(--bg-surface)]">
          <h2 className="font-oswald text-sm font-bold uppercase tracking-wide">
            Detalle GG / Indirectos
          </h2>
          <button
            onClick={() => store.addGgItem()}
            className="text-[10px] font-oswald uppercase font-bold border-2 border-[#2b2318] px-2 py-1 hover:bg-[#2b2318] hover:text-[#f4ecda] transition-colors bg-[var(--bg-surface)]"
          >
            + Ítem
          </button>
        </div>

        <div className="p-4 flex flex-col md:flex-row gap-6">
          <div className="flex-1 min-w-0 overflow-x-auto">
            <table className="w-full text-xs min-w-[400px]">
              <thead>
                <tr>
                  <th className="text-left font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1">
                    Descripción
                  </th>
                  <th className="text-right font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-32">
                    Monto $
                  </th>
                  <th className="w-8 border-b-2 border-[#2b2318]"></th>
                </tr>
              </thead>
              <tbody>
                {store.ggItems.map((it: GgItem) => (
                  <tr
                    key={it.id}
                    className="border-b border-dashed border-[#cabb96]"
                  >
                    <td className="p-1">
                      <input
                        className="w-full bg-transparent outline-none border-b border-transparent focus:border-[#2b2318]"
                        value={it.d}
                        onChange={(e) =>
                          store.updateGgItem(it.id, "d", e.target.value)
                        }
                      />
                    </td>
                    <td className="p-1">
                      <input
                        type="number"
                        className="w-full bg-transparent outline-none border-b border-transparent focus:border-[#2b2318] text-right font-mono"
                        value={it.m || ""}
                        onChange={(e) =>
                          store.updateGgItem(it.id, "m", Number(e.target.value))
                        }
                      />
                    </td>
                    <td className="p-1 text-center">
                      <button
                        onClick={() => store.removeGgItem(it.id)}
                        className="text-[#a53410] font-bold text-[10px] hover:bg-[#a53410] hover:text-[var(--bg-surface)] px-1"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#eee2c6] font-bold border-t-2 border-[#2b2318]">
                  <td className="p-2 uppercase font-oswald tracking-widest text-[#5c5138]">
                    Suma Detalle
                  </td>
                  <td className="p-2 text-right text-[var(--primary-hover)]">
                    {formatCLPCanonical(
                      Math.round(
                        store.ggItems.reduce((acc, it) => acc + it.m, 0),
                      ),
                    )}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="w-full md:w-64 bg-[#eee2c6] p-4 border-2 border-[#2b2318] h-fit">
            <label className="font-oswald text-[10px] font-bold text-[#5c5138] uppercase tracking-wider block mb-2">
              Modo GG
            </label>
            <select
              value={store.ggMode}
              onChange={(e) => store.setField("ggMode", e.target.value)}
              className="w-full border-2 border-[#2b2318] p-2 text-xs font-bold font-oswald uppercase outline-none bg-[var(--bg-surface)] focus:border-[var(--primary)] transition-colors"
            >
              <option value="pct">Usar % sobre CD</option>
              <option value="det">Usar suma detalle si &gt; 0</option>
            </select>
          </div>
        </div>
      </section>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 bg-[#f4ecda] p-3">
      <span className="block text-[10px] font-oswald uppercase tracking-wide text-[#5c5138]">
        {label}
      </span>
      <b className="text-lg font-bold tracking-tight text-[#2b2318] break-all">
        {formatCLPCanonical(Math.round(value))}
      </b>
    </div>
  );
}

function Field({ label, value, onChange, type = "text", step }: { label: string; value: string | number; onChange: (v: string) => void; type?: string; step?: string | number }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="font-oswald text-[10px] font-bold text-[#5c5138] uppercase tracking-wider">
        {label}
      </label>
      <input
        type={type}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-transparent border-b-2 border-[#2b2318] py-1 px-1 font-mono text-[14px] text-[#2b2318] focus:outline-none focus:border-[var(--primary)] focus:border-b-4 transition-all"
      />
    </div>
  );
}
