import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import React from "react";
import { useApuPptoStore, PptoRow } from "@/hooks/useApuPptoStore";

export function PresupuestoTab() {
  const store = useApuPptoStore();

  return (
    <div className="flex flex-col gap-4">
      <section style={{ background: "var(--bg-surface)" }} className="border border-[var(--border-default)] shadow-sm relative">
        <div className="absolute -top-3 left-3 bg-[var(--primary)] text-[var(--text-inverse)] text-[10px] font-bold px-2 py-1 uppercase font-oswald border border-[var(--border-default)]">
          Itemizado
        </div>

        <div className="flex flex-wrap justify-between items-center gap-2 px-4 py-3 border-b border-[var(--border-default)] mt-4">
          <h2 className="font-oswald text-sm font-bold uppercase tracking-wide">
            Presupuesto
          </h2>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => store.addPptoRow("C")}
              className="text-[10px] font-oswald uppercase font-bold border border-[var(--border-default)] px-2 py-1 hover:bg-[var(--ink)] hover:text-[var(--text-inverse)] transition-colors text-[var(--text-primary)]"
            >
              + Sección
            </button>
            <button
              onClick={() => store.addPptoRow("S")}
              className="text-[10px] font-oswald uppercase font-bold border border-[var(--border-default)] px-2 py-1 hover:bg-[var(--ink)] hover:text-[var(--text-inverse)] transition-colors text-[var(--text-primary)]"
            >
              + Subsección
            </button>
            <button
              onClick={() => store.addPptoRow("P")}
              className="text-[10px] font-oswald uppercase font-bold border border-[var(--border-default)] px-2 py-1 hover:bg-[var(--ink)] hover:text-[var(--text-inverse)] transition-colors text-[var(--text-primary)]"
            >
              + Partida
            </button>
          </div>
        </div>

        <div className="p-4">
          <p className="mb-4 text-[10px] text-[var(--text-muted)] leading-relaxed bg-[var(--bg-base)] p-2 border-l-2 border-[var(--primary)]">
            <strong className="font-oswald uppercase text-[var(--text-primary)]">
              Secciones.
            </strong>{" "}
            Solo <b>partidas</b> suman al costo directo. El PU puede venir del
            APU (botón aplicar).
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[700px]">
              <thead>
                <tr>
                  <th className="text-left font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-24">
                    Código
                  </th>
                  <th className="text-left font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1">
                    Descripción
                  </th>
                  <th className="text-center font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-16">
                    Und
                  </th>
                  <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-20">
                    Cant.
                  </th>
                  <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-24">
                    P.Unit
                  </th>
                  <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-28">
                    Total
                  </th>
                  <th className="w-8 border-b border-[var(--border-default)]"></th>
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
                            ? "bg-[var(--bg-base)] font-bold border-b border-[var(--border-default)]"
                            : "font-bold border-t border-[var(--border-default)]"
                        }
                      >
                        <td className="p-1">
                          <input
                            className="w-full bg-transparent outline-none foco-visible font-mono font-bold text-[var(--text-primary)]"
                            value={r.c}
                            onChange={(e) =>
                              store.updatePptoRow(r.id, "c", e.target.value)
                            }
                          />
                        </td>
                        <td colSpan={4} className="p-1">
                          <input
                            className="w-full bg-transparent outline-none foco-visible font-mono font-bold text-[var(--text-primary)]"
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
                            className="text-[var(--status-danger-text)] font-bold text-[10px] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-text)] px-1"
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
                      className="border-b border-dashed border-[var(--border-subtle)]"
                    >
                      <td className="p-1">
                        <input
                          className="w-full bg-transparent outline-none border-b border-transparent focus:border-[var(--border-default)]"
                          value={r.c}
                          onChange={(e) =>
                            store.updatePptoRow(r.id, "c", e.target.value)
                          }
                        />
                      </td>
                      <td className="p-1">
                        <input
                          className="w-full bg-transparent outline-none border-b border-transparent focus:border-[var(--border-default)]"
                          value={r.d}
                          onChange={(e) =>
                            store.updatePptoRow(r.id, "d", e.target.value)
                          }
                        />
                      </td>
                      <td className="p-1">
                        <input
                          className="w-full bg-transparent outline-none border-b border-transparent focus:border-[var(--border-default)] text-center"
                          value={r.u}
                          onChange={(e) =>
                            store.updatePptoRow(r.id, "u", e.target.value)
                          }
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          className="w-full bg-transparent outline-none border-b border-transparent focus:border-[var(--border-default)] text-right"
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
                          className="w-full bg-transparent outline-none border-b border-transparent focus:border-[var(--border-default)] text-right"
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
                          className="text-[var(--status-danger-text)] font-bold text-[10px] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-text)] px-1"
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-[var(--ink)] text-[var(--text-inverse)] font-bold border-t-4 border-[var(--primary)]">
                  <td
                    colSpan={5}
                    className="p-3 uppercase font-oswald tracking-widest text-[var(--text-muted)]"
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
