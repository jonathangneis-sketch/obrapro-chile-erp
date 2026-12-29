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

/** Maqueta del portal, rotulada: es una pantalla de ejemplo, no un trabajador real. */
function Telefono() {
  const filas = [
    { t: "Anexo de contrato", e: "Pendiente de firma" },
    { t: "Liquidación de sueldo", e: "Lista para descargar" },
    { t: "Asistencia", e: "Marcar entrada o salida" },
  ];
  return (
    <figure className="mx-auto w-full max-w-[17rem] lg:mx-0 lg:ml-auto">
      <div
        className="rounded-4xl p-2.5"
        style={{ background: "var(--lp-ink)", border: "1px solid var(--lp-line)" }}
      >
        <div className="overflow-hidden rounded-2xl" style={{ background: "var(--lp-surface)", color: "var(--lp-text)" }}>
          <div className="px-4 py-3" style={{ borderBottom: "1px solid var(--lp-line)" }}>
            <p className="lp-mono text-[0.75rem] uppercase tracking-wider" style={{ color: "var(--lp-muted)" }}>
              Portal del trabajador
            </p>
            <p className="lp-h3 mt-1">Hola</p>
          </div>
          <ul className="lp-rows">
            {filas.map((f) => (
              <li key={f.t} className="px-4 py-3.5">
                <p className="text-[0.9375rem] font-semibold">{f.t}</p>
                <p className="mt-0.5 text-[0.8125rem]" style={{ color: "var(--lp-muted)" }}>
                  {f.e}
                </p>
              </li>
            ))}
          </ul>
          <div className="px-4 pb-4 pt-2">
            <div
              className="flex min-h-11 items-center justify-center rounded-full text-[0.875rem] font-semibold"
              style={{ border: "1px solid var(--lp-line)" }}
              aria-hidden="true"
            >
              Marcar
            </div>
          </div>
        </div>
      </div>
      <figcaption className="lp-mono mt-3 text-[0.75rem] uppercase tracking-wider" style={{ color: "var(--lp-muted)" }}>
        Pantalla de ejemplo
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
            etiqueta="03 · Portal del trabajador"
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
