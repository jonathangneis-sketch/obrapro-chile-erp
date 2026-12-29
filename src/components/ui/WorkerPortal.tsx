"use client";

import Link from "next/link";
import { Clock, FileSignature, FileText, ShieldCheck } from "lucide-react";
import { Reveal } from "@/components/landing/Reveal";
import { SectionHeader } from "@/components/landing/SectionHeader";

const FUNCIONES = [
  {
    titulo: "Liquidaciones y certificados",
    desc: "El trabajador ve y descarga sus liquidaciones de sueldo y sus documentos laborales desde el celular.",
    Icono: FileText,
  },
  {
    titulo: "Firma electrónica simple",
    desc: "Firma de documentos desde el portal, con firma electrónica simple (Ley 19.799). Los documentos que exigen ministro de fe se firman por otra vía.",
    Icono: FileSignature,
  },
  {
    titulo: "Asistencia con QR y ubicación",
    desc: "Marcación de entrada y salida con código QR y registro de ubicación.",
    Icono: Clock,
  },
  {
    titulo: "Ley Karin: información y canal de denuncias",
    desc: "El portal informa sus derechos bajo la Ley 21.643 y ofrece el canal de denuncias de tu empresa (también anónimo, con código de seguimiento) o la derivación a la Dirección del Trabajo. Las denuncias internas quedan guardadas en tu cuenta y las ve RR.HH.",
    Icono: ShieldCheck,
  },
];

/** Portal real, con un trabajador inventado. */
function Telefono() {
  return (
    <figure className="mx-auto w-full max-w-[19rem] lg:mx-0 lg:ml-auto">
      <div className="overflow-hidden rounded-4xl p-2.5" style={{ background: "#0b0b0d" }}>
        <picture>
          <img
            src="/pantallas/portal.webp"
            alt="Portal del trabajador: un documento por firmar, el botón para marcar asistencia y la última liquidación."
            width={608}
            height={1216}
            loading="lazy"
            decoding="async"
            className="block h-auto w-full rounded-3xl"
          />
        </picture>
      </div>
      <figcaption className="mt-3 text-center text-[0.8125rem]" style={{ color: "var(--lp-muted)" }}>
        Pantalla real, con un trabajador de ejemplo.
      </figcaption>
    </figure>
  );
}

export function WorkerPortal() {
  return (
    <section id="portal" className="lp-section" aria-labelledby="titulo-portal">
      <div className="lp-container grid items-start gap-12 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
        <div>
          <SectionHeader
            etiqueta="Portal del trabajador"
            id="titulo-portal"
            titulo="Cada trabajador, con sus documentos y su asistencia en el celular"
          >
            Menos idas a la oficina y menos papel: lo que el trabajador necesita de RRHH, en un
            portal propio.
          </SectionHeader>
          <ul className="lp-rows">
            {FUNCIONES.map((f, i) => (
              <li key={f.titulo}>
                <Reveal delay={i * 0.04}>
                  <div className="flex items-start gap-4 py-4">
                    <span
                      className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                      style={{ border: "1px solid var(--lp-line)", color: "var(--lp-ink)" }}
                    >
                      <f.Icono size={20} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="lp-h3">{f.titulo}</h3>
                      <p className="lp-body mt-1">{f.desc}</p>
                    </div>
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
          <Link href="/portal/login" className="lp-btn lp-btn--secondary mt-6 w-full sm:w-auto">
            Ir al Portal de trabajadores
          </Link>
        </div>
        <Reveal delay={0.1}>
          <Telefono />
        </Reveal>
      </div>
    </section>
  );
}
