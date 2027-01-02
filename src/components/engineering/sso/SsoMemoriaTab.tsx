"use client";

/**
 * Pestaña «Memoria SSO»: vista en pantalla del documento de prevención.
 * No genera PDF ni firma electrónica; eso no está implementado en esta
 * versión y no se anuncia como si existiera.
 */

import { FileText, Info } from "lucide-react";
import { B2BPanel } from "@/components/b2b";
import {
  formatFechaConOpciones,
  formatNumeroCL,
  formatNumeroDecimal,
} from "@/lib/formato";
import type {
  IPERItem,
  ResultadoIPER,
  ResultadoSUSESO,
  resumirAccidentes,
} from "@/lib/engines/sso";

type ResumenAccidentes = ReturnType<typeof resumirAccidentes>;

interface SsoMemoriaTabProps {
  proyectoId: string;
  tasas: ResultadoSUSESO;
  resumen: ResumenAccidentes;
  iperItems: IPERItem[];
  iperConNivel: (IPERItem & { resultado: ResultadoIPER })[];
  horasHombre: number;
}

export default function SsoMemoriaTab({
  proyectoId,
  tasas,
  resumen,
  iperItems,
  iperConNivel,
  horasHombre,
}: SsoMemoriaTabProps) {
  const intolerables = iperConNivel.filter(
    (i) => i.resultado.clasificacion === "intolerable",
  ).length;
  const importantes = iperConNivel.filter(
    (i) => i.resultado.clasificacion === "importante",
  ).length;

  // Sin horas-hombre no hay tasa que informar (un 0 se leería como «sin accidentes»).
  const tasa = (valor: number, decimales: number) =>
    horasHombre > 0 ? formatNumeroDecimal(valor, decimales) : "—";

  const indicadores = [
    { label: "IF (Tasa Frecuencia)", value: tasa(tasas.IF, 1) },
    { label: "IG (Tasa Gravedad)", value: tasa(tasas.IG, 1) },
    { label: "IIF (Índice Integrado)", value: tasa(tasas.IIF, 2) },
    { label: "N° Accidentes", value: formatNumeroCL(resumen.total) },
    { label: "Días perdidos", value: formatNumeroCL(resumen.diasPerdidosTotal) },
    { label: "Horas-hombre", value: formatNumeroCL(horasHombre) },
  ];

  return (
    <B2BPanel relleno="amplio" className="max-w-3xl">
      <div className="flex flex-wrap items-center gap-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
        <FileText size={16} className="text-[var(--primary)]" aria-hidden />
        Memoria de prevención de riesgos
        <span className="font-mono text-caption font-normal normal-case tracking-normal text-[var(--text-muted)]">
          Ley 16.744 · DS 44
        </span>
      </div>

      <div className="mt-6 border-t border-[var(--border-default)] pt-6 text-caption leading-relaxed text-[var(--text-primary)]">
        <div className="mb-6 text-center">
          <p className="text-cuerpo font-extrabold">
            MEMORIA DE PREVENCIÓN DE RIESGOS
          </p>
          <p className="mt-2 text-caption text-[var(--text-secondary)]">
            Proyecto: {proyectoId} · Fecha: {formatFechaConOpciones(new Date())}
          </p>
        </div>

        <section className="mb-4">
          <strong>1. Marco normativo aplicable</strong>
          <p className="mt-2 text-[var(--text-secondary)]">
            Normas de referencia: Ley N°16.744 sobre Accidentes del Trabajo y
            Enfermedades Profesionales; DS N°44 del Ministerio del Trabajo, sobre
            gestión preventiva de los riesgos laborales, vigente desde el
            01-02-2025, que reemplazó a los DS N°40 y N°54 de 1969; y DS
            N°594/1999, sobre condiciones sanitarias y ambientales básicas en los
            lugares de trabajo. Si hay trabajo en subcontratación, también el DS
            N°76/2006, reglamento del artículo 66 bis de la Ley N°16.744.
          </p>
        </section>

        <section className="mb-4">
          <strong>2. Estadísticas de accidentes (cálculo interno)</strong>
          <dl className="mt-2 grid grid-cols-2 gap-4 bg-[var(--bg-elevated)] p-4 sm:grid-cols-3">
            {indicadores.map((item) => (
              <div key={item.label} className="min-w-0">
                <dt className="font-mono text-caption font-semibold text-[var(--text-muted)]">
                  {item.label}
                </dt>
                <dd className="mt-2 break-words font-mono text-cuerpo font-extrabold tabular-nums">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mb-4">
          <strong>3. Identificación de peligros — Matriz IPER</strong>
          <p className="mt-2 text-[var(--text-secondary)]">
            Se identificaron {iperItems.length} peligros, de los cuales{" "}
            {intolerables} presentan riesgo intolerable y {importantes} presentan
            riesgo importante, requiriendo acción prioritaria.
          </p>
        </section>

        <section className="mb-4">
          <strong>4. Accidentes del período</strong>
          <p className="mt-2 text-[var(--text-secondary)]">
            Se registraron {resumen.total} accidentes: {resumen.porGravedad.leve}{" "}
            leve(s), {resumen.porGravedad.grave} grave(s),{" "}
            {resumen.porGravedad.fatal} fatal(es)
            {resumen.porGravedad.enfermedad_profesional > 0
              ? ` y ${resumen.porGravedad.enfermedad_profesional} enfermedad(es) profesional(es)`
              : ""}
            . Total días perdidos: {resumen.diasPerdidosTotal}.
            {resumen.trayecto > 0
              ? ` Además hubo ${resumen.trayecto} accidente(s) de trayecto, que no se cuentan en las tasas.`
              : ""}
          </p>
        </section>
      </div>

      <div className="mt-6 flex gap-2 border-t border-[var(--border-subtle)] pt-4 text-caption text-[var(--text-muted)]">
        <Info size={12} className="mt-2 shrink-0" aria-hidden />
        <p>
          Vista de la memoria en pantalla. La exportación a PDF y la firma
          electrónica no están implementadas en esta versión.
        </p>
      </div>
    </B2BPanel>
  );
}
