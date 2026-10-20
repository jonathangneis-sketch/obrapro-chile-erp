"use client";

import React from "react";
import Link from "next/link";
import { ChevronLeft, ShieldCheck, AlertTriangle } from "lucide-react";

export default function TerminosPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-base)] py-12 px-5">
      <div className="max-w-3xl mx-auto">
        <Link
          href="/dashboard"
          prefetch={false}
          className="inline-flex min-h-11 items-center gap-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors mb-6 text-sm"
        >
          <ChevronLeft size={16} /> Volver a la plataforma
        </Link>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-8 md:p-12 shadow-sm">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
              <ShieldCheck size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[var(--text-primary)] font-display">
                Términos de Servicio y Responsabilidad Legal
              </h1>
              <p className="text-[var(--text-muted)] mt-1">
                Última actualización: Julio 2026
              </p>
            </div>
          </div>

          <div className="prose prose-sm dark:prose-invert max-w-none text-[var(--text-secondary)] space-y-6">
            <section>
              <h2 className="text-lg font-bold text-[var(--text-primary)] mb-2">
                1. Naturaleza del Servicio
              </h2>
              <p>
                ObraPro es una plataforma de software diseñada para asistir a
                profesionales de la ingeniería y arquitectura en la elaboración de
                presupuestos, modelos BIM, y memorias de cálculo referenciales.{" "}
                <strong>
                  ObraPro NO sustituye el criterio, revisión, ni validación
                  profesional
                </strong>{" "}
                exigida por las normativas vigentes en Chile (SEC, MINVU, RIDDA,
                etc.) u otras jurisdicciones.
              </p>
            </section>

            <section className="bg-red-500/5 border border-red-500/20 rounded-xl p-5">
              <h2 className="flex items-center gap-2 text-red-600 font-bold mb-2">
                <AlertTriangle size={18} />
                2. Exención de Responsabilidad de Cálculo
              </h2>
              <p className="text-red-900/80 dark:text-red-200/80 mb-3">
                El software proporciona cálculos automatizados basados en las
                fórmulas establecidas en las normativas, sin embargo,{" "}
                <strong>
                  el profesional proyectista, ingeniero o instalador autorizado
                  que firma los planos y/o documentos generados es el único
                  responsable legal y técnico
                </strong>{" "}
                ante los organismos competentes y propietarios.
              </p>
              <p className="text-red-900/80 dark:text-red-200/80">
                ObraPro y sus desarrolladores se eximen expresamente de cualquier
                responsabilidad civil, penal o administrativa derivada de errores,
                omisiones, fallas estructurales, eléctricas, sanitarias o de
                cualquier índole, que pudieran presentarse en proyectos ejecutados
                utilizando nuestra plataforma.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-[var(--text-primary)] mb-2">
                3. Exactitud de la Información
              </h2>
              <p>
                Aunque nos esforzamos en mantener actualizadas las bases de datos
                normativas y catálogos de materiales, no garantizamos que la
                información esté 100% libre de errores. Es obligación del usuario
                verificar los resultados, secciones, caídas de tensión,
                caudales, y cualquier otro parámetro antes de presentar su
                proyecto.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-[var(--text-primary)] mb-2">
                4. Suscripciones y Pagos (Flow)
              </h2>
              <p>
                Los pagos son procesados a través de la pasarela de pagos Flow
                S.A. Al adquirir una suscripción PRO o Enterprise, usted acepta
                los cobros recurrentes en caso de haberlos habilitado. ObraPro no
                almacena información de tarjetas de crédito.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-[var(--text-primary)] mb-2">
                5. Privacidad y Datos de Proyectos
              </h2>
              {/* ⚠ CORREGIDO 18-sep-2026: se borra "ObraPro se reserva el
                  derecho de utilizar metadatos anonimizados para el
                  entrenamiento de nuestras herramientas de IA..." — no hay
                  evidencia de un pipeline de entrenamiento en el código, solo
                  llamadas de inferencia a una API externa (ver Política de
                  Privacidad, sección de subencargados, para lo que sí es
                  cierto). Dejar una cláusula así, sin ejercerla, es una
                  promesa que no se puede demostrar que no se ejerce si
                  alguien audita. */}
              <p>
                Los datos ingresados en sus proyectos son almacenados de forma
                segura y no serán compartidos con terceros sin su consentimiento,
                salvo con los subencargados de tratamiento descritos en la
                Política de Privacidad, necesarios para prestar el servicio.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
