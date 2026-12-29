"use client";

import Link from "next/link";
import { Reveal } from "@/components/landing/Reveal";
import { abrirDemo } from "@/components/landing/abrirDemo";

/**
 * Cierre. Bloque de tinta sin fotos, cintas ni esquineros. Un solo plazo
 * verificable ("30 minutos"); sin promesas de implementación ni de soporte que
 * no podamos respaldar.
 */
export function FinalCTA() {
  return (
    <section
      aria-labelledby="titulo-cierre"
      className="lp-section lp-section--inverse"
      style={{ borderTop: "1px solid var(--lp-line)" }}
    >
      <div className="lp-container">
        <Reveal>
          <p className="lp-label mb-5">Siguiente paso</p>
          <h2 id="titulo-cierre" className="lp-h2 max-w-3xl">
            Agenda 30 minutos con el equipo que construye ObraPro.
          </h2>
          <p className="lp-lead mt-4">
            Te mostramos el sistema con el tipo de obra que tú ejecutas. ObraPro está en acceso anticipado:
            hablas directo con quienes lo construyen.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              className="lp-btn lp-btn--primary w-full sm:w-auto"
              onClick={() => abrirDemo("cierre")}
            >
              Agenda una demo
            </button>
            <Link prefetch={false} href="/login?tab=register" className="lp-btn lp-btn--secondary w-full sm:w-auto">
              Crear cuenta gratis
            </Link>
          </div>
          <p className="lp-body mt-6">
            O escríbenos a{" "}
            <a href="mailto:contacto@obrapro.cl" className="underline underline-offset-4" style={{ color: "var(--lp-inverse-text)" }}>
              contacto@obrapro.cl
            </a>
            .
          </p>
        </Reveal>
      </div>
    </section>
  );
}
