"use client";

import { useId, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Minus, Plus } from "lucide-react";
import { FAQS } from "@/components/landing/faqData";
import { SectionHeader } from "@/components/landing/SectionHeader";

/** Acordeón de preguntas. Las mismas de `faqData.ts` alimentan el JSON-LD de la página. */
export function FAQ() {
  const [abierta, setAbierta] = useState<number | null>(0);
  const reducir = useReducedMotion();
  const base = useId();

  return (
    <section id="preguntas" className="lp-section lp-section--surface" aria-labelledby="titulo-preguntas">
      <div className="lp-container">
        <SectionHeader etiqueta="08 · Preguntas" id="titulo-preguntas" titulo="Respuestas directas">
          Lo que el equipo de ingeniería, finanzas y TI suele preguntar antes de partir.
        </SectionHeader>

        <div className="max-w-3xl" style={{ borderTop: "1px solid var(--lp-line)" }}>
          {FAQS.map((faq, i) => {
            const estaAbierta = abierta === i;
            const idBoton = `${base}-q-${i}`;
            const idPanel = `${base}-a-${i}`;
            return (
              <div key={faq.q} style={{ borderBottom: "1px solid var(--lp-line)" }}>
                <h3>
                  <button
                    type="button"
                    id={idBoton}
                    aria-expanded={estaAbierta}
                    aria-controls={idPanel}
                    onClick={() => setAbierta(estaAbierta ? null : i)}
                    className="flex min-h-14 w-full items-center justify-between gap-4 py-4 text-left"
                    style={{ color: "var(--lp-text)" }}
                  >
                    <span className="text-[1rem] font-semibold leading-snug sm:text-[1.0625rem]">{faq.q}</span>
                    <span
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                      style={{ border: "1px solid var(--lp-line)" }}
                      aria-hidden="true"
                    >
                      {estaAbierta ? <Minus size={16} /> : <Plus size={16} />}
                    </span>
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {estaAbierta && (
                    <motion.div
                      id={idPanel}
                      role="region"
                      aria-labelledby={idBoton}
                      initial={reducir ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={reducir ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      style={{ overflow: "hidden" }}
                    >
                      <p className="lp-body pb-5 pr-12">{faq.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
