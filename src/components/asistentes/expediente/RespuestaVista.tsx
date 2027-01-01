"use client";

import { AVISO_IA } from "@/lib/ai/asistentes/tipos";
import { B2BBadge } from "@/components/b2b";
import {
  ETIQUETA_EXCLUSION,
  type AlcanceConsulta,
  type ComparacionExpediente,
  type ContradiccionVerificada,
  type RespuestaExpediente,
} from "@/lib/domain/asistentes/expediente/tipos";
import { CitaVista } from "./CitaVista";
import { avisoClase } from "./estilos";

function ResumenCitas({ r }: { r: { totalCitas: number; verificadas: number; noVerificadas: number } }) {
  if (r.totalCitas === 0) return null;
  return (
    <p className="font-mono text-caption uppercase tracking-wider text-[var(--text-secondary)]">
      {r.totalCitas} {r.totalCitas === 1 ? "cita" : "citas"} · {r.verificadas} verificadas
      {r.noVerificadas > 0 && <span className="font-bold text-[var(--status-error)]"> · {r.noVerificadas} no verificadas</span>}
    </p>
  );
}

function Alcance({ alcance }: { alcance: AlcanceConsulta }) {
  if (alcance.consultados.length === 0 && alcance.excluidos.length === 0) return null;
  return (
    <details className={avisoClase}>
      <summary className="min-h-11 cursor-pointer py-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-secondary)]">
        Qué documentos revisó el asistente
      </summary>
      {alcance.consultados.length > 0 && (
        <ul className="mb-2 space-y-2">
          {alcance.consultados.map((d) => (
            <li key={d.id} className="break-words">
              <span className="font-bold text-[var(--text-primary)]">{d.titulo}</span> (v{d.version}) — páginas {d.paginasUsadas.join(", ")}
            </li>
          ))}
        </ul>
      )}
      <p className="mb-2">Solo se leen las páginas más relevantes para la pregunta, no el documento completo.</p>
      {alcance.excluidos.length > 0 && (
        <ul className="mt-2 space-y-2 border-t border-[var(--border-default)] pt-2">
          {alcance.excluidos.map((d) => (
            <li key={d.id} className="break-words">
              <span className="font-bold text-[var(--text-primary)]">{d.titulo}</span> (v{d.version}) — {ETIQUETA_EXCLUSION[d.motivo]}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

function NoEncontrado({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <section className="border border-dashed border-[var(--text-muted)] p-4">
      <h4 className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-secondary)]">No encontrado en el expediente</h4>
      <ul className="mt-2 space-y-2 text-cuerpo text-[var(--text-primary)]">
        {items.map((t) => (
          <li key={t} className="break-words">
            {t}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Seguimiento({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <p className="break-words border-l-2 border-[var(--primary)] pl-3 text-cuerpo text-[var(--text-secondary)]">
      <span className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">Siguiente paso sugerido · </span>
      {texto}
    </p>
  );
}

function Pie({ desdeCache }: { desdeCache?: boolean }) {
  return (
    <div className="space-y-2">
      {desdeCache && (
        <p className="text-caption text-[var(--text-muted)]">Respuesta reutilizada: misma pregunta sobre los mismos documentos (no consumió una consulta).</p>
      )}
      <p className="text-caption text-[var(--text-muted)]">{AVISO_IA}</p>
    </div>
  );
}

/** Respuesta a una pregunta: cada afirmación con sus citas verificadas. */
export function RespuestaVista({
  respuesta,
  proyectoId,
  desdeCache,
}: {
  respuesta: RespuestaExpediente;
  proyectoId: string;
  desdeCache?: boolean;
}) {
  return (
    <div className="space-y-4">
      {respuesta.afirmaciones.length === 0 && respuesta.noEncontrado.length > 0 && (
        <p className="text-cuerpo text-[var(--text-secondary)]">El asistente no encontró respaldo para esto en los documentos revisados.</p>
      )}
      <ol className="space-y-4">
        {respuesta.afirmaciones.map((a, i) => (
          <li key={`${i}-${a.texto}`} className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-start gap-2">
              <span className="mt-2 font-mono text-caption font-bold text-[var(--text-muted)]">{String(i + 1).padStart(2, "0")}</span>
              <p className="min-w-0 flex-1 break-words text-cuerpo leading-relaxed text-[var(--text-primary)]">{a.texto}</p>
              {a.estado !== "verificada" && <B2BBadge tono="alerta">{a.estado === "parcial" ? "Cita parcial" : "No verificada"}</B2BBadge>}
            </div>
            <div className="space-y-2 pl-0 @md:pl-7">
              {a.citas.map((c, j) => (
                <CitaVista key={`${c.documentoId}-${c.pagina}-${j}`} cita={c} proyectoId={proyectoId} />
              ))}
            </div>
          </li>
        ))}
      </ol>
      <NoEncontrado items={respuesta.noEncontrado} />
      <Seguimiento texto={respuesta.seguimientoSugerido} />
      <ResumenCitas r={respuesta.resumen} />
      <Alcance alcance={respuesta.alcance} />
      <Pie desdeCache={desdeCache} />
    </div>
  );
}

const TONO_SEVERIDAD = { alta: "alerta", media: "neutro", baja: "neutro" } as const;

function ContradiccionVista({ c, proyectoId }: { c: ContradiccionVerificada; proyectoId: string }) {
  return (
    <li className="min-w-0 space-y-4 border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <B2BBadge tono={TONO_SEVERIDAD[c.severidad]}>Severidad {c.severidad}</B2BBadge>
        <B2BBadge tono={c.verificada ? "ok" : "alerta"}>{c.verificada ? "Ambas citas verificadas" : "No verificada"}</B2BBadge>
      </div>
      <h4 className="break-words font-display text-cuerpo font-semibold text-[var(--text-primary)]">{c.tema}</h4>
      <div className="grid gap-4 @2xl:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">Lado A</p>
          <CitaVista cita={c.ladoA} proyectoId={proyectoId} />
        </div>
        <div className="min-w-0 space-y-2">
          <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">Lado B</p>
          <CitaVista cita={c.ladoB} proyectoId={proyectoId} />
        </div>
      </div>
      <p className="break-words text-cuerpo leading-relaxed text-[var(--text-secondary)]">{c.explicacion}</p>
      {c.mismoDocumento && (
        <p className="text-caption text-[var(--text-muted)]">Ambos lados citan el mismo documento: revisa si es una incoherencia interna o un error del asistente.</p>
      )}
    </li>
  );
}

/** Resultado del modo Comparar. */
export function ComparacionVista({
  comparacion,
  proyectoId,
  desdeCache,
}: {
  comparacion: ComparacionExpediente;
  proyectoId: string;
  desdeCache?: boolean;
}) {
  return (
    <div className="space-y-4">
      {comparacion.contradicciones.length === 0 ? (
        <p className="text-cuerpo leading-relaxed text-[var(--text-secondary)]">
          El asistente no encontró contradicciones en las páginas revisadas. Eso no prueba que no existan en otras páginas.
        </p>
      ) : (
        <ul className="space-y-4">
          {comparacion.contradicciones.map((c, i) => (
            <ContradiccionVista key={`${i}-${c.tema}`} c={c} proyectoId={proyectoId} />
          ))}
        </ul>
      )}
      <NoEncontrado items={comparacion.noEncontrado} />
      <Seguimiento texto={comparacion.seguimientoSugerido} />
      <ResumenCitas r={comparacion.resumen} />
      <Alcance alcance={comparacion.alcance} />
      <Pie desdeCache={desdeCache} />
    </div>
  );
}
