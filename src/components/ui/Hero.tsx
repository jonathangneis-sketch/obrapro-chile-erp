"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { Reveal } from "@/components/landing/Reveal";
import { Captura } from "@/components/landing/Captura";

/**
 * Primer pantallazo. Parte por el dolor de quien lleva la obra (enterarse tarde
 * de la pérdida), no por la categoría del producto. Las tres pruebas de abajo
 * son funciones que el sistema ya tiene, sin cifras de clientes inventadas.
 */
const PRUEBAS = [
  "Costo real contra presupuesto en cada partida",
  "Estados de pago con retención desde el avance",
  "Previred y Libro de Remuneraciones Electrónico",
] as const;

export function Hero({ diasPrueba = 0 }: { diasPrueba?: number }) {
  return (
    <section aria-labelledby="titulo-hero" className="py-12 md:py-20">
      <div className="lp-container">
        <Reveal className="mx-auto max-w-4xl text-center">
          <p className="lp-label mx-auto mb-5">ERP de construcción · Hecho en Chile</p>
          <h1 id="titulo-hero" className="lp-h1">
            Sabe hoy qué partida te está haciendo perder plata, no al cierre de la obra.
          </h1>
          <p className="lp-lead mx-auto mt-5">
            Presupuesto, avance en terreno, remuneraciones y estados de pago en un solo sistema, con
            la normativa chilena. En el plan Constructora no se cobra por usuario.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link prefetch={false} href="/login?tab=register" className="lp-btn lp-btn--primary w-full sm:w-auto">
              Crear cuenta gratis
            </Link>
            <Link href="#calculadora" className="lp-btn lp-btn--secondary w-full sm:w-auto">
              Calcula tu estado de pago
            </Link>
          </div>
          <p className="lp-body mx-auto mt-5">
            {diasPrueba > 0
              ? `Empresas nuevas: ${diasPrueba} días del plan Constructora completo, sin tarjeta. Después sigue el Plan gratuito con 1 proyecto. `
              : "Plan gratuito con 1 proyecto, sin tarjeta. "}
            ¿Ya tienes cuenta?{" "}
            <Link prefetch={false} href="/login" className="font-semibold underline underline-offset-4" style={{ color: "var(--lp-ink)" }}>
              Ingresar
            </Link>
          </p>
          <ul className="mx-auto mt-8 grid max-w-3xl grid-cols-1 gap-2 text-left sm:grid-cols-3 sm:gap-4">
            {PRUEBAS.map((p) => (
              <li key={p} className="flex items-start gap-2 text-[0.875rem] leading-snug" style={{ color: "var(--lp-muted)" }}>
                <Check aria-hidden size={16} strokeWidth={2.5} className="mt-0.5 shrink-0" style={{ color: "var(--lp-text)" }} />
                <span className="min-w-0">{p}</span>
              </li>
            ))}
          </ul>
        </Reveal>
        <div className="mt-12 md:mt-16">
          <Captura
            prioridad
            nombre="costos"
            alt="Análisis del presupuesto: las partidas que van camino a costar más de lo presupuestado."
            ancho={2000}
            alto={1338}
            anchoCelular={780}
            altoCelular={530}
          />
        </div>
      </div>
    </section>
  );
}
