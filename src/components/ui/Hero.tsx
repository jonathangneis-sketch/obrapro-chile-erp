"use client";

import Link from "next/link";
import { Reveal } from "@/components/landing/Reveal";
import { abrirDemo } from "@/components/landing/abrirDemo";

/**
 * Ficha del sistema: reemplaza a la foto de hormigón y a la captura del
 * dashboard. Es texto verificable, no una pantalla simulada con cifras
 * inventadas: lo que ObraPro cubre hoy y lo que todavía no.
 */
const FICHA: { clave: string; valor: string }[] = [
  { clave: "Estudio", valor: "Cubicación, APU, presupuesto con cierre financiero, licitaciones" },
  { clave: "Obra", valor: "Gantt, parte diario, subcontratos, bodega" },
  { clave: "Personas", valor: "Remuneraciones, Previred, LRE, portal del trabajador" },
  { clave: "Finanzas", valor: "Estados de pago, flujo de caja, compras y pagos" },
  { clave: "Normativa", valor: "RIC · RIDAA · DS 66 · NCh 853" },
  { clave: "En desarrollo", valor: "Factura electrónica ante el SII" },
];

export function Hero() {
  return (
    <section aria-labelledby="titulo-hero" className="py-12 md:py-20">
      <div className="lp-container grid items-start gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <Reveal>
          <p className="lp-label mb-5">ERP de construcción · Hecho en Chile</p>
          <h1 id="titulo-hero" className="lp-h1">
            El ERP para constructoras chilenas, de la cubicación al estado de pago.
          </h1>
          <p className="lp-lead mt-5">
            Presupuesto con cierre financiero, Gantt, terreno, remuneraciones y finanzas en un solo
            sistema. Hecho en Chile, con la normativa chilena.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link prefetch={false} href="/login?tab=register" className="lp-btn lp-btn--primary w-full sm:w-auto">
              Crear cuenta gratis
            </Link>
            <button
              type="button"
              className="lp-btn lp-btn--secondary w-full sm:w-auto"
              onClick={() => abrirDemo("hero")}
            >
              Agenda una demo
            </button>
          </div>
          <p className="lp-body mt-5">
            Plan gratuito con 1 proyecto, sin tarjeta.
          </p>
          <p className="lp-body mt-2">
            ¿Ya tienes cuenta?{" "}
            <Link prefetch={false} href="/login" className="font-semibold underline underline-offset-4" style={{ color: "var(--lp-ink)" }}>
              Ingresar
            </Link>
          </p>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="lp-card" style={{ padding: 0, overflow: "hidden" }}>
            <div
              className="px-4 py-3 sm:px-5"
              style={{ background: "var(--lp-inverse-bg)", color: "var(--lp-inverse-text)" }}
            >
              <p className="lp-label" style={{ color: "var(--lp-inverse-muted)" }}>
                Ficha del sistema
              </p>
            </div>
            <dl className="lp-rows">
              {FICHA.map((f) => (
                <div key={f.clave} className="grid gap-1 px-4 py-3.5 sm:grid-cols-[7.5rem_1fr] sm:gap-4 sm:px-5">
                  <dt className="lp-mono text-[0.75rem] uppercase tracking-wider" style={{ color: "var(--lp-muted)" }}>
                    {f.clave}
                  </dt>
                  <dd className="text-[0.9375rem] leading-snug" style={{ color: "var(--lp-text)" }}>
                    {f.valor}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
