"use client";

import { useMemo } from "react";
import { formatCLP, formatNumeroDecimal } from "@/lib/formato";
import { B2BBadge, B2BButton, B2BEmptyState, B2BInput, B2BKpi, B2BSelect, B2BTable } from "@/components/b2b";
import { evaluarFinanciamiento, type CurvaAvance, type SupuestosFinanciamiento } from "@/lib/domain/licitaciones/estudio";
import type { EstudioOferta } from "@/lib/stores/useLicitacionesStore";

type Valores = NonNullable<EstudioOferta["financiamiento"]>;

interface Props {
  costoPropio: number | undefined;
  /** Mayor precio que gana según el estudio, si se pudo calcular. */
  precioSugerido?: number;
  valores: EstudioOferta["financiamiento"];
  onCambiar: (v: Valores) => void;
}

const TH = "px-4 py-2 text-left font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]";
const TITULO = "mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]";
const num = (v: string): number | undefined => {
  if (v.trim() === "") return undefined;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
};

type Campo = { k: Exclude<keyof Valores, "curva">; t: string; ayuda: string };
const CAMPOS: Campo[] = [
  { k: "precioNeto", t: "Precio de la oferta, neto (CLP)", ayuda: "El que estás evaluando" },
  { k: "plazoMeses", t: "Plazo de obra (meses)", ayuda: "Entero, según las bases" },
  { k: "anticipoPct", t: "Anticipo, % del precio", ayuda: "0 si las bases no lo contemplan" },
  { k: "retencionPct", t: "Retención en cada estado de pago, %", ayuda: "0 si no hay" },
  { k: "mesesLiberacionRetencion", t: "Meses para devolver la retención", ayuda: "Desde el último cobro" },
  { k: "diasPago", t: "Días de pago del estado de pago", ayuda: "Desde que lo emites hasta que cobras" },
  { k: "garantiaFielCumplimientoPct", t: "Boleta de fiel cumplimiento, %", ayuda: "Del precio, según las bases" },
  { k: "mesesGarantiaPostObra", t: "Meses de boleta después de la obra", ayuda: "Vigencia posterior exigida" },
  { k: "costoGarantiaAnualPct", t: "Costo anual de la boleta, %", ayuda: "Lo que cobra tu banco o aseguradora" },
  { k: "tasaFinanciamientoAnualPct", t: "Tasa anual de financiamiento, %", ayuda: "Costo de tu capital de trabajo" },
  { k: "liquidezDisponible", t: "Liquidez disponible para esta obra (CLP)", ayuda: "Opcional" },
];

const VALORES_VACIOS: Valores = {};

export default function FinanciamientoPanel({ costoPropio, precioSugerido, valores, onCambiar }: Props) {
  const v: Valores = valores ?? VALORES_VACIOS;
  const set = (p: Partial<Valores>) => onCambiar({ ...v, ...p });

  const entrada: SupuestosFinanciamiento | null = useMemo(() => {
    const req = CAMPOS.filter((c) => c.k !== "liquidezDisponible").every((c) => v[c.k] !== undefined);
    if (!req || costoPropio === undefined) return null;
    return {
      precioNeto: v.precioNeto!, costoPropio, plazoMeses: v.plazoMeses!, curva: v.curva ?? "LINEAL",
      anticipoPct: v.anticipoPct!, retencionPct: v.retencionPct!, mesesLiberacionRetencion: v.mesesLiberacionRetencion!,
      diasPago: v.diasPago!, garantiaFielCumplimientoPct: v.garantiaFielCumplimientoPct!, mesesGarantiaPostObra: v.mesesGarantiaPostObra!,
      costoGarantiaAnualPct: v.costoGarantiaAnualPct!, tasaFinanciamientoAnualPct: v.tasaFinanciamientoAnualPct!,
      liquidezDisponible: v.liquidezDisponible,
    };
  }, [v, costoPropio]);
  const r = useMemo(() => (entrada ? evaluarFinanciamiento(entrada) : null), [entrada]);

  return (
    <section aria-label="Financiamiento" className="space-y-4">
      <h4 className={TITULO}>5 · Financiamiento: capital de trabajo y garantías</h4>
      <p className="text-caption text-[var(--text-muted)]">
        Cuánto dinero hay que poner antes de cobrar y cuánto cuesta financiarlo. Nada viene precargado: los plazos, retenciones y tasas salen de las
        bases y de tu banco.
      </p>
      <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-3">
        {CAMPOS.map((c) => (
          <label key={c.k} className="grid gap-2 text-caption font-semibold text-[var(--text-primary)]">
            {c.t}
            <B2BInput inputMode="decimal" value={v[c.k] ?? ""} onChange={(e) => set({ [c.k]: num(e.target.value) } as Partial<Valores>)} />
            <span className="font-normal text-[var(--text-muted)]">{c.ayuda}</span>
          </label>
        ))}
        <label className="grid gap-2 text-caption font-semibold text-[var(--text-primary)]">
          Curva de avance
          <B2BSelect value={v.curva ?? "LINEAL"} onChange={(e) => set({ curva: e.target.value as CurvaAvance })}>
            <option value="LINEAL">Lineal</option>
            <option value="EN_S">En S (más gasto al medio)</option>
          </B2BSelect>
          <span className="font-normal text-[var(--text-muted)]">Supuesto del modelo</span>
        </label>
      </div>
      {precioSugerido !== undefined && v.precioNeto !== Math.round(precioSugerido) && (
        <B2BButton variant="outline" tamano="sm" onClick={() => set({ precioNeto: Math.round(precioSugerido) })}>
          Usar el mayor precio que gana ({formatCLP(Math.round(precioSugerido))})
        </B2BButton>
      )}

      {costoPropio === undefined ? (
        <B2BEmptyState titulo="Falta el costo propio" detalle="Ingrésalo o tráelo desde un presupuesto en la sección 2." />
      ) : !r ? (
        <B2BEmptyState titulo="Faltan datos para calcular" detalle="Completa todos los campos (usa 0 donde no aplique); solo la liquidez es opcional." />
      ) : r.errores.length > 0 ? (
        <ul className="space-y-2">{r.errores.map((x, i) => (<li key={i}><B2BBadge tono="alerta">{x}</B2BBadge></li>))}</ul>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 @3xl:grid-cols-4">
            <B2BKpi etiqueta="Capital de trabajo" valor={formatCLP(r.capitalDeTrabajo)} nota={r.mesDelPico === null ? "Nunca hay déficit" : `Pico en el mes ${r.mesDelPico}`} alerta={r.cubiertoPorLiquidez === false} />
            <B2BKpi etiqueta="Costo financiero" valor={formatCLP(r.costoFinanciamiento)} />
            <B2BKpi etiqueta="Boletas" valor={formatCLP(r.costoGarantias)} nota={`Garantizado ${formatCLP(r.montoGarantia)}`} />
            <B2BKpi etiqueta="Utilidad neta" valor={formatCLP(r.utilidadNeta)} nota={`Margen ${formatNumeroDecimal(r.margenNetoPct, 1)} %`} alerta={r.utilidadNeta <= 0} />
          </div>
          {r.cubiertoPorLiquidez !== null && (
            <B2BBadge tono={r.cubiertoPorLiquidez ? "ok" : "alerta"}>
              {r.cubiertoPorLiquidez ? "La liquidez disponible cubre el capital de trabajo." : `Faltan ${formatCLP(r.faltaLiquidez)} de liquidez para sostener la obra.`}
            </B2BBadge>
          )}
          <B2BTable className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-cuerpo">
              <thead>
                <tr className="border-b border-[var(--text-primary)] bg-[var(--bg-elevated)]">
                  <th className={TH}>Mes</th><th className={TH}>Gasto</th><th className={TH}>Cobro</th><th className={TH}>Neto</th><th className={TH}>Acumulado</th>
                </tr>
              </thead>
              <tbody>
                {r.flujo.map((m) => (
                  <tr key={m.mes} className="border-b border-[var(--border-subtle)]">
                    <td className="px-4 py-2 font-mono">{m.mes}</td>
                    <td className="px-4 py-2 font-mono">{formatCLP(m.gasto)}</td>
                    <td className="px-4 py-2 font-mono">{formatCLP(m.cobro)}</td>
                    <td className="px-4 py-2 font-mono">{formatCLP(m.neto)}</td>
                    <td className="px-4 py-2 font-mono">{formatCLP(m.acumulado)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </B2BTable>
          <ul className="list-disc space-y-2 pl-5 text-caption text-[var(--text-muted)]">
            {r.supuestos.map((s) => (<li key={s}>{s}</li>))}
          </ul>
        </>
      )}
    </section>
  );
}
