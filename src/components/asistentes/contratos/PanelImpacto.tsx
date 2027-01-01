"use client";

import { B2BBadge, B2BPanel } from "@/components/b2b";
import {
  describirImpacto,
  describirParametros,
  ETIQUETA_ESTADO_IMPACTO,
  formatearMonto,
  formatearPorcentaje,
} from "@/lib/domain/asistentes/contratos/presentacion";
import type { DatosContratoGuardados, DocumentoRevision, PenalidadContrato, ResumenImpacto } from "@/lib/domain/asistentes/contratos/tipos";
import { CitaContrato } from "./CitaContrato";
import { avisoClase, num } from "./estilos";

interface Props {
  penalidades: PenalidadContrato[];
  impacto: ResumenImpacto | undefined;
  datosContrato: DatosContratoGuardados | undefined;
  documentos: DocumentoRevision[];
  proyectoId: string;
  revisionId: string;
}

const etiqueta = "font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]";

/**
 * Impacto en dinero y plazo de las multas. El asistente solo EXTRAE los
 * parámetros; todas las cifras de esta sección las calcula el código y cada
 * una se puede contrastar con la cita que la respalda.
 */
export function PanelImpacto({ penalidades, impacto, datosContrato, documentos, proyectoId, revisionId }: Props) {
  const monto = datosContrato?.montoContrato ?? null;
  const plazo = datosContrato?.plazoContractual ?? null;

  if (penalidades.length === 0 && !monto && !plazo) {
    return (
      <B2BPanel relleno="normal" vacio className="text-center">
        <p className="font-mono text-caption font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">Sin multas ni datos de contrato</p>
        <p className="mx-auto mt-2 max-w-xl text-caption leading-relaxed text-[var(--text-secondary)]">
          El asistente no encontró cláusulas de multa ni el monto o plazo del contrato en los documentos entregados, así que no hay nada que calcular.
        </p>
      </B2BPanel>
    );
  }

  return (
    <div className="space-y-4">
      {(monto || plazo) && (
        <div className="grid gap-4 @2xl:grid-cols-2">
          {monto && (
            <B2BPanel relleno="normal" className="space-y-2">
              <p className={etiqueta}>Monto del contrato</p>
              <p className="font-mono text-titulo font-black tabular-nums text-[var(--text-primary)]">{formatearMonto(monto.valor, monto.unidad)}</p>
              <p className="text-caption text-[var(--text-muted)]">Según el texto: «{monto.texto}»</p>
              <CitaContrato cita={monto.cita} documentos={documentos} proyectoId={proyectoId} revisionId={revisionId} />
            </B2BPanel>
          )}
          {plazo && (
            <B2BPanel relleno="normal" className="space-y-2">
              <p className={etiqueta}>Plazo de ejecución</p>
              <p className="font-mono text-titulo font-black tabular-nums text-[var(--text-primary)]">
                {plazo.dias !== null ? `${num(plazo.dias)} días` : "No determinado"}
                {plazo.tipoDias === "corridos" ? " corridos" : plazo.tipoDias === "habiles" ? " hábiles" : ""}
              </p>
              <p className="text-caption text-[var(--text-muted)]">Según el texto: «{plazo.texto}»</p>
              <CitaContrato cita={plazo.cita} documentos={documentos} proyectoId={proyectoId} revisionId={revisionId} />
            </B2BPanel>
          )}
        </div>
      )}

      {impacto && impacto.exposicionMaximaPorUnidad.length > 0 && (
        <B2BPanel relleno="normal" className="space-y-2">
          <p className={etiqueta}>Exposición máxima por topes (referencial)</p>
          <p className="break-words font-mono text-titulo font-black tabular-nums text-[var(--text-primary)]">
            {impacto.exposicionMaximaPorUnidad.map((u) => formatearMonto(u.monto, u.unidad)).join("  +  ")}
          </p>
          {impacto.exposicionMaximaCLPReferencial !== null && impacto.exposicionMaximaPorUnidad.some((u) => u.unidad !== "CLP") && (
            <p className="text-caption text-[var(--text-secondary)]">≈ {formatearMonto(impacto.exposicionMaximaCLPReferencial, "CLP")} con la UF/UTM del día (referencial).</p>
          )}
          {impacto.diasMinimosHastaTope !== null && (
            <p className="text-caption text-[var(--text-secondary)]">La primera multa llega a su tope a los {num(impacto.diasMinimosHastaTope)} días de atraso.</p>
          )}
        </B2BPanel>
      )}
      {impacto && impacto.notas.length > 0 && (
        <ul className={`${avisoClase} list-disc space-y-2 pl-6`}>
          {impacto.notas.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}

      {penalidades.map((p) => {
        const i = p.impacto;
        return (
          <B2BPanel relleno="normal" key={p.parametro.id} className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <B2BBadge tono={i.estado === "calculado" ? "ok" : "alerta"}>{ETIQUETA_ESTADO_IMPACTO[i.estado]}</B2BBadge>
              {!p.incluidaEnTotales && <B2BBadge tono="alerta">Fuera de los totales</B2BBadge>}
            </div>
            <h3 className="break-words font-display text-cuerpo font-semibold text-[var(--text-primary)]">{p.descripcion}</h3>
            <p className="break-words text-caption leading-relaxed text-[var(--text-secondary)]">
              <span className={etiqueta}>Según el texto · </span>
              {describirParametros(p.parametro)}
            </p>
            {!p.incluidaEnTotales && p.motivoExclusion && <p className="text-caption leading-relaxed text-[var(--status-error)]">No entra a los totales: {p.motivoExclusion}.</p>}
            <ul className="list-disc space-y-2 pl-5 text-caption leading-relaxed text-[var(--text-primary)]">
              {describirImpacto(i).map((t, k) => (
                <li key={k} className="break-words">{t}</li>
              ))}
              {p.ajustes.map((t, k) => (
                <li key={`a${k}`} className="break-words text-[var(--text-secondary)]">Ajuste del sistema: {t}</li>
              ))}
            </ul>

            {i.escenarios.length > 0 && i.unidad !== null && (
              <div className="min-w-0 overflow-x-auto border border-[var(--border-default)]">
                <table className="w-full min-w-[420px] border-collapse text-left text-caption">
                  <caption className="sr-only">Multa acumulada según los días de atraso</caption>
                  <thead>
                    <tr className="bg-[var(--bg-elevated)]">
                      <th scope="col" className={`${etiqueta} px-4 py-2`}>Atraso</th>
                      <th scope="col" className={`${etiqueta} px-4 py-2 text-right`}>Períodos</th>
                      <th scope="col" className={`${etiqueta} px-4 py-2 text-right`}>% de la base</th>
                      <th scope="col" className={`${etiqueta} px-4 py-2 text-right`}>Multa</th>
                      <th scope="col" className={`${etiqueta} px-4 py-2 text-right`}>Tope</th>
                    </tr>
                  </thead>
                  <tbody>
                    {i.escenarios.map((e) => (
                      <tr key={e.diasAtraso} className="border-t border-[var(--border-subtle)]">
                        <td className="px-4 py-2 font-mono tabular-nums">{e.diasAtraso} días</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">{e.periodos}</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">{formatearPorcentaje(e.porcentaje)}</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">{e.monto !== null ? formatearMonto(e.monto, i.unidad) : "—"}</td>
                        <td className="px-4 py-2 text-right">{e.topeAplicado ? "Sí" : "No"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <CitaContrato cita={p.cita} documentos={documentos} proyectoId={proyectoId} revisionId={revisionId} />
          </B2BPanel>
        );
      })}
    </div>
  );
}
