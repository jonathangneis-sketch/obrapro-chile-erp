"use client";

import { B2BKpi } from "@/components/b2b";
import { contarPorSeveridad } from "@/lib/domain/asistentes/contratos/filtros";
import type { RevisionContrato } from "@/lib/domain/asistentes/contratos/tipos";
import { contarNoVerificadasVigentes } from "@/lib/domain/asistentes/contratos/verificacion";
import { avisoClase, fechaLegible, num } from "./estilos";

/** Cifras de cabecera del informe (todas contadas por código a partir de lo guardado) y advertencias del análisis. */
export function ResumenAnalisis({ revision }: { revision: RevisionContrato }) {
  const riesgos = revision.riesgos ?? [];
  const conflictos = (revision.conflictos ?? []).filter((c) => c.estado !== "descartado");
  const sev = contarPorSeveridad(riesgos);
  const vigentes = sev.alta + sev.media + sev.baja;
  const ver = revision.resumenVerificacion;
  const noVerificadas = contarNoVerificadasVigentes(revision);
  const advertencias = revision.advertencias ?? [];
  const cobertura = revision.cobertura;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-4">
        <B2BKpi etiqueta="Riesgos vigentes" valor={num(vigentes)} nota={`${num(sev.alta)} altos · ${num(sev.media)} medios · ${num(sev.baja)} bajos`} alerta={sev.alta > 0} />
        <B2BKpi etiqueta="Conflictos" valor={num(conflictos.length)} nota="entre documentos o cláusulas" alerta={conflictos.some((c) => c.severidad === "alta")} />
        <B2BKpi
          etiqueta="Citas verificadas"
          valor={ver ? `${num(ver.verificadas)}` : "—"}
          unidad={ver ? `de ${num(ver.total)}` : undefined}
          nota={noVerificadas > 0 ? `${num(noVerificadas)} vigentes sin verificar` : "todas las vigentes verificadas"}
          alerta={noVerificadas > 0}
        />
        <B2BKpi etiqueta="No está en el doc." valor={num((revision.noEncontrado ?? []).length)} nota="temas de la lista de revisión" />
      </div>
      <p className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
        Analizado el {fechaLegible(revision.trazabilidad?.creadoEn)} · versión del asistente {revision.trazabilidad?.versionPrompt ?? "—"}
        {cobertura ? ` · ${num(cobertura.paginasAnalizadas)} de ${num(cobertura.paginasTotales)} páginas analizadas` : ""}
      </p>
      {advertencias.length > 0 && (
        <div className={avisoClase} role="note" aria-label="Advertencias del análisis">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">Advertencias del análisis</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">
            {advertencias.map((a, i) => (
              <li key={i} className="break-words">{a}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
