import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import React from "react";
import { useApuPptoStore, GgItem } from "@/hooks/useApuPptoStore";

export function CostosTab() {
  const store = useApuPptoStore();

  return (
    <div className="flex flex-col gap-4">
      <section style={{ background: "var(--bg-surface)" }} className="border border-[var(--border-default)] shadow-sm relative">
        <div className="absolute -top-3 left-3 bg-[var(--primary)] text-[var(--text-inverse)] text-[10px] font-bold px-2 py-1 uppercase font-oswald border border-[var(--border-default)]">
          Costos
        </div>

        <div className="p-4 pt-6">
          <p className="mb-4 text-[10px] text-[var(--text-muted)] leading-relaxed bg-[var(--bg-base)] p-2 border-l-2 border-[var(--primary)]">
            <strong className="font-oswald uppercase text-[var(--text-primary)]">
              Directo
            </strong>{" "}
            = partidas.{" "}
            <strong className="font-oswald uppercase text-[var(--text-primary)]">
              Indirectos/GG
            </strong>{" "}
            = admin, seguros, oficina (no van dentro del APU).{" "}
            <strong className="font-oswald uppercase text-[var(--text-primary)]">
              Utilidad
            </strong>{" "}
            = margen.
          </p>

          <div className="grid grid-cols-1 @sm:grid-cols-2 @4xl:grid-cols-4 gap-[2px] bg-[var(--border-default)] border border-[var(--border-default)] mb-6">
            <Kpi label="Costo directo" value={store.cDirecto} />
            <Kpi label="GG / indirectos" value={store.cGg} />
            <Kpi label="Utilidad" value={store.cUtil} />
            <div className="min-w-0 bg-[var(--primary)] p-3 text-[var(--ink)]">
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

      <section style={{ background: "var(--bg-surface)" }} className="border border-[var(--border-default)] shadow-sm">
        <div className="flex flex-wrap justify-between items-center gap-2 px-4 py-3 border-b border-[var(--border-default)]">
          <h2 className="font-oswald text-sm font-bold uppercase tracking-wide">
            Detalle GG / Indirectos
          </h2>
          <button
            onClick={() => store.addGgItem()}
            className="text-[10px] font-oswald uppercase font-bold border border-[var(--border-default)] px-2 py-1 hover:bg-[var(--ink)] hover:text-[var(--text-inverse)] transition-colors text-[var(--text-primary)]"
          >
            + Ítem
          </button>
        </div>

        <div className="p-4 flex flex-col md:flex-row gap-6">
          <div className="flex-1 min-w-0 overflow-x-auto">
            <table className="w-full text-xs min-w-[400px]">
              <thead>
                <tr>
                  <th className="text-left font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1">
                    Descripción
                  </th>
                  <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-32">
                    Monto $
                  </th>
                  <th className="w-8 border-b border-[var(--border-default)]"></th>
                </tr>
              </thead>
              <tbody>
                {store.ggItems.map((it: GgItem) => (
                  <tr
                    key={it.id}
                    className="border-b border-dashed border-[var(--border-subtle)]"
                  >
                    <td className="p-1">
                      <input
                        className="w-full bg-transparent outline-none border-b border-transparent focus:border-[var(--border-default)]"
                        value={it.d}
                        onChange={(e) =>
                          store.updateGgItem(it.id, "d", e.target.value)
                        }
                      />
                    </td>
                    <td className="p-1">
                      <input
                        type="number"
                        className="w-full bg-transparent outline-none border-b border-transparent focus:border-[var(--border-default)] text-right font-mono"
                        value={it.m || ""}
                        onChange={(e) =>
                          store.updateGgItem(it.id, "m", Number(e.target.value))
                        }
                      />
                    </td>
                    <td className="p-1 text-center">
                      <button
                        onClick={() => store.removeGgItem(it.id)}
                        className="text-[var(--status-danger-text)] font-bold text-[10px] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-text)] px-1"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[var(--bg-base)] font-bold border-t border-[var(--border-default)]">
                  <td className="p-2 uppercase font-oswald tracking-widest text-[var(--text-muted)]">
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

          <div className="w-full md:w-64 bg-[var(--bg-base)] p-4 border border-[var(--border-default)] h-fit">
            <label htmlFor="costos-tab-modo-gg" className="font-oswald text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-2">
              Modo GG
            </label>
            <select id="costos-tab-modo-gg"
              value={store.ggMode}
              onChange={(e) => store.setField("ggMode", e.target.value)}
              style={{ background: "var(--bg-surface)" }} className="w-full border border-[var(--border-default)] p-2 text-xs font-bold font-oswald uppercase outline-none  focus:border-[var(--primary)] transition-colors text-[var(--text-primary)]"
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
    <div className="min-w-0 bg-[var(--bg-surface)] p-3">
      <span className="block text-[10px] font-oswald uppercase tracking-wide text-[var(--text-muted)]">
        {label}
      </span>
      <b className="text-lg font-bold tracking-tight text-[var(--text-primary)] break-all">
        {formatCLPCanonical(Math.round(value))}
      </b>
    </div>
  );
}

function Field({ label, value, onChange, type = "text", step }: { label: string; value: string | number; onChange: (v: string) => void; type?: string; step?: string | number }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="costos-tab-campo-2" className="font-oswald text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
        {label}
      </label>
      <input id="costos-tab-campo-2"
        type={type}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-transparent border-b border-[var(--border-default)] py-1 px-1 font-mono text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] focus:border-b-4 transition-colors"
      />
    </div>
  );
}
