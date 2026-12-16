import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import React from "react";
import { useApuPptoStore, EpRow } from "@/hooks/useApuPptoStore";

export function EstadosPagoTab() {
  const store = useApuPptoStore();

  return (
    <div className="flex flex-col gap-4">
      <section style={{ background: "var(--bg-surface)" }} className="border border-[var(--border-default)] shadow-sm relative">
        <div className="absolute -top-3 left-3 bg-[var(--primary)] text-[var(--text-inverse)] text-[10px] font-bold px-2 py-1 uppercase font-oswald border border-[var(--border-default)]">
          E.Pago
        </div>

        <div className="flex flex-wrap justify-between items-center gap-2 px-4 py-3 border-b border-[var(--border-default)] mt-4">
          <h2 className="font-oswald text-sm font-bold uppercase tracking-wide">
            Estado de pago · ejecución
          </h2>
          <button
            onClick={() => store.syncEpFromPpto()}
            className="text-[10px] font-oswald uppercase font-bold border border-[var(--border-default)] px-2 py-1 hover:bg-[var(--border-default)] hover:text-[var(--text-inverse)] transition-colors text-[var(--text-primary)]"
          >
            Sincronizar desde presupuesto
          </button>
        </div>

        <div className="p-4">
          <p className="mb-4 text-[10px] text-[var(--text-muted)] leading-relaxed bg-[var(--bg-base)] p-2 border-l-2 border-[var(--primary)]">
            <strong className="font-oswald uppercase text-[var(--text-primary)]">
              Mejor práctica:
            </strong>{" "}
            cantidad contratada = presupuesto. Avance = lo ejecutado y medido.
            Valorizado = avance × PU. Saldo = contratado − avance.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-lg mb-6">
            <Field
              label="Nº estado de pago"
              value={store.epNum}
              onChange={(v: string | number) => store.setField("epNum", String(v))}
            />
            <Field
              label="Periodo"
              value={store.epPeriodo}
              onChange={(v: string | number) => store.setField("epPeriodo", String(v))}
            />
            <Field
              label="% retención"
              value={store.epRet}
              onChange={(v: string | number) => store.setField("epRet", Number(v))}
              type="number"
              step="0.5"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[800px]">
              <thead>
                <tr>
                  <th className="text-left font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-24">
                    Código
                  </th>
                  <th className="text-left font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1">
                    Partida
                  </th>
                  <th className="text-center font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-16">
                    Und
                  </th>
                  <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-20">
                    Contratado
                  </th>
                  <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-20">
                    Avance
                  </th>
                  <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-24">
                    PU
                  </th>
                  <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-28">
                    Valorizado
                  </th>
                  <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-20">
                    Saldo und
                  </th>
                </tr>
              </thead>
              <tbody>
                {store.ep.map((r: EpRow) => {
                  const val = r.av * r.p;
                  const saldo = r.q - r.av;
                  return (
                    <tr
                      key={r.id}
                      className="border-b border-dashed border-[var(--border-subtle)]"
                    >
                      <td className="p-1">{r.c}</td>
                      <td className="p-1 font-bold">{r.d}</td>
                      <td className="p-1 text-center">{r.u}</td>
                      <td className="p-1 text-right font-mono">{r.q}</td>
                      <td className="p-1">
                        <input
                          type="number"
                          className="w-full bg-transparent outline-none border-b border-[var(--border-default)] focus:border-b-2 focus:border-[var(--primary)] text-right font-mono font-bold text-[var(--primary-hover)]"
                          value={r.av || ""}
                          onChange={(e) =>
                            store.updateEpRow(r.id, Number(e.target.value))
                          }
                        />
                      </td>
                      <td className="p-1 text-right font-mono">
                        {formatCLPCanonical(Math.round(r.p))}
                      </td>
                      <td className="p-1 text-right font-bold text-[var(--primary-hover)]">
                        {formatCLPCanonical(Math.round(val))}
                      </td>
                      <td
                        className={`p-1 text-right font-mono font-bold ${saldo < 0 ? "text-[var(--status-danger-text)]" : ""}`}
                      >
                        {saldo}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-[var(--bg-base)] font-bold border-t border-[var(--border-default)]">
                  <td
                    colSpan={6}
                    className="p-2 uppercase font-oswald tracking-widest text-[var(--text-muted)]"
                  >
                    TOTAL VALORIZADO
                  </td>
                  <td className="p-2 text-right text-[var(--primary-hover)]">
                    {formatCLPCanonical(Math.round(store.epVal))}
                  </td>
                  <td></td>
                </tr>
                <tr style={{ background: "var(--bg-base)" }} className="font-bold">
                  <td
                    colSpan={6}
                    className="p-2 uppercase font-oswald tracking-widest text-[var(--text-muted)]"
                  >
                    Retención ({store.epRet}%)
                  </td>
                  <td className="p-2 text-right text-[var(--status-danger-text)]">
                    {formatCLPCanonical(Math.round(store.epRetM))}
                  </td>
                  <td></td>
                </tr>
                <tr className="bg-[var(--ink)] text-[var(--text-inverse)] font-bold border-t-4 border-[var(--primary)]">
                  <td
                    colSpan={6}
                    className="p-3 uppercase font-oswald tracking-widest text-[var(--text-muted)]"
                  >
                    LÍQUIDO A PAGO
                  </td>
                  <td className="p-3 text-right text-lg text-[var(--primary)]">
                    {formatCLPCanonical(Math.round(store.epLiq))}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

function Field({ label, value, onChange, type = "text", step }: { label: string; value: string | number; onChange: (v: string) => void; type?: string; step?: string | number }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="estados-pago-tab-campo-1" className="font-oswald text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
        {label}
      </label>
      <input id="estados-pago-tab-campo-1"
        type={type}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-transparent border-b border-[var(--border-default)] py-1 px-1 font-mono text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] focus:border-b-4 transition-colors"
      />
    </div>
  );
}
