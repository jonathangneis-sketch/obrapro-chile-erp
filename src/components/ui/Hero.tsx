"use client";

import Link from "next/link";
import { Reveal } from "@/components/landing/Reveal";
import { Captura } from "@/components/landing/Captura";
import { abrirDemo } from "@/components/landing/abrirDemo";

export function Hero() {
  return (
    <section aria-labelledby="titulo-hero" className="py-12 md:py-20">
      <div className="lp-container">
        <Reveal className="mx-auto max-w-4xl text-center">
          <p className="lp-label mx-auto mb-5">ERP de construcción · Hecho en Chile</p>
          <h1 id="titulo-hero" className="lp-h1">
            El ERP para constructoras chilenas, de la cubicación al estado de pago.
          </h1>
          <p className="lp-lead mx-auto mt-5">
            Presupuesto con cierre financiero, Gantt, terreno, remuneraciones y finanzas en un solo
            sistema. Hecho en Chile, con la normativa chilena.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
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
          <p className="lp-body mx-auto mt-5">
            Plan gratuito con 1 proyecto, sin tarjeta. ¿Ya tienes cuenta?{" "}
            <Link prefetch={false} href="/login" className="font-semibold underline underline-offset-4" style={{ color: "var(--lp-ink)" }}>
              Ingresar
            </Link>
          </p>
        </Reveal>
        <div className="mt-12 md:mt-16">
          <Captura
            prioridad
            nombre="programacion"
            alt="Programación de obra: carta Gantt con las tareas enlazadas y la ruta crítica en rojo."
            ancho={2000}
            alto={1338}
            anchoCelular={860}
            altoCelular={600}
          />
        </div>
      </div>
    </section>
  );
}
