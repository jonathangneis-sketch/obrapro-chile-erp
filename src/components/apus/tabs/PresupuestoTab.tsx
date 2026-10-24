import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import React from "react";
import { useApuPptoStore, PptoRow } from "@/hooks/useApuPptoStore";

export function PresupuestoTab() {
  const store = useApuPptoStore();

  return (
    <div className="flex flex-col gap-4">
      <section className="bg-[#f4ecda] border-2 border-[#2b2318] shadow-[5px_6px_0_rgba(0,0,0,0.18)] relative">
        <div className="absolute -top-3 left-3 bg-[var(--primary)] text-[#f4ecda] text-[10px] font-bold px-2 py-1 uppercase font-oswald border-2 border-[#2b2318]">
          Itemizado
        </div>

        <div className="flex flex-wrap justify-between items-center gap-2 px-4 py-3 border-b-2 border-[#2b2318] bg-[var(--bg-surface)] mt-4">
          <h2 className="font-oswald text-sm font-bold uppercase tracking-wide">
            Presupuesto NCh 1156
          </h2>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => store.addPptoRow("C")}
              className="text-[10px] font-oswald uppercase font-bold border-2 border-[#2b2318] px-2 py-1 hover:bg-[#2b2318] hover:text-[#f4ecda] transition-colors bg-[var(--bg-surface)]"
            >
              + Sección
            </button>
            <button
              onClick={() => store.addPptoRow("S")}
              className="text-[10px] font-oswald uppercase font-bold border-2 border-[#2b2318] px-2 py-1 hover:bg-[#2b2318] hover:text-[#f4ecda] transition-colors bg-[var(--bg-surface)]"
            >
              + Subsección
            </button>
            <button
              onClick={() => store.addPptoRow("P")}
              className="text-[10px] font-oswald uppercase font-bold border-2 border-[#2b2318] px-2 py-1 hover:bg-[#2b2318] hover:text-[#f4ecda] transition-colors bg-[var(--bg-surface)]"
            >
              + Partida
            </button>
          </div>
        </div>

        <div className="p-4">
          <p className="mb-4 text-[10px] text-[#5c5138] leading-relaxed bg-[#eee2c6] p-2 border-l-2 border-[var(--primary)]">
            <strong className="font-oswald uppercase text-[#2b2318]">
              Secciones NCh 1156.
            </strong>{" "}
            Solo <b>partidas</b> suman al costo directo. El PU puede venir del
            APU (botón aplicar).
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[700px]">
              <thead>
                <tr>
                  <th className="text-left font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-24">
                    Código
                  </th>
                  <th className="text-left font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1">
                    Descripción
                  </th>
                  <th className="text-center font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-16">
                    Und
                  </th>
                  <th className="text-right font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-20">
                    Cant.
                  </th>
                  <th className="text-right font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-24">
                    P.Unit
                  </th>
                  <th className="text-right font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-28">
                    Total
                  </th>
                  <th className="w-8 border-b-2 border-[#2b2318]"></th>
                </tr>
              </thead>
              <tbody>
                {store.rows.map((r: PptoRow) => {
                  if (r.t === "C" || r.t === "S") {
                    const isCap = r.t === "C";
                    return (
                      <tr
                        key={r.id}
                        className={
                          isCap
                            ? "bg-[#eee2c6] font-bold border-b-2 border-[#2b2318]"
                            : "font-bold border-t-2 border-[#2b2318]"
                        }
                      >
                        <td className="p-1">
                          <input
                            className="w-full bg-transparent outline-none font-mono font-bold text-[#2b2318]"
                            value={r.c}
                            onChange={(e) =>
                              store.updatePptoRow(r.id, "c", e.target.value)
                            }
                          />
                        </td>
                        <td colSpan={4} className="p-1">
                          <input
                            className="w-full bg-transparent outline-none font-mono font-bold text-[#2b2318]"
                            value={r.d}
                            onChange={(e) =>
                              store.updatePptoRow(r.id, "d", e.target.value)
                            }
                          />
                        </td>
                        <td></td>
                        <td className="p-1 text-center">
                          <button
                            onClick={() => store.removePptoRow(r.id)}
                            className="text-[#a53410] font-bold text-[10px] hover:bg-[#a53410] hover:text-[var(--bg-surface)] px-1"
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    );
                  }
                  const rowTotal = r.q * r.p;
                  return (
                    <tr
                      key={r.id}
                      className="border-b border-dashed border-[#cabb96]"
                    >
                      <td className="p-1">
                        <input
                          className="w-full bg-transparent outline-none border-b border-transparent focus:border-[#2b2318]"
                          value={r.c}
                          onChange={(e) =>
                            store.updatePptoRow(r.id, "c", e.target.value)
                          }
                        />
                      </td>
                      <td className="p-1">
                        <input
                          className="w-full bg-transparent outline-none border-b border-transparent focus:border-[#2b2318]"
                          value={r.d}
                          onChange={(e) =>
                            store.updatePptoRow(r.id, "d", e.target.value)
                          }
                        />
                      </td>
                      <td className="p-1">
                        <input
                          className="w-full bg-transparent outline-none border-b border-transparent focus:border-[#2b2318] text-center"
                          value={r.u}
                          onChange={(e) =>
                            store.updatePptoRow(r.id, "u", e.target.value)
                          }
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          className="w-full bg-transparent outline-none border-b border-transparent focus:border-[#2b2318] text-right"
                          value={r.q || ""}
                          onChange={(e) =>
                            store.updatePptoRow(
                              r.id,
                              "q",
                              Number(e.target.value),
                            )
                          }
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          className="w-full bg-transparent outline-none border-b border-transparent focus:border-[#2b2318] text-right"
                          value={r.p || ""}
                          onChange={(e) =>
                            store.updatePptoRow(
                              r.id,
                              "p",
                              Number(e.target.value),
                            )
                          }
                        />
                      </td>
                      <td className="p-1 text-right font-bold text-[var(--primary-hover)]">
                        {formatCLPCanonical(Math.round(rowTotal))}
                      </td>
                      <td className="p-1 text-center">
                        <button
                          onClick={() => store.removePptoRow(r.id)}
                          className="text-[#a53410] font-bold text-[10px] hover:bg-[#a53410] hover:text-[var(--bg-surface)] px-1"
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-[#1f1c18] text-[#f4ecda] font-bold border-t-4 border-[var(--primary)]">
                  <td
                    colSpan={5}
                    className="p-3 uppercase font-oswald tracking-widest text-[#cabb96]"
                  >
                    Subtotal Costo Directo
                  </td>
                  <td className="p-3 text-right text-lg text-[var(--primary)]">
                    {formatCLPCanonical(Math.round(store.pptoCD))}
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
