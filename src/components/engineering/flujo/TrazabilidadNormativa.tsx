import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { DetallePlegable } from "@/components/engineering/flujo/LineaConcepto";
import {
  estadoTrazabilidad,
  TRAZABILIDAD,
  type EspecialidadTrazable,
} from "@/lib/ingenieria/trazabilidad";

/**
 * Bloque común de Revisión: artículos cotejados y artículos pendientes por
 * falta de fuente. Con pendientes el resultado global es «Verificar», nunca «Cumple».
 */
export function TrazabilidadNormativa({
  especialidad,
}: {
  especialidad: EspecialidadTrazable;
}) {
  const t = TRAZABILIDAD[especialidad];
  const estado = estadoTrazabilidad(t);
  return (
    <B2BPanel relleno="normal" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h3 className="font-mono text-cuerpo font-bold uppercase tracking-wider text-[var(--text-primary)]">
          Trazabilidad normativa — {t.norma}
        </h3>
        <B2BBadge tono={estado === "CONTRASTADO" ? "ok" : "alerta"}>
          {estado === "CONTRASTADO"
            ? "Contrastado"
            : `Verificar · ${t.pendientes.length} pendiente${t.pendientes.length === 1 ? "" : "s"}`}
        </B2BBadge>
      </div>
      {t.pendientes.length > 0 && (
        <p className="text-caption text-[var(--text-secondary)]">
          Mientras haya artículos sin fuente, el resultado global se muestra
          como «Verificar» y no como «Cumple».
        </p>
      )}
      <div className="border border-[var(--border-subtle)] p-4 text-caption text-[var(--text-secondary)]">
        <p>
          <strong className="text-[var(--text-primary)]">Vigencia revisada el {t.vigencia.verificadoEl}:</strong>{" "}
          {t.vigencia.vigente}
        </p>
        <ul className="mt-2 grid gap-2">
          {t.vigencia.sinConfirmar.map((x) => (
            <li key={x}>Sin confirmar: {x}</li>
          ))}
        </ul>
        <p className="mt-2 text-[var(--text-muted)]">
          Fuente: {t.vigencia.fuente}. Antes de presentar, cotejar el texto
          vigente en la fuente oficial.
        </p>
      </div>
      <DetallePlegable titulo={`Pendientes por falta de fuente (${t.pendientes.length})`}>
        <ul className="grid gap-2 text-caption text-[var(--text-secondary)]">
          {t.pendientes.map((p) => (
            <li key={`${p.articulo}-${p.tema}`}>
              <strong className="text-[var(--text-primary)]">{p.articulo}</strong>
              {" — "}
              {p.tema}. <span className="text-[var(--text-muted)]">Falta: {p.falta}.</span>
            </li>
          ))}
        </ul>
      </DetallePlegable>
      <DetallePlegable titulo={`Artículos cotejados (${t.cotejados.length})`}>
        <ul className="grid gap-2 text-caption text-[var(--text-secondary)]">
          {t.cotejados.map((c) => (
            <li key={`${c.articulo}-${c.tema}`}>
              <strong className="text-[var(--text-primary)]">{c.articulo}</strong>
              {" — "}
              {c.tema}. <span className="text-[var(--text-muted)]">Fuente: {c.fuente}.</span>
            </li>
          ))}
        </ul>
      </DetallePlegable>
    </B2BPanel>
  );
}
