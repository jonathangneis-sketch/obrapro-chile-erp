"use client"

/**
 * Sección de precios de la landing pública.
 *
 * ⚠ CORREGIDO (sep-2026). Este componente traía su PROPIA tabla de precios
 * escrita a mano —"Piloto / Profesional / Corporativo", en UF/mes, sin plan
 * gratis— que no coincidía con nada de lo que el sistema cobra: el checkout
 * real (Flow) cobra "Gratuito / Estudio / Pro / Enterprise" en CLP. Un visitante
 * leía un producto acá y encontraba otro al entrar a pagar.
 *
 * Detalle que vale la pena dejar anotado: el plan de entrada de esta tabla
 * costaba 2,5 UF/mes, exactamente el precio público por usuario de GestraCOO,
 * el competidor local más cercano. Todo indica que estos números salieron de
 * mirar a la competencia en un momento distinto al que se construyó el billing,
 * y nadie reconcilió las dos versiones después.
 *
 * Ahora lee de `CATALOGO_PLANES`, la misma fuente que el checkout y el
 * onboarding. Para cambiar un precio se edita `types/billing.ts`, un solo lugar.
 *
 * PENDIENTE (decisión comercial, no técnica): los botones siguen abriendo el
 * modal de demo en vez de llevar al registro/checkout. Se dejó tal cual para no
 * cambiar el embudo de venta por cuenta propia.
 */

import { useState } from "react"
import { motion, useReducedMotion } from "framer-motion"
import { Check } from "lucide-react"
import {
  CATALOGO_PLANES,
  DESCUENTO_ANUAL,
  precioMensualAnualizado,
  type PlanConfig,
} from "@/types/billing"

const D = {
  bg: "#1A1815",
  surface: "#2D2926",
  border: "rgba(200,191,181,0.1)",
  textPri: "#C8BFB5",
  textMut: "#8B7A65",
  accent: "#C4783A",
  primary: "#C8BFB5",
}

const clp = (v: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(v)

/** Cómo se muestra el precio de un plan según el ciclo elegido. */
function precioVisible(plan: PlanConfig, anual: boolean) {
  if (plan.precioCLP === 0) return { valor: "Gratis", sufijo: "", nota: "" }
  if (plan.precioCLP < 0)
    return { valor: "A convenir", sufijo: "", nota: "Según dotación y obras" }

  const mensual = anual
    ? precioMensualAnualizado(plan.precioCLP)
    : plan.precioCLP
  return {
    valor: clp(mensual),
    sufijo: "/ mes + IVA",
    nota: anual ? `Facturado ${clp(plan.precioCLP)} si pagas mes a mes` : "",
  }
}

export function Pricing() {
  const [isAnnual, setIsAnnual] = useState(true)
  const reduce = useReducedMotion()

  return (
    <section
      id="pricing"
      className="py-24 md:py-32 relative border-t"
      style={{ background: D.surface, borderColor: D.border }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2
            className="text-3xl md:text-5xl font-bold tracking-tight mb-6"
            style={{ color: D.textPri }}
          >
            Inversión transparente
          </h2>
          <p className="text-[17px] mb-10" style={{ color: D.textMut }}>
            Sin costos ocultos de implementación. Recupera la inversión en el
            primer cierre de mes.
          </p>

          {/* Toggle de ciclo */}
          <div
            className="flex items-center justify-center gap-4 text-[14px] font-medium"
            style={{ color: D.textPri }}
          >
            <span className={!isAnnual ? "opacity-100" : "opacity-50"}>
              Mensual
            </span>
            <button
              onClick={() => setIsAnnual(!isAnnual)}
              aria-pressed={isAnnual}
              aria-label="Cambiar entre facturación mensual y anual"
              className="relative w-14 h-8 rounded-full border transition-colors duration-300"
              style={{
                background: isAnnual ? D.accent : "transparent",
                borderColor: isAnnual ? D.accent : D.border,
              }}
            >
              <div
                className="absolute top-1 left-1 w-6 h-6 rounded-full bg-white transition-transform duration-300 shadow-sm"
                style={{ transform: isAnnual ? "translateX(24px)" : "translateX(0)" }}
              />
            </button>
            <span className={isAnnual ? "opacity-100" : "opacity-50"}>Anual</span>

            <motion.div
              initial={false}
              animate={{ scale: isAnnual ? 1 : 0.9, opacity: isAnnual ? 1 : 0 }}
              className="ml-2 px-2 py-0.5 rounded-full text-[11px] font-bold"
              style={{
                background: `color-mix(in srgb, ${D.accent} 20%, transparent)`,
                color: D.accent,
              }}
            >
              Ahorra {Math.round(DESCUENTO_ANUAL * 100)}%
            </motion.div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {CATALOGO_PLANES.map((plan, i) => {
            const p = precioVisible(plan, isAnnual)
            return (
              <motion.div
                key={plan.id}
                initial={reduce ? { opacity: 1 } : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-100px" }}
                transition={{ duration: 0.6, delay: i * 0.1 }}
                className="relative flex flex-col p-7 rounded-2xl border bg-transparent overflow-visible"
                style={{
                  borderColor: plan.destacado ? D.accent : D.border,
                  boxShadow: plan.destacado
                    ? `0 0 40px -10px color-mix(in srgb, ${D.accent} 20%, transparent)`
                    : "none",
                }}
              >
                {plan.destacado && (
                  <div className="absolute -top-4 left-0 right-0 flex justify-center z-10">
                    <div
                      className="px-4 py-1 text-[12px] font-bold uppercase tracking-wider rounded-full"
                      style={{ background: D.accent, color: "white" }}
                    >
                      Más Recomendado
                    </div>
                  </div>
                )}

                <h3
                  className="text-xl font-bold tracking-tight mb-2"
                  style={{ color: D.textPri }}
                >
                  {plan.nombre}
                </h3>
                <p
                  className="text-[13px] min-h-[56px] mb-6 leading-relaxed"
                  style={{ color: D.textMut }}
                >
                  {plan.publico}
                </p>

                <div className="mb-8">
                  <span
                    className="text-3xl font-extrabold tracking-tight"
                    style={{ color: D.textPri }}
                  >
                    {p.valor}
                  </span>
                  {p.sufijo && (
                    <span className="text-[13px] ml-2" style={{ color: D.textMut }}>
                      {p.sufijo}
                    </span>
                  )}
                  {p.nota && (
                    <div
                      className="text-[12px] mt-1 opacity-60"
                      style={{ color: D.textMut }}
                    >
                      {p.nota}
                    </div>
                  )}
                </div>

                <ul className="flex-1 space-y-3 mb-8">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-3">
                      <Check
                        size={15}
                        className="mt-0.5 shrink-0"
                        style={{ color: D.primary }}
                      />
                      <span
                        className="text-[13px] font-medium"
                        style={{ color: D.textPri }}
                      >
                        {f}
                      </span>
                    </li>
                  ))}
                </ul>

                <button
                  onClick={(e) => {
                    e.preventDefault()
                    window.dispatchEvent(new Event("openDemoModal"))
                  }}
                  className="w-full py-3 rounded-lg text-[14px] font-bold transition-all duration-300 hover:scale-[1.02] flex items-center justify-center"
                  style={{
                    background: plan.destacado ? D.textPri : "transparent",
                    color: plan.destacado ? D.bg : D.textPri,
                    border: plan.destacado ? "none" : `1px solid ${D.border}`,
                  }}
                >
                  {plan.precioCLP < 0
                    ? "Hablemos"
                    : `Comenzar con ${plan.nombre}`}
                </button>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
