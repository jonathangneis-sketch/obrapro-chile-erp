import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import React from "react";
import { useApuPptoStore, EpRow } from "@/hooks/useApuPptoStore";

export function EstadosPagoTab() {
  const store = useApuPptoStore();

  return (
    <div className="flex flex-col gap-4">
      <section className="bg-[#f4ecda] border-2 border-[#2b2318] shadow-[5px_6px_0_rgba(0,0,0,0.18)] relative">
        <div className="absolute -top-3 left-3 bg-[var(--primary)] text-[#f4ecda] text-[10px] font-bold px-2 py-1 uppercase font-oswald border-2 border-[#2b2318]">
          E.Pago
        </div>

        <div className="flex flex-wrap justify-between items-center gap-2 px-4 py-3 border-b-2 border-[#2b2318] bg-[var(--bg-surface)] mt-4">
          <h2 className="font-oswald text-sm font-bold uppercase tracking-wide">
            Estado de pago · ejecución
          </h2>
          <button
            onClick={() => store.syncEpFromPpto()}
            className="text-[10px] font-oswald uppercase font-bold border-2 border-[#2b2318] px-2 py-1 hover:bg-[#2b2318] hover:text-[#f4ecda] transition-colors bg-[var(--bg-surface)]"
          >
            Sincronizar desde presupuesto
          </button>
        </div>

        <div className="p-4">
          <p className="mb-4 text-[10px] text-[#5c5138] leading-relaxed bg-[#eee2c6] p-2 border-l-2 border-[var(--primary)]">
            <strong className="font-oswald uppercase text-[#2b2318]">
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
                  <th className="text-left font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-24">
                    Código
                  </th>
                  <th className="text-left font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1">
                    Partida
                  </th>
                  <th className="text-center font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-16">
                    Und
                  </th>
                  <th className="text-right font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-20">
                    Contratado
                  </th>
                  <th className="text-right font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-20">
                    Avance
                  </th>
                  <th className="text-right font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-24">
                    PU
                  </th>
                  <th className="text-right font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-28">
                    Valorizado
                  </th>
                  <th className="text-right font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-20">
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
                      className="border-b border-dashed border-[#cabb96]"
                    >
                      <td className="p-1">{r.c}</td>
                      <td className="p-1 font-bold">{r.d}</td>
                      <td className="p-1 text-center">{r.u}</td>
                      <td className="p-1 text-right font-mono">{r.q}</td>
                      <td className="p-1">
                        <input
                          type="number"
                          className="w-full bg-transparent outline-none border-b border-[#2b2318] focus:border-b-2 focus:border-[var(--primary)] text-right font-mono font-bold text-[var(--primary-hover)]"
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
                        className={`p-1 text-right font-mono font-bold ${saldo < 0 ? "text-[#a53410]" : ""}`}
                      >
                        {saldo}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-[#eee2c6] font-bold border-t-2 border-[#2b2318]">
                  <td
                    colSpan={6}
                    className="p-2 uppercase font-oswald tracking-widest text-[#5c5138]"
                  >
                    TOTAL VALORIZADO
                  </td>
                  <td className="p-2 text-right text-[var(--primary-hover)]">
                    {formatCLPCanonical(Math.round(store.epVal))}
                  </td>
                  <td></td>
                </tr>
                <tr className="bg-[#eee2c6] font-bold">
                  <td
                    colSpan={6}
                    className="p-2 uppercase font-oswald tracking-widest text-[#5c5138]"
                  >
                    Retención ({store.epRet}%)
                  </td>
                  <td className="p-2 text-right text-[#a53410]">
                    {formatCLPCanonical(Math.round(store.epRetM))}
                  </td>
                  <td></td>
                </tr>
                <tr className="bg-[#1f1c18] text-[#f4ecda] font-bold border-t-4 border-[var(--primary)]">
                  <td
                    colSpan={6}
                    className="p-3 uppercase font-oswald tracking-widest text-[#cabb96]"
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
