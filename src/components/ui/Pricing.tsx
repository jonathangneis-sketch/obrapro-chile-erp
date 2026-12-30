"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

/**
 * Sección de precios de la landing pública.
 *
 * Lee de `CATALOGO_PLANES`, la misma fuente que el checkout y el onboarding:
 * para cambiar un precio se edita `types/billing.ts`, un solo lugar. Aquí no
 * se inventa ningún número ni ninguna característica.
 *
 * Cada plan muestra su única métrica (`plan.metrica`) junto al precio, y debajo
 * de las tarjetas van los adicionales publicados (`ADICIONALES`), para que el
 * cliente crezca sin saltar de plan.
 *
 * Botones: Gratuito lleva al registro; Enterprise ("a convenir") y los planes de
 * pago abren la solicitud de demo (decisión comercial pendiente: el cobro online
 * ocurre dentro del ERP, en /dashboard/billing, no desde la landing).
 */

import Link from "next/link";
import { Check } from "lucide-react";
import { ADICIONALES, CATALOGO_PLANES, type PlanConfig } from "@/types/billing";
import { Reveal } from "@/components/landing/Reveal";
import { SectionHeader } from "@/components/landing/SectionHeader";
import { abrirDemo } from "@/components/landing/abrirDemo";

const clp = (v: number) => formatCLPCanonical(v);

/**
 * Cómo se muestra el precio de un plan. Solo precio mensual: el descuento por
 * pago anual (`DESCUENTO_ANUAL`) todavía no lo aplica el checkout —hoy todo se
 * cobra y se vence mensual—, así que la landing no lo anuncia.
 */
function precioVisible(plan: PlanConfig) {
  if (plan.precioCLP === 0) return { valor: "Gratis", sufijo: "", nota: "" };
  if (plan.precioCLP < 0)
    return { valor: "A convenir", sufijo: "", nota: "Según dotación y obras" };
  return { valor: clp(plan.precioCLP), sufijo: "/ mes + IVA", nota: "" };
}

export function Pricing() {
  return (
    <section
      id="precios"
      className="lp-section lp-section--surface"
      aria-labelledby="titulo-precios"
    >
      <div className="lp-container">
        <SectionHeader
          etiqueta="Precios"
          id="titulo-precios"
          titulo="Precios claros, en pesos chilenos"
        >
          Cada plan cobra por una sola cosa: firmas proyectos, ejecutas obras o
          administras varias empresas. Invitar al mandante, al ITO o a un
          subcontrato no cuesta extra. Los valores no incluyen IVA.
        </SectionHeader>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CATALOGO_PLANES.map((plan, i) => {
            const p = precioVisible(plan);
            const esGratis = plan.precioCLP === 0;
            return (
              <Reveal key={plan.id} delay={i * 0.05} className="h-full">
                <article
                  className="flex h-full flex-col rounded-2xl p-6"
                  style={{
                    background: "var(--lp-bg)",
                    border: plan.destacado
                      ? "2px solid var(--lp-ink)"
                      : "1px solid var(--lp-line)",
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="lp-h3">{plan.nombre}</h3>
                    {plan.destacado && (
                      <span
                        className="lp-mono text-[0.75rem] uppercase tracking-wider"
                        style={{ color: "var(--lp-muted)" }}
                      >
                        Recomendado
                      </span>
                    )}
                  </div>
                  <p className="lp-body mt-2 min-h-[4.5rem]">{plan.publico}</p>

                  <div className="my-5">
                    <p
                      className="lp-mono text-[1.625rem] font-medium leading-tight"
                      style={{ color: "var(--lp-text)" }}
                    >
                      {p.valor}
                    </p>
                    {p.sufijo && (
                      <p
                        className="lp-mono text-[0.8125rem]"
                        style={{ color: "var(--lp-muted)" }}
                      >
                        {p.sufijo}
                      </p>
                    )}
                    <p
                      className="lp-mono mt-2 text-[0.8125rem] uppercase tracking-wider"
                      style={{ color: "var(--lp-text)" }}
                    >
                      {plan.metrica}
                    </p>
                    {p.nota && (
                      <p
                        className="mt-1 text-[0.8125rem]"
                        style={{ color: "var(--lp-muted)" }}
                      >
                        {p.nota}
                      </p>
                    )}
                    {plan.modeloCobro === "dotacion" &&
                      plan.dotacion &&
                      plan.dotacion.incluidos > 0 && (
                        <p
                          className="mt-1 text-[0.8125rem]"
                          style={{ color: "var(--lp-muted)" }}
                        >
                          Incluye {plan.dotacion.incluidos} trabajadores en
                          nómina
                        </p>
                      )}
                  </div>

                  <ul className="mb-6 flex-1 space-y-2.5">
                    {plan.features.map((f) => (
                      <li
                        key={f}
                        className="flex items-start gap-2.5 text-[0.875rem] leading-snug"
                      >
                        <Check
                          size={16}
                          className="mt-0.5 shrink-0"
                          style={{ color: "var(--lp-ink)" }}
                          aria-hidden="true"
                        />
                        <span style={{ color: "var(--lp-text)" }}>{f}</span>
                      </li>
                    ))}
                  </ul>

                  {esGratis ? (
                    <Link
                      prefetch={false}
                      href="/login?tab=register"
                      className="lp-btn lp-btn--secondary w-full"
                    >
                      Crear cuenta gratis
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className={`lp-btn w-full ${plan.destacado ? "lp-btn--primary" : "lp-btn--secondary"}`}
                      onClick={() => abrirDemo("precios")}
                    >
                      {plan.precioCLP < 0 ? "Hablemos" : "Agenda una demo"}
                    </button>
                  )}
                </article>
              </Reveal>
            );
          })}
        </div>

        <Reveal className="mt-10">
          <div
            className="rounded-2xl p-6"
            style={{ background: "var(--lp-bg)", border: "1px solid var(--lp-line)" }}
          >
            <h3 className="lp-h3" id="titulo-adicionales">
              Adicionales
            </h3>
            <p className="lp-body mt-2">
              Crece sin cambiar de plan. Los adicionales se contratan con nuestro
              equipo y se suman a tu plan.
            </p>
            <ul
              className="mt-5 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2"
              aria-labelledby="titulo-adicionales"
            >
              {ADICIONALES.map((a) => (
                <li
                  key={a.id}
                  className="flex items-baseline justify-between gap-4 border-b pb-3 text-[0.875rem]"
                  style={{ borderColor: "var(--lp-line)" }}
                >
                  <span style={{ color: "var(--lp-text)" }}>
                    {a.nombre}
                    <span className="block text-[0.8125rem]" style={{ color: "var(--lp-muted)" }}>
                      {a.planes
                        .map((id) => CATALOGO_PLANES.find((pl) => pl.id === id)?.nombre)
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <span className="lp-mono shrink-0 text-right" style={{ color: "var(--lp-text)" }}>
                    {clp(a.precioCLP)}
                    <span className="block text-[0.75rem]" style={{ color: "var(--lp-muted)" }}>
                      {a.unidad} + IVA
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
