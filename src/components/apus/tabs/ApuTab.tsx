import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import React from "react";
import { useApuPptoStore, ApuResource } from "@/hooks/useApuPptoStore";
import { B2BButton } from "@/components/b2b/B2BButton";

export function ApuTab() {
  const store = useApuPptoStore();

  return (
    <div className="flex flex-col gap-4">
      <section style={{ background: "var(--bg-surface)" }} className="border border-[var(--border-default)] shadow-sm relative">
        <div className="absolute -top-3 left-3 bg-[var(--primary)] text-[var(--text-inverse)] text-[10px] font-bold px-2 py-1 uppercase font-oswald border border-[var(--border-default)]">
          APU
        </div>

        <div className="p-4 pt-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Field
              label="Nº ítem"
              value={store.apuCod}
              onChange={(v: string | number) => store.setField("apuCod", String(v))}
              placeholder="Ej: 1.1.1.-"
            />
            <Field
              label="Partida"
              value={store.apuDesc}
              onChange={(v: string | number) => store.setField("apuDesc", String(v))}
              placeholder="Nombre de la partida"
            />
            <Field
              label="Unidad"
              value={store.apuUnd}
              onChange={(v: string | number) => store.setField("apuUnd", String(v))}
              placeholder="M2, M3, KG..."
            />
            <Field
              label="Leyes sociales %"
              value={store.apuLeyes}
              onChange={(v: string | number) => store.setField("apuLeyes", Number(v))}
              type="number"
            />
          </div>

          <div style={{ background: "var(--bg-base)" }} className="flex flex-wrap gap-2 items-center my-4 p-3 border-2 border-[var(--border-subtle)] border-dashed">
            <span className="text-xs font-bold font-oswald uppercase text-[var(--text-primary)]">
              Acciones APU:
            </span>
            <button
              onClick={() => store.loadDemoData()}
              style={{ background: "var(--bg-surface)" }} className="border border-[var(--border-default)] px-3 py-1 font-oswald text-[10px] uppercase font-bold translate-y-[1px] "
            >
              Cargar Proyecto Ejemplo (ULAGOS)
            </button>
            <B2BButton
              onClick={() => store.applyApuToPpto()}
              tamano="sm"
            >
              Aplicar PU → Presupuesto
            </B2BButton>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-3xl">
            <Field
              label="Pérdidas materiales %"
              value={store.apuPerd}
              onChange={(v: string | number) => store.setField("apuPerd", Number(v))}
              type="number"
            />
            <Field
              label="Factor de ajuste obra"
              value={store.apuAjuste}
              onChange={(v: string | number) => store.setField("apuAjuste", Number(v))}
              type="number"
              step="0.01"
            />
            <Field
              label="Justificación ajuste"
              value={store.apuAjusteNota}
              onChange={(v: string | number) => store.setField("apuAjusteNota", String(v))}
            />
          </div>

          <p className="mt-4 text-[10px] text-[var(--text-muted)] leading-relaxed">
            <strong className="font-oswald uppercase">Factor de ajuste:</strong>{" "}
            multiplica el rendimiento de ficha de las 4 categorías (Materiales,
            Equipos, Mano de obra, Varios) — ej. 1.08 = +8% por terreno/acceso
            difícil. No inventes: anota por qué.
          </p>
        </div>
      </section>

      {/* A. Materiales */}
      <ResourceTable
        title="A · Materiales"
        type="mat"
        items={store.mat}
        subtotal={store.apuSubMat}
        store={store}
        isMo={false}
      />

      {/* B. Equipos */}
      <ResourceTable
        title="B · Equipos"
        type="eq"
        items={store.eq}
        subtotal={store.apuSubEq}
        store={store}
        isMo={false}
      />

      {/* C. Mano de Obra */}
      <ResourceTable
        title="C · Mano de Obra"
        type="mo"
        items={store.mo}
        subtotal={store.apuSubMo}
        store={store}
        isMo={true}
        leyes={store.apuLeyesM}
        leyesPct={store.apuLeyes}
      />

      {/* D. Varios */}
      <ResourceTable
        title="D · Varios"
        type="va"
        items={store.va}
        subtotal={store.apuSubVar}
        store={store}
        isMo={false}
        footerNode={
          <div className="mt-4 bg-[var(--ink)] text-[var(--text-inverse)] p-3 flex flex-wrap justify-between items-center gap-2 font-mono">
            <span className="text-xs uppercase font-oswald tracking-widest text-[var(--text-muted)]">
              Costo Directo Unitario (APU Ajustado)
            </span>
            <span className="text-xl font-bold text-[var(--primary)]">
              {formatCLPCanonical(Math.round(store.apuCD))}
            </span>
          </div>
        }
      />
    </div>
  );
}

function ResourceTable({
  title,
  type,
  items,
  subtotal,
  store,
  isMo,
  leyes,
  leyesPct,
  footerNode,
}: {
  title: string;
  type: "mat" | "eq" | "mo" | "va";
  items: ApuResource[];
  subtotal: number;
  store: ReturnType<typeof useApuPptoStore.getState>;
  isMo?: boolean;
  leyes?: number;
  leyesPct?: number;
  footerNode?: React.ReactNode;
}) {
  return (
    <section style={{ background: "var(--bg-surface)" }} className="border border-[var(--border-default)] shadow-sm">
      <div className="flex flex-wrap justify-between items-center gap-2 px-3 py-2 border-b border-[var(--border-default)]">
        <h2 className="font-oswald text-sm font-bold uppercase tracking-wide">
          {title}
        </h2>
        <button
          onClick={() => store.addApuResource(type)}
          className="text-[10px] font-oswald uppercase font-bold border border-[var(--border-default)] px-2 py-1 hover:bg-[var(--ink)] hover:text-[var(--text-inverse)] transition-colors"
        >
          + Renglón
        </button>
      </div>
      <div className="p-2 overflow-x-auto">
        <table className="w-full text-xs min-w-[500px]">
          <thead>
            <tr>
              <th className="text-left font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1">
                Descripción
              </th>
              <th className="text-left font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-16">
                Und
              </th>
              <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-20">
                Rend.
              </th>
              <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-24">
                {isMo ? "Jornal" : "P.Unit"}
              </th>
              <th className="text-right font-oswald uppercase text-[var(--text-muted)] border-b border-[var(--border-default)] pb-1 px-1 w-28">
                Total
              </th>
              <th className="w-8 border-b border-[var(--border-default)]"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((it: ApuResource) => {
              const rowTotal = it.r * it.p;
              return (
                <tr
                  key={it.id}
                  className="border-b border-dashed border-[var(--border-subtle)]"
                >
                  <td className="p-1">
                    <input
                      className="w-full bg-transparent border-b border-transparent focus:border-[var(--border-default)] outline-none"
                      value={it.d}
                      onChange={(e) =>
                        store.updateApuResource(
                          type,
                          it.id,
                          "d",
                          e.target.value,
                        )
                      }
                    />
                  </td>
                  <td className="p-1">
                    <input
                      className="w-full bg-transparent border-b border-transparent focus:border-[var(--border-default)] outline-none text-center"
                      value={it.u}
                      onChange={(e) =>
                        store.updateApuResource(
                          type,
                          it.id,
                          "u",
                          e.target.value,
                        )
                      }
                    />
                  </td>
                  <td className="p-1">
                    <input
                      type="number"
                      className="w-full bg-transparent border-b border-transparent focus:border-[var(--border-default)] outline-none text-right font-mono"
                      value={it.r || ""}
                      onChange={(e) =>
                        store.updateApuResource(
                          type,
                          it.id,
                          "r",
                          Number(e.target.value),
                        )
                      }
                    />
                  </td>
                  <td className="p-1">
                    <input
                      type="number"
                      className="w-full bg-transparent border-b border-transparent focus:border-[var(--border-default)] outline-none text-right font-mono"
                      value={it.p || ""}
                      onChange={(e) =>
                        store.updateApuResource(
                          type,
                          it.id,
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
                      onClick={() => store.removeApuResource(type, it.id)}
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
            {isMo && (
              <tr>
                <td colSpan={4} className="p-1 text-left">
                  Leyes sociales ({leyesPct}%)
                </td>
                <td className="p-1 text-right font-bold text-[var(--primary-hover)]">
                  {formatCLPCanonical(Math.round(leyes ?? 0))}
                </td>
                <td></td>
              </tr>
            )}
            <tr style={{ background: "var(--bg-base)" }} className="font-bold">
              <td colSpan={4} className="p-2 border-t border-[var(--border-default)]">
                Subtotal {title} + ajuste
              </td>
              <td className="p-2 text-right border-t border-[var(--border-default)] text-[var(--primary-hover)]">
                {formatCLPCanonical(Math.round(subtotal))}
              </td>
              <td className="border-t border-[var(--border-default)]"></td>
            </tr>
          </tfoot>
        </table>
      </div>
      {footerNode}
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  step,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  step?: string | number;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="apu-tab-campo-1" className="font-oswald text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
        {label}
      </label>
      <input id="apu-tab-campo-1"
        type={type}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-transparent border-b border-[var(--border-default)] py-1 px-1 font-mono text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] focus:border-b-4 transition-colors"
      />
    </div>
  );
}
