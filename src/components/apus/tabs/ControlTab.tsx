import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import React from "react";
import { useApuPptoStore, CtrlRecurso, PptoRow } from "@/hooks/useApuPptoStore";

export function ControlTab() {
  const store = useApuPptoStore();

  const cantPartida = (cod: string) => {
    const row = store.rows.find((r: PptoRow) => r.t === "P" && r.c === cod);
    return row ? row.q : 0;
  };

  return (
    <div className="flex flex-col gap-4">
      <section style={{ background: "var(--bg-surface)" }} className="border border-[var(--border-default)] shadow-sm relative">
        <div className="absolute -top-3 left-3 bg-[var(--primary)] text-[var(--text-inverse)] text-[10px] font-bold px-2 py-1 uppercase font-oswald border border-[var(--border-default)]">
          Control
        </div>

        <div className="p-4 pt-6">
          <h2 className="font-oswald text-sm font-bold uppercase tracking-wide border-b border-[var(--border-default)] pb-2 mb-4">
            Techo de recursos (APU × cantidad)
          </h2>

          <p className="mb-6 text-[10px] text-[var(--text-muted)] leading-relaxed bg-[var(--bg-base)] p-2 border-l-2 border-[var(--primary)]">
            <strong className="font-oswald uppercase text-[var(--text-primary)]">
              Factor de ajuste de obra:
            </strong>{" "}
            presupuesto disponible para un recurso = rendimiento APU (ajustado)
            × cantidad de la partida. Si compras más, te sales del APU.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-sm mb-6">
            <Field
              label="Factor de ajuste global"
              value={store.ctrlAjuste}
              onChange={(v: string | number) => store.setField("ctrlAjuste", Number(v))}
              type="number"
              step="0.01"
            />
          </div>

          <div className="flex flex-col gap-2 mb-6">
            {store.recursos.map((rc: CtrlRecurso) => {
              const cant = cantPartida(rc.codPartida);
              const need = rc.rend * store.ctrlAjuste * cant;
              const disp = need * rc.punit;
              const gast = rc.gastado || 0;
              const sal = disp - gast;
              const pct =
                disp > 0 ? Math.min(100, Math.round((gast / disp) * 100)) : 0;
              const warn = sal < 0;

              return (
                <div
                  key={rc.id}
                  className={`flex flex-col md:flex-row justify-between items-start md:items-center gap-2 p-2 bg-[var(--bg-base)] border-l-[3px] ${warn ? "border-[var(--status-danger-border)]" : "border-[var(--status-success)]"} text-xs flex-wrap`}
                >
                  <div className="flex-1 min-w-0">
                    <strong className="font-oswald tracking-wide uppercase">
                      {rc.name}
                    </strong>
                    <br />
                    <span className="text-[var(--text-muted)] text-[10px] font-mono">
                      {need.toLocaleString("es-CL", {
                        maximumFractionDigits: 2,
                      })}{" "}
                      {rc.und} · techo {formatCLPCanonical(Math.round(disp))}
                      {warn && (
                        <strong className="text-[var(--status-danger-text)]">
                          {" "}
                          · ¡SOBRE APU!
                        </strong>
                      )}
                    </span>
                  </div>
                  <div className="w-full md:w-32 h-2 bg-[var(--border-default)] rounded-full overflow-hidden shrink-0 mt-2 md:mt-0">
                    <div
                      className={`h-full ${warn ? "bg-[var(--status-danger-border)]" : "bg-[var(--status-success)]"}`}
                      style={{ width: `${pct}%` }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[900px]">
              <thead>
                <tr>
                  <th className="text-left font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1">
                    Recurso
                  </th>
                  <th className="text-center font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-16">
                    Und
                  </th>
                  <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-20">
                    Rend.APU
                  </th>
                  <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-20">
                    Cant.Partida
                  </th>
                  <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-24">
                    Necesidad
                  </th>
                  <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-28">
                    $ Disponible
                  </th>
                  <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-28">
                    $ Gastado
                  </th>
                  <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-28">
                    Saldo $
                  </th>
                </tr>
              </thead>
              <tbody>
                {store.recursos.map((rc: CtrlRecurso) => {
                  const cant = cantPartida(rc.codPartida);
                  const need = rc.rend * store.ctrlAjuste * cant;
                  const disp = need * rc.punit;
                  const gast = rc.gastado || 0;
                  const sal = disp - gast;

                  return (
                    <tr
                      key={rc.id}
                      className="border-b border-dashed border-[var(--border-subtle)]"
                    >
                      <td className="p-1 font-bold">{rc.name}</td>
                      <td className="p-1 text-center">{rc.und}</td>
                      <td className="p-1 text-right font-mono">{rc.rend}</td>
                      <td className="p-1 text-right font-mono">{cant}</td>
                      <td className="p-1 text-right font-mono">
                        {need.toLocaleString("es-CL", {
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td className="p-1 text-right font-mono">
                        {formatCLPCanonical(Math.round(disp))}
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          className="w-full bg-transparent outline-none border-b border-[var(--border-default)] focus:border-b-2 focus:border-[var(--primary)] text-right font-mono font-bold text-[var(--status-danger-text)]"
                          value={rc.gastado || ""}
                          onChange={(e) =>
                            store.updateCtrlRecurso(
                              rc.id,
                              Number(e.target.value),
                            )
                          }
                        />
                      </td>
                      <td
                        className={`p-1 text-right font-mono font-bold ${sal < 0 ? "text-[var(--status-danger-text)]" : "text-[var(--status-success)]"}`}
                      >
                        {formatCLPCanonical(Math.round(sal))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  step,
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  type?: string;
  step?: string | number;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="control-tab-campo-1" className="font-oswald text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
        {label}
      </label>
      <input id="control-tab-campo-1"
        type={type}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-transparent border-b border-[var(--border-default)] py-1 px-1 font-mono text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] focus:border-b-4 transition-colors"
      />
    </div>
  );
}
