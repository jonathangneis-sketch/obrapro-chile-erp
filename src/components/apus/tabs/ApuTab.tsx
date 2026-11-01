import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import React from "react";
import { useApuPptoStore, ApuResource } from "@/hooks/useApuPptoStore";

export function ApuTab() {
  const store = useApuPptoStore();

  return (
    <div className="flex flex-col gap-4">
      <section className="bg-[#f4ecda] border-2 border-[#2b2318] shadow-[5px_6px_0_rgba(0,0,0,0.18)] relative">
        <div className="absolute -top-3 left-3 bg-[var(--primary)] text-[#f4ecda] text-[10px] font-bold px-2 py-1 uppercase font-oswald border-2 border-[#2b2318]">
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

          <div className="flex flex-wrap gap-2 items-center my-4 p-3 bg-[#eee2c6] border-2 border-[#cabb96] border-dashed">
            <span className="text-xs font-bold font-oswald uppercase text-[#2b2318]">
              Acciones APU:
            </span>
            <button
              onClick={() => store.loadDemoData()}
              className="bg-[var(--bg-surface)] border-2 border-[#2b2318] px-3 py-1 font-oswald text-[10px] uppercase font-bold shadow-[2px_2px_0_0_#2b2318] active:translate-y-[1px] active:shadow-[1px_1px_0_0_#2b2318]"
            >
              Cargar Proyecto Ejemplo (ULAGOS)
            </button>
            <button
              onClick={() => store.applyApuToPpto()}
              className="bg-[var(--primary)] text-[var(--bg-surface)] border-2 border-[#2b2318] px-3 py-1 font-oswald text-[10px] uppercase font-bold shadow-[2px_2px_0_0_#2b2318] active:translate-y-[1px] active:shadow-[1px_1px_0_0_#2b2318]"
            >
              Aplicar PU → Presupuesto
            </button>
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

          <p className="mt-4 text-[10px] text-[#5c5138] leading-relaxed">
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
          <div className="mt-4 bg-[#1f1c18] text-[#f4ecda] p-3 flex flex-wrap justify-between items-center gap-2 font-mono">
            <span className="text-xs uppercase font-oswald tracking-widest text-[#cabb96]">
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
}: any) {
  return (
    <section className="bg-[#f4ecda] border-2 border-[#2b2318] shadow-[5px_6px_0_rgba(0,0,0,0.18)]">
      <div className="flex flex-wrap justify-between items-center gap-2 px-3 py-2 border-b-2 border-[#2b2318] bg-[var(--bg-surface)]">
        <h2 className="font-oswald text-sm font-bold uppercase tracking-wide">
          {title}
        </h2>
        <button
          onClick={() => store.addApuResource(type)}
          className="text-[10px] font-oswald uppercase font-bold border-2 border-[#2b2318] px-2 py-1 hover:bg-[#2b2318] hover:text-[#f4ecda] transition-colors"
        >
          + Renglón
        </button>
      </div>
      <div className="p-2 overflow-x-auto">
        <table className="w-full text-xs min-w-[500px]">
          <thead>
            <tr>
              <th className="text-left font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1">
                Descripción
              </th>
              <th className="text-left font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-16">
                Und
              </th>
              <th className="text-right font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-20">
                Rend.
              </th>
              <th className="text-right font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-24">
                {isMo ? "Jornal" : "P.Unit"}
              </th>
              <th className="text-right font-oswald uppercase text-[#5c5138] border-b-2 border-[#2b2318] pb-1 px-1 w-28">
                Total
              </th>
              <th className="w-8 border-b-2 border-[#2b2318]"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((it: ApuResource) => {
              const rowTotal = it.r * it.p;
              return (
                <tr
                  key={it.id}
                  className="border-b border-dashed border-[#cabb96]"
                >
                  <td className="p-1">
                    <input
                      className="w-full bg-transparent border-b border-transparent focus:border-[#2b2318] outline-none"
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
                      className="w-full bg-transparent border-b border-transparent focus:border-[#2b2318] outline-none text-center"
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
                      className="w-full bg-transparent border-b border-transparent focus:border-[#2b2318] outline-none text-right font-mono"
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
                      className="w-full bg-transparent border-b border-transparent focus:border-[#2b2318] outline-none text-right font-mono"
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
            {isMo && (
              <tr>
                <td colSpan={4} className="p-1 text-left">
                  Leyes sociales ({leyesPct}%)
                </td>
                <td className="p-1 text-right font-bold text-[var(--primary-hover)]">
                  {formatCLPCanonical(Math.round(leyes))}
                </td>
                <td></td>
              </tr>
            )}
            <tr className="bg-[#eee2c6] font-bold">
              <td colSpan={4} className="p-2 border-t-2 border-[#2b2318]">
                Subtotal {title} + ajuste
              </td>
              <td className="p-2 text-right border-t-2 border-[#2b2318] text-[var(--primary-hover)]">
                {formatCLPCanonical(Math.round(subtotal))}
              </td>
              <td className="border-t-2 border-[#2b2318]"></td>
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
}: any) {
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
        placeholder={placeholder}
        className="w-full bg-transparent border-b-2 border-[#2b2318] py-1 px-1 font-mono text-[14px] text-[#2b2318] focus:outline-none focus:border-[var(--primary)] focus:border-b-4 transition-all"
      />
    </div>
  );
}
