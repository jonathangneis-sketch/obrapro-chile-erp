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

  const indicadores = [
    { label: "IF (Tasa Frecuencia)", value: formatNumeroDecimal(tasas.IF, 1) },
    { label: "IG (Tasa Gravedad)", value: formatNumeroDecimal(tasas.IG, 1) },
    { label: "IIF (Índice Integrado)", value: formatNumeroDecimal(tasas.IIF, 2) },
    { label: "N° Accidentes", value: formatNumeroCL(resumen.total) },
    { label: "Días perdidos", value: formatNumeroCL(resumen.diasPerdidosTotal) },
    { label: "Horas-hombre", value: formatNumeroCL(horasHombre) },
  ];

  return (
    <B2BPanel relleno="amplio" className="max-w-3xl">
      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
        <FileText size={16} className="text-[var(--primary)]" aria-hidden />
        Memoria de prevención de riesgos
        <span className="font-mono text-[10px] font-normal normal-case tracking-normal text-[var(--text-muted)]">
          DS N°76/2006 Art. 5 · Ley 16.744
        </span>
      </div>

      <div className="mt-5 border-t border-[var(--border-default)] pt-5 text-[12px] leading-relaxed text-[var(--text-primary)]">
        <div className="mb-5 text-center">
          <p className="text-[14px] font-extrabold">
            MEMORIA DE PREVENCIÓN DE RIESGOS
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            Proyecto: {proyectoId} · Fecha: {formatFechaConOpciones(new Date())}
          </p>
        </div>

        <section className="mb-4">
          <strong>1. Marco normativo aplicable</strong>
          <p className="mt-1 text-[var(--text-secondary)]">
            La presente memoria se elabora en cumplimiento de la Ley N°16.744
            sobre Accidentes del Trabajo y Enfermedades Profesionales, el DS
            N°594/1999 sobre condiciones sanitarias y ambientales básicas en los
            lugares de trabajo, y el DS N°76/2006 sobre gestión de la seguridad
            y salud en obras de construcción.
          </p>
        </section>

        <section className="mb-4">
          <strong>2. Estadísticas SUSESO — Período</strong>
          <dl className="mt-2 grid grid-cols-2 gap-3 bg-[var(--bg-elevated)] p-3 sm:grid-cols-3">
            {indicadores.map((item) => (
              <div key={item.label} className="min-w-0">
                <dt className="font-mono text-[9.5px] font-semibold text-[var(--text-muted)]">
                  {item.label}
                </dt>
                <dd className="mt-0.5 break-words font-mono text-[15px] font-extrabold tabular-nums">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mb-4">
          <strong>3. Identificación de peligros — Matriz IPER</strong>
          <p className="mt-1 text-[var(--text-secondary)]">
            Se identificaron {iperItems.length} peligros, de los cuales{" "}
            {intolerables} presentan riesgo intolerable y {importantes} presentan
            riesgo importante, requiriendo acción prioritaria.
          </p>
        </section>

        <section className="mb-4">
          <strong>4. Accidentes del período</strong>
          <p className="mt-1 text-[var(--text-secondary)]">
            Se registraron {resumen.total} accidentes: {resumen.porGravedad.leve}{" "}
            leve(s), {resumen.porGravedad.grave} grave(s),{" "}
            {resumen.porGravedad.fatal} fatal(es). Total días perdidos:{" "}
            {resumen.diasPerdidosTotal}.
          </p>
        </section>
      </div>

      <div className="mt-5 flex gap-2 border-t border-[var(--border-subtle)] pt-4 text-[11px] text-[var(--text-muted)]">
        <Info size={12} className="mt-0.5 shrink-0" aria-hidden />
        <p>
          Vista de la memoria en pantalla. La exportación a PDF y la firma
          electrónica no están implementadas en esta versión.
        </p>
      </div>
    </B2BPanel>
  );
}
