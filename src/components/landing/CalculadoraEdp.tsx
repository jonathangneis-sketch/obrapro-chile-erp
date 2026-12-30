"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { formatCLP } from "@/lib/formato";
import { estimarEdp, type CampoEstimacionEdp } from "@/lib/domain/finanzas/estimarEdp";
import { Reveal } from "./Reveal";
import { SectionHeader } from "./SectionHeader";

const CAMPOS: { id: CampoEstimacionEdp; etiqueta: string; ayuda: string; sufijo?: string }[] = [
  { id: "montoContrato", etiqueta: "Monto neto del contrato", ayuda: "En pesos, sin IVA." },
  { id: "avancePeriodo", etiqueta: "Avance del período", ayuda: "Porcentaje del contrato ejecutado este mes.", sufijo: "%" },
  { id: "retencion", etiqueta: "Retención de garantía", ayuda: "La pactada en el contrato; suele ir entre 5 y 10 %.", sufijo: "%" },
];

/**
 * Gancho de la portada: el visitante obtiene una cifra útil de su oficio (cuánto
 * va a facturar y recibir este mes) antes de registrarse. Usa el mismo cálculo
 * del EDP real (`calcularMontosEdp` vía `estimarEdp`) y no guarda nada.
 */
export function CalculadoraEdp() {
  const base = useId();
  const [valores, setValores] = useState<Record<CampoEstimacionEdp, string>>({
    montoContrato: "120.000.000",
    avancePeriodo: "8",
    retencion: "5",
  });
  const resultado = useMemo(() => estimarEdp(valores), [valores]);

  const filas = resultado.ok
    ? [
        { etiqueta: "Avance del período (neto)", valor: resultado.montos.neto },
        { etiqueta: "IVA 19 %", valor: resultado.montos.iva },
        { etiqueta: "Total a facturar", valor: resultado.montos.total },
        { etiqueta: "Retención de garantía", valor: -resultado.montos.retencion },
      ]
    : [];

  return (
    <section id="calculadora" className="lp-section" aria-labelledby="titulo-calculadora">
      <div className="lp-container">
        <SectionHeader etiqueta="Pruébalo ahora" id="titulo-calculadora" titulo="¿Cuánto vas a cobrar este mes?">
          Escribe tu contrato y el avance del período. Es el mismo cálculo con que ObraPro arma tus
          estados de pago, sin registrarte.
        </SectionHeader>
        <Reveal>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <form className="lp-card grid gap-5" onSubmit={(e) => e.preventDefault()} noValidate>
              {CAMPOS.map((c) => {
                const error = !resultado.ok && resultado.campo === c.id ? resultado.mensaje : null;
                const invalido = error !== null;
                return (
                  <div key={c.id}>
                    <label htmlFor={`${base}-${c.id}`} className="lp-field-label">
                      {c.etiqueta}
                      {c.sufijo ? ` (${c.sufijo})` : ""}
                    </label>
                    <input
                      id={`${base}-${c.id}`}
                      className="lp-field lp-mono"
                      inputMode="decimal"
                      autoComplete="off"
                      value={valores[c.id]}
                      aria-invalid={invalido}
                      aria-describedby={`${base}-${c.id}-ayuda`}
                      onChange={(e) => setValores((v) => ({ ...v, [c.id]: e.target.value }))}
                    />
                    <p
                      id={`${base}-${c.id}-ayuda`}
                      className={invalido ? "lp-error-text mt-1.5" : "mt-1.5 text-[0.8125rem]"}
                      style={invalido ? undefined : { color: "var(--lp-muted)" }}
                    >
                      {error ?? c.ayuda}
                    </p>
                  </div>
                );
              })}
            </form>

            <div className="lp-card flex flex-col" aria-live="polite">
              <h3 className="lp-h3">Tu estado de pago estimado</h3>
              {resultado.ok ? (
                <>
                  <dl className="lp-rows mt-4">
                    {filas.map((f) => (
                      <div key={f.etiqueta} className="flex items-baseline justify-between gap-4 py-3">
                        <dt className="min-w-0 text-[0.9375rem]" style={{ color: "var(--lp-muted)" }}>
                          {f.etiqueta}
                        </dt>
                        <dd className="lp-mono shrink-0 text-[0.9375rem] tabular-nums" style={{ color: "var(--lp-text)" }}>
                          {formatCLP(f.valor)}
                        </dd>
                      </div>
                    ))}
                    <div className="flex items-baseline justify-between gap-4 py-4">
                      <dt className="min-w-0 font-semibold" style={{ color: "var(--lp-text)" }}>
                        Líquido que recibes
                      </dt>
                      <dd className="lp-mono shrink-0 text-[1.5rem] font-semibold tabular-nums" style={{ color: "var(--lp-text)" }}>
                        {formatCLP(resultado.montos.liquido)}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-2 text-[0.8125rem]" style={{ color: "var(--lp-muted)" }}>
                    Estimación: no descuenta anticipo, multas ni reajustes. En ObraPro el estado de
                    pago sale del avance real de cada partida, con su respaldo.
                  </p>
                </>
              ) : (
                <p className="mt-4 text-[0.9375rem]" style={{ color: "var(--lp-muted)" }}>
                  Corrige el dato marcado y el cálculo aparece aquí.
                </p>
              )}
              <div className="mt-auto pt-6">
                <Link prefetch={false} href="/login?tab=register" className="lp-btn lp-btn--primary w-full sm:w-auto">
                  Crear cuenta gratis
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
