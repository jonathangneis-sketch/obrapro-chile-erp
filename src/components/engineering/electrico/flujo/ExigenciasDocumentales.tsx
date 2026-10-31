"use client";

/**
 * Documentos que el RIC N°18 exige según el tipo de proyecto elegido, y qué
 * parte de cada uno cubre ObraPro. Sale de `exigenciasDocumentales`: la
 * pantalla no decide nada por su cuenta.
 */

import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import {
  exigenciasDocumentales,
  type CoberturaApp,
  type EstadoExigencia,
} from "@/lib/electrico/tipoProyecto";

const ETIQUETA_ESTADO: Record<EstadoExigencia, string> = {
  exigible: "Exigible",
  condicional: "Por confirmar",
  "no-exigible": "No exigible",
};

const ETIQUETA_APP: Record<CoberturaApp, string> = {
  genera: "ObraPro lo genera",
  parcial: "ObraPro cubre una parte",
  "no-genera": "Lo prepara el proyectista o instalador",
};

interface Props {
  tipoId: string | null;
  potenciaKw: number;
  /** null = el flujo aún no recoge si el empalme es en media tensión. */
  empalmeMT?: boolean | null;
}

export default function ExigenciasDocumentales({
  tipoId,
  potenciaKw,
  empalmeMT = null,
}: Props) {
  const filas = exigenciasDocumentales(tipoId, { potenciaKw, empalmeMT });
  if (filas.length === 0) {
    return (
      <B2BPanel relleno="normal" className="text-sm text-[var(--text-secondary)]">
        Elige el tipo de proyecto para ver qué documentos exige el RIC N°18.
      </B2BPanel>
    );
  }
  return (
    <B2BPanel relleno="normal" className="grid gap-3">
      <div>
        <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
          Documentos que exige este proyecto
        </p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Según RIC N°18 con la potencia declarada
          {empalmeMT === null
            ? ". Falta declarar la tensión del empalme en el paso «Datos»: lo que depende de ella queda «Por confirmar»"
            : empalmeMT
              ? " y el empalme en media tensión"
              : " y el empalme en baja tensión"}
          . No reemplaza la revisión del instalador.
        </p>
      </div>
      <ul className="grid gap-3">
        {filas.map((f) => (
          <li
            key={f.id}
            className="grid gap-1 border-t border-[var(--border-subtle)] pt-3 first:border-t-0 first:pt-0"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                {f.nombre}
              </span>
              <B2BBadge tono={f.estado === "exigible" ? "alerta" : "neutro"}>
                {ETIQUETA_ESTADO[f.estado]}
              </B2BBadge>
            </div>
            <p className="text-xs text-[var(--text-muted)]">{f.numeral}</p>
            <p className="text-xs text-[var(--text-secondary)]">{f.motivo}</p>
            <p className="text-xs text-[var(--text-secondary)]">
              {ETIQUETA_APP[f.app]}: {f.nota}
            </p>
          </li>
        ))}
      </ul>
    </B2BPanel>
  );
}
