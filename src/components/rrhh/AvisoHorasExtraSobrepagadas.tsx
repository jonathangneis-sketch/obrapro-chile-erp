/**
 * OBRAPRO CHILE — Aviso de horas extra pagadas de más
 *
 * Hasta el 2026-11-12 el valor de la hora ordinaria se calculaba sin el ×4 de
 * las semanas del ciclo, así que las liquidaciones emitidas con horas extra
 * antes de esa fecha quedaron con un monto cercano a 4 veces el legal. Este
 * aviso convierte esa deuda en algo visible: lista las liquidaciones del
 * período cuyo monto de horas extra ningún valor legal posible explica.
 *
 * No corrige nada. Una liquidación emitida es un documento firmado y con hash:
 * cómo regularizar lo pagado de más lo decide la empresa con su asesor laboral.
 */
import { AlertTriangle } from "lucide-react";
import { formatCLP } from "@/lib/formato";
import type { ResumenAuditoriaHorasExtra } from "@/lib/domain/hr/auditoriaHorasExtra";

const MAX_FILAS = 5;

export interface AvisoHorasExtraSobrepagadasProps {
  resumen: ResumenAuditoriaHorasExtra;
  className?: string;
}

export function AvisoHorasExtraSobrepagadas({
  resumen,
  className = "",
}: AvisoHorasExtraSobrepagadasProps) {
  const { sobrepagadas, revisarJornada, noVerificables } = resumen;
  if (sobrepagadas.length === 0 && revisarJornada.length === 0) return null;

  const hayCerteza = sobrepagadas.length > 0;
  const visibles = sobrepagadas.slice(0, MAX_FILAS);

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] p-4 ${className}`}
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center bg-[color-mix(in_srgb,var(--status-error)_18%,transparent)] text-[var(--status-error)]">
        <AlertTriangle size={16} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--status-error)]">
          {hayCerteza ? "Horas extra pagadas de más" : "Horas extra: confirma la jornada"}
        </p>
        {hayCerteza ? (
          <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
            {sobrepagadas.length === 1
              ? "1 liquidación de este período tiene"
              : `${sobrepagadas.length} liquidaciones de este período tienen`}{" "}
            un monto de horas extra mayor al que permite la fórmula legal (hora
            ordinaria = sueldo ÷ 30 × 28 ÷ (jornada semanal × 4), recargo 50 %),
            incluso con la jornada más corta posible. Lo pagado de más es, como
            mínimo,{" "}
            <strong className="font-bold text-[var(--text-primary)]">
              {formatCLP(resumen.totalExcedenteMinimo)}
            </strong>
            {resumen.totalExcedenteProbable > resumen.totalExcedenteMinimo && (
              <>
                {" "}
                (y cerca de{" "}
                <strong className="font-bold text-[var(--text-primary)]">
                  {formatCLP(resumen.totalExcedenteProbable)}
                </strong>{" "}
                si la jornada pactada era la legal)
              </>
            )}
            . Corresponde a liquidaciones emitidas con el cálculo anterior a la
            corrección del 12-nov-2026.
          </p>
        ) : (
          <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
            {revisarJornada.length} liquidación(es) tienen horas extra que solo
            se explican con una jornada menor a la legal del período. Confirma la
            jornada pactada de cada trabajador.
          </p>
        )}

        {visibles.length > 0 && (
          <ul className="mt-3 divide-y divide-[var(--border-subtle)] text-[12px]">
            {visibles.map((h) => (
              <li
                key={h.liquidacionId}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5"
              >
                <span className="font-bold text-[var(--text-primary)]">
                  {h.trabajadorNombre}
                  <span className="ml-2 font-normal text-[var(--text-muted)]">{h.trabajadorRut}</span>
                </span>
                <span className="text-[var(--text-secondary)]">
                  pagado {formatCLP(h.montoPagado)} · legal{" "}
                  {h.montoLegalMinimo === h.montoLegalMaximo
                    ? formatCLP(h.montoLegalMinimo)
                    : `${formatCLP(h.montoLegalMinimo)}–${formatCLP(h.montoLegalMaximo)}`}
                </span>
              </li>
            ))}
            {sobrepagadas.length > visibles.length && (
              <li className="py-1.5 text-[var(--text-muted)]">
                y {sobrepagadas.length - visibles.length} más
              </li>
            )}
          </ul>
        )}

        {hayCerteza && (
          <p className="mt-3 text-[11.5px] leading-relaxed text-[var(--text-muted)]">
            ObraPro no modifica liquidaciones ya emitidas (llevan sello de
            contenido). Cómo regularizar lo pagado de más conviene definirlo con
            tu asesor laboral.
            {noVerificables.length > 0 &&
              ` Además, ${noVerificables.length} liquidación(es) con horas extra no registran las horas trabajadas y no se pueden verificar.`}
          </p>
        )}
      </div>
    </div>
  );
}

export default AvisoHorasExtraSobrepagadas;
