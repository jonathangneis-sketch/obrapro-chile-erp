"use client";

/**
 * Porcentaje de leyes sociales con su respaldo: el mínimo legal línea por línea
 * y, aparte, lo que la empresa agrega por decisión propia.
 */
import { useId, useState } from "react";
import {
  MUTUAL_ADICIONAL_REFERENCIAL,
  TASA_MUTUAL_ADICIONAL_TOPE,
  calcularLeyesSocialesLegales,
  type ContratoLS,
} from "@/lib/domain/economia/leyesSocialesTrazables";

const pct1 = (n: number) => `${(n * 100).toLocaleString("es-CL", { maximumFractionDigits: 1 })} %`;
const CAMPO =
  "mt-2 w-full border border-[var(--border-default)] bg-transparent px-2 py-2 text-caption text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none";

export default function CalculadoraLeyesSociales({
  value,
  onChange,
  conCampo = true,
}: {
  /** Fracción aplicada (0,65 = 65 %). */
  value: number;
  onChange: (valor: number) => void;
  /** false si la pantalla ya tiene su propio campo de porcentaje. */
  conCampo?: boolean;
}) {
  const id = useId();
  const [sueldo, setSueldo] = useState("850000");
  const [contrato, setContrato] = useState<ContratoLS>("obra");
  const [mutual, setMutual] = useState(
    (MUTUAL_ADICIONAL_REFERENCIAL * 100).toLocaleString("es-CL", { maximumFractionDigits: 2 }),
  );

  const mutualPct = Number(mutual.replace(",", "."));
  const legal = calcularLeyesSocialesLegales({
    sueldoBase: Number(sueldo.split(",")[0].replace(/\D/g, "")),
    contrato,
    mutualAdicional: Number.isFinite(mutualPct) && mutualPct >= 0 ? mutualPct / 100 : undefined,
  });
  const aplicado = Math.round(value * 100);
  const minimo = legal ? Math.ceil(legal.total * 100) : null;
  const diferencia = minimo === null ? 0 : aplicado - minimo;
  const mutualExcedida = mutualPct / 100 > TASA_MUTUAL_ADICIONAL_TOPE;
  const noIncluye =
    contrato === "obra"
      ? "clima, colación, movilización, ropa de trabajo o aguinaldos"
      : "clima, colación, movilización, ropa de trabajo, aguinaldos o indemnización por años de servicio";

  return (
    <div className="space-y-2 text-caption text-[var(--text-secondary)]">
      {conCampo && (
        <label htmlFor={`${id}-pct`} className="block font-bold">
          Leyes sociales sobre la mano de obra (%)
          <input
            id={`${id}-pct`}
            type="number"
            min={0}
            max={100}
            step={1}
            value={aplicado}
            onChange={(e) => onChange(Math.min(100, Math.max(0, Math.round(Number(e.target.value)))) / 100)}
            className={CAMPO}
          />
        </label>
      )}

      {minimo !== null && (
        <p
          role="status"
          className={diferencia < 0 ? "font-bold text-[var(--status-warning)]" : undefined}
        >
          {diferencia < 0
            ? `Estás ${-diferencia} puntos bajo el mínimo legal estimado (${minimo} %).`
            : `Mínimo legal estimado: ${minimo} %. ${
                diferencia > 0
                  ? `Los otros ${diferencia} puntos los decides tú: ${noIncluye}.`
                  : `No incluye ${noIncluye}.`
              }`}
        </p>
      )}

      <details className="border border-[var(--border-default)] p-4">
        <summary className="cursor-pointer font-bold text-[var(--text-primary)]">
          Cómo se calcula el mínimo legal
        </summary>
        <div className="mt-4 grid grid-cols-1 gap-4 @md:grid-cols-3">
          <label htmlFor={`${id}-sueldo`}>
            Sueldo base promedio
            <input
              id={`${id}-sueldo`}
              inputMode="numeric"
              value={sueldo}
              onChange={(e) => setSueldo(e.target.value)}
              className={CAMPO}
            />
          </label>
          <label htmlFor={`${id}-contrato`}>
            Contrato
            <select
              id={`${id}-contrato`}
              value={contrato}
              onChange={(e) => setContrato(e.target.value as ContratoLS)}
              className={CAMPO}
            >
              <option value="obra">Por obra o faena</option>
              <option value="indefinido">Indefinido</option>
            </select>
          </label>
          <label htmlFor={`${id}-mutual`}>
            Adicional de tu mutual (%)
            <input
              id={`${id}-mutual`}
              inputMode="decimal"
              value={mutual}
              onChange={(e) => setMutual(e.target.value)}
              className={CAMPO}
            />
            {mutualExcedida && (
              <span className="mt-2 block font-bold text-[var(--status-warning)]">
                El máximo es {pct1(TASA_MUTUAL_ADICIONAL_TOPE)}. ¿Quisiste escribir{" "}
                {(mutualPct / 10).toLocaleString("es-CL")}?
              </span>
            )}
          </label>
        </div>

        {legal ? (
          <>
            <ul className="mt-4 space-y-2">
              {legal.lineas.map((l) => (
                <li key={l.id} className="flex items-start justify-between gap-4">
                  <span className="min-w-0">
                    <span className="block font-semibold text-[var(--text-primary)]">{l.concepto}</span>
                    <span className="block text-caption text-[var(--text-muted)]">{l.fuente}</span>
                  </span>
                  <span className="shrink-0 font-bold tabular-nums text-[var(--text-primary)]">
                    {pct1(l.pct)}
                  </span>
                </li>
              ))}
              <li className="flex justify-between gap-4 border-t border-[var(--border-default)] pt-2 font-bold text-[var(--text-primary)]">
                <span>Mínimo legal estimado</span>
                <span className="tabular-nums">{pct1(legal.total)}</span>
              </li>
            </ul>
            <button
              type="button"
              onClick={() => minimo !== null && onChange(minimo / 100)}
              className="mt-4 min-h-10 border border-[var(--text-primary)] px-4 font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Usar {minimo} %
            </button>
          </>
        ) : (
          <p className="mt-4">Escribe un sueldo base para calcular.</p>
        )}
        <p className="mt-4 text-caption text-[var(--text-muted)]">
          Estimación sobre el sueldo base, para un jornal que paga solo días trabajados. No hay un
          porcentaje oficial para APU: confirma la tasa de tu mutual y los supuestos con tu contador.
        </p>
      </details>
    </div>
  );
}
