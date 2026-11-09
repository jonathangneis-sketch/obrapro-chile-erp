import React from "react";
import { TrendingUp } from "lucide-react";
import { MONO, pesos } from "@/components/engineering/presupuesto/apuShared";

interface ApuResumenHeroProps {
  totales: {
    n: number;
    totalMat: number;
    totalMO: number;
    totalHerr: number;
    pctMat: number;
    pctMO: number;
    pctHerr: number;
    costoDirecto: number;
  };
  leyesPct: number;
}

export function ApuResumenHero({ totales, leyesPct }: ApuResumenHeroProps) {
  return (
    <div className="border border-[var(--border-default)] overflow-hidden">
      {/* Barra título */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 @xl:px-5 py-3 bg-[var(--ink)] text-[var(--text-inverse)]">
        <div className="flex items-center gap-2">
          <TrendingUp size={13} className="text-[var(--primary)]" />
          <span className="text-[11.5px] font-black uppercase tracking-widest text-[var(--text-inverse)]">
            Resumen APU · NCh 353
          </span>
        </div>
        <span className="text-[10.5px] font-bold text-[var(--text-muted)]">
          {totales.n} partida{totales.n !== 1 ? "s" : ""} · LS {(leyesPct * 100).toFixed(0)}%
        </span>
      </div>

      {/* Tabla desglose */}
      <div className="overflow-x-auto">
        <table className="w-full bg-[var(--bg-surface)]">
          <tbody>
            {[
              {
                label: "Materiales",
                val: pesos(totales.totalMat),
                sub: `${totales.pctMat.toFixed(1)}% del costo directo`,
                color: "var(--text-primary)",
              },
              {
                label: "Mano de Obra + LS",
                val: pesos(totales.totalMO),
                sub: `${totales.pctMO.toFixed(1)}% · LS ${(leyesPct * 100).toFixed(0)}% incluido`,
                color: "var(--primary)",
              },
              {
                label: "Herramientas",
                val: pesos(totales.totalHerr),
                sub: `${totales.pctHerr.toFixed(1)}% del costo directo`,
                color: "var(--text-muted)",
              },
            ].map(({ label, val, sub, color }) => (
              <tr key={label} className="border-b border-[var(--border-subtle)]">
                <td className="px-5 py-2 text-[11.5px] text-[var(--text-muted)]">
                  {label}
                </td>
                <td
                  style={{
                    fontFamily: MONO,
                    color,
                  }}
                  className="px-5 py-2 text-right text-[12.5px] font-bold whitespace-nowrap"
                >
                  {val}
                </td>
                <td className="px-4 py-2 text-[10.5px] text-[var(--text-muted)]">
                  {sub}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Bottom-line hero */}
      <div className="flex flex-col @3xl:flex-row items-start @3xl:items-center justify-between gap-4 px-4 @xl:px-6 py-5 bg-[var(--ink)] text-[var(--text-inverse)] border-t border-[var(--border-default)]">
        {/* Izquierda: descripción */}
        <div>
          <p className="text-[10.5px] font-black uppercase tracking-widest mb-0.5 text-[var(--text-muted)]">
            ANÁLISIS DE PRECIOS UNITARIOS
          </p>
          <p className="text-[10.5px] font-semibold text-[var(--text-muted)]">
            Leyes Sociales {(leyesPct * 100).toFixed(0)}% (CT · DL 3.500 · Ley 16.744)
          </p>
        </div>

        {/* Centro: barras % visuales */}
        <div className="flex flex-col gap-2 w-full max-w-52 @3xl:w-52">
          {[
            { label: "MAT", pct: totales.pctMat, barClass: "bg-[var(--text-primary)]" },
            { label: "MO+LS", pct: totales.pctMO, barClass: "bg-[var(--primary)]" },
            { label: "HERR", pct: totales.pctHerr, barClass: "bg-[var(--border-strong)]" },
          ].map(({ label, pct, barClass }) => (
            <div key={label} className="flex items-center gap-2">
              <span
                style={{ fontFamily: MONO }}
                className="text-[9.5px] font-black text-[var(--text-muted)] w-9 shrink-0"
              >
                {label}
              </span>
              <div className="flex-1 h-1.5 overflow-hidden bg-[var(--border-default)]">
                <div
                  style={{ width: `${pct}%`, transition: "width 500ms" }}
                  className={`h-full ${barClass}`}
                />
              </div>
              <span
                style={{ fontFamily: MONO }}
                className="text-[9.5px] font-black text-[var(--text-inverse)] w-7 shrink-0 text-right"
              >
                {pct.toFixed(0)}%
              </span>
            </div>
          ))}
        </div>

        {/* Derecha: Costo Directo Total — HERO METRIC */}
        <div className="text-left @3xl:text-right min-w-0">
          <p className="text-[10.5px] font-black uppercase tracking-widest mb-0.5 text-[var(--text-muted)]">
            COSTO DIRECTO TOTAL
          </p>
          <p
            style={{
              fontFamily: MONO,
              fontSize: "clamp(20px, 2.5vw, 28px)",
            }}
            className="font-black tracking-tight text-[var(--primary)]"
          >
            {pesos(totales.costoDirecto)}
          </p>
          <p
            style={{ fontFamily: MONO }}
            className="text-[10.5px] mt-1 text-[var(--text-muted)]"
          >
            {totales.n} partida{totales.n !== 1 ? "s" : ""} · Mat+MO+Herr
          </p>
        </div>
      </div>
    </div>
  );
}
