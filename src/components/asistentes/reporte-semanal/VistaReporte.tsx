"use client";

import { useState } from "react";
import { CheckCheck, FileDown, Mail, Undo2 } from "lucide-react";
import { motion } from "framer-motion";
import { B2BBadge, B2BButton, B2BKpi } from "@/components/b2b";
import {
  cifrasClave,
  envioManualHabilitado,
  etiquetaCorte,
  etiquetaSemana,
  fmt,
  fmtFecha,
  puntos,
  reporteEnviable,
  type ConfigReporte,
} from "@/lib/domain/asistentes/reporteSemanal";
import type { ReporteConIntegridad } from "@/lib/services/asistentes/reporteSemanalService";
import { CurvaS } from "./CurvaS";
import { ResumenEditor } from "./ResumenEditor";
import { Aviso, BOTON, Confirmacion, ETIQUETA_ESTADO, Panel, Vacio, fechaHoraCL } from "./ui";

type Pendiente = null | "revisar" | "emitir" | "enviar";

export interface AccionesVista {
  guardarResumen: (c: { resumenTexto: string; puntosAtencion: string[] }) => Promise<boolean>;
  cambiarEstado: (estado: "borrador" | "revisado" | "emitido") => Promise<boolean>;
  enviar: () => Promise<boolean>;
  descargarPdf: () => Promise<void>;
}

export function VistaReporte({
  reporte,
  config,
  ocupado,
  acciones,
}: {
  reporte: ReporteConIntegridad;
  config: ConfigReporte | null;
  ocupado: boolean;
  acciones: AccionesVista;
}) {
  const c = reporte.cifras;
  const [pendiente, setPendiente] = useState<Pendiente>(null);
  const kpis = cifrasClave(c);
  const habilitadoEnvio = envioManualHabilitado(config);
  const enviable = reporteEnviable(reporte);
  const sinRevisarDeCron = reporte.origen === "cron" && reporte.estado === "borrador" && !reporte.resumen.editado;
  const ultimoEnvio = reporte.envios[reporte.envios.length - 1];

  async function confirmar(accion: () => Promise<boolean>) {
    const ok = await accion();
    if (ok) setPendiente(null);
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-5">
      <div className="flex flex-col gap-3 @2xl:flex-row @2xl:items-start @2xl:justify-between">
        <div className="min-w-0">
          <h2 className="break-words font-display text-xl font-bold text-[var(--text-primary)]">{etiquetaSemana(c.semana)}</h2>
          <p className="mt-1 font-mono text-[10.5px] uppercase tracking-wide text-[var(--text-secondary)]">
            {c.proyecto.nombre} · datos hasta {etiquetaCorte(c)} · {reporte.origen === "cron" ? "generado automáticamente" : "generado por una persona"} · versión {reporte.version}
          </p>
          <p className="mt-2 flex flex-wrap gap-2">
            <B2BBadge tono="neutro">{ETIQUETA_ESTADO[reporte.estado]}</B2BBadge>
            {reporte.revisadoEn ? <B2BBadge tono="neutro">Revisado {fechaHoraCL(reporte.revisadoEn)}</B2BBadge> : null}
            {reporte.emitidoEn ? <B2BBadge tono="neutro">Emitido {fechaHoraCL(reporte.emitidoEn)}</B2BBadge> : null}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 @2xl:justify-end">
          {reporte.estado === "borrador" ? (
            <B2BButton className={BOTON} icon={CheckCheck} disabled={ocupado} onClick={() => setPendiente("revisar")}>
              Marcar revisado
            </B2BButton>
          ) : null}
          {reporte.estado === "revisado" ? (
            <B2BButton variant="outline" className={BOTON} icon={Undo2} disabled={ocupado} onClick={() => void acciones.cambiarEstado("borrador")}>
              Volver a borrador
            </B2BButton>
          ) : null}
          {reporte.estado === "revisado" ? (
            <B2BButton variant="outline" className={BOTON} disabled={ocupado} onClick={() => setPendiente("emitir")}>
              Emitir
            </B2BButton>
          ) : null}
          <B2BButton variant="outline" className={BOTON} icon={FileDown} disabled={ocupado} onClick={() => void acciones.descargarPdf()}>
            Descargar PDF
          </B2BButton>
          {habilitadoEnvio ? (
            <B2BButton className={BOTON} icon={Mail} disabled={ocupado || !enviable} onClick={() => setPendiente("enviar")} title={enviable ? undefined : "Marca el reporte como revisado para poder enviarlo"}>
              Enviar por correo
            </B2BButton>
          ) : null}
        </div>
      </div>

      {pendiente === "revisar" ? (
        <Confirmacion titulo="Marcar como revisado" confirmar="Sí, está revisado" ocupado={ocupado} onConfirmar={() => void confirmar(() => acciones.cambiarEstado("revisado"))} onCancelar={() => setPendiente(null)}>
          Confirmas que leíste el resumen y las cifras de esta semana. Podrás volver a borrador si necesitas corregir algo.
        </Confirmacion>
      ) : null}
      {pendiente === "emitir" ? (
        <Confirmacion titulo="Emitir el reporte" confirmar="Emitir" ocupado={ocupado} onConfirmar={() => void confirmar(() => acciones.cambiarEstado("emitido"))} onCancelar={() => setPendiente(null)}>
          Un reporte emitido ya no se puede editar ni regenerar. Esta acción no envía ningún correo.
        </Confirmacion>
      ) : null}
      {pendiente === "enviar" && config ? (
        <Confirmacion titulo="Enviar por correo" confirmar="Enviar ahora" ocupado={ocupado} onConfirmar={() => void confirmar(acciones.enviar)} onCancelar={() => setPendiente(null)}>
          Se enviará el resumen y las cifras de la {etiquetaSemana(c.semana).split(" · ")[0].toLowerCase()} a {config.destinatarios.length} destinatario(s):{" "}
          <span className="break-all font-mono text-[12px] text-[var(--text-primary)]">{config.destinatarios.join(", ")}</span>. El correo no adjunta fotos ni el PDF; lleva un enlace al reporte
          {reporte.estado === "revisado" ? " y deja el reporte como emitido" : ""}. No se puede deshacer.
        </Confirmacion>
      ) : null}

      {sinRevisarDeCron ? (
        <Aviso>
          El asistente generó este reporte automáticamente el domingo y nadie lo ha revisado. Léelo, corrige el resumen si hace falta y márcalo como revisado.
        </Aviso>
      ) : null}
      {!reporte.integridadOk ? (
        <Aviso tono="alerta">Las cifras guardadas no coinciden con su huella de verificación: fueron alteradas fuera del sistema. No uses este reporte; genera uno nuevo.</Aviso>
      ) : null}

      <div className="grid grid-cols-2 gap-3 @xl:grid-cols-3" role="group" aria-label="Cifras de la semana">
        {kpis.map((k) => (
          // Cada cifra es su propio contenedor: el tamaño del número (cqi) depende de SU ancho.
          <div key={k.etiqueta} className="@container min-w-0">
            <B2BKpi etiqueta={k.etiqueta} valor={k.valor} className="h-full p-4" />
          </div>
        ))}
      </div>

      <Panel titulo="Resumen" nota="Texto para el residente. Las cifras salen del cálculo del sistema; aquí solo se redactan.">
        {/* Se reinicia al cambiar la versión guardada para no arrastrar un borrador local. */}
        <ResumenEditor key={`${reporte.clave}-${reporte.actualizadoEn}`} doc={reporte} ocupado={ocupado} onGuardar={acciones.guardarResumen} />
      </Panel>

      <Panel
        titulo="Curva S"
        nota={
          c.faltantes.sinGantt
            ? "No hay Carta Gantt con curva calculada: no se dibuja el programado ni se calcula el SPI."
            : `Avance acumulado programado frente a real. Brecha a la fecha: ${puntos(c.indicadores.brechaAcumulado)} puntos.`
        }
      >
        <CurvaS curva={c.curva} finSemana={c.semana.fin} sinGantt={c.faltantes.sinGantt} />
      </Panel>

      <Panel titulo="Partidas más atrasadas" nota="Avance que exigía el programa al cierre de la semana frente al real, por partida de la Carta Gantt.">
        {c.partidasAtrasadas.length === 0 ? (
          <Vacio titulo={c.faltantes.sinGantt ? "Sin Carta Gantt" : "Sin partidas atrasadas"}>
            {c.faltantes.sinGantt
              ? "Sin cronograma no se puede medir el atraso por partida."
              : "Ninguna partida de la Carta Gantt tiene un desvío de 1 punto o más respecto del programa."}
          </Vacio>
        ) : (
          <ol className="divide-y divide-[var(--border-subtle)]">
            {c.partidasAtrasadas.map((p, i) => (
              <li key={p.partidaId + i} className="flex flex-col gap-1 py-3 @xl:flex-row @xl:items-center @xl:justify-between @xl:gap-4">
                <p className="min-w-0 break-words text-[13.5px] font-medium text-[var(--text-primary)]">
                  <span className="mr-2 font-mono text-[11px] text-[var(--text-muted)]">{String(i + 1).padStart(2, "0")}</span>
                  {p.codigo ? <span className="mr-1 font-mono text-[12px] text-[var(--text-secondary)]">{p.codigo}</span> : null}
                  {p.nombre}
                </p>
                <p className="font-mono text-[11px] uppercase tracking-wide tabular-nums text-[var(--text-secondary)]">
                  Plan {fmt(p.planificadoPct)} % · Real {fmt(p.realPct)} % · Desvío {fmt(p.desvioPct)} pts ·{" "}
                  <strong className="text-[var(--text-primary)]">{p.diasAtraso} {p.diasAtraso === 1 ? "día" : "días"}</strong>
                </p>
              </li>
            ))}
          </ol>
        )}
      </Panel>

      <Panel titulo="Terreno" nota={`${c.partes.diasConParte} parte(s) diario(s) en la semana · ${c.fotos.total} foto(s) en ${c.fotos.diasConFotos} día(s).`}>
        <div className="space-y-5">
          <div>
            <h3 className="mb-2 font-mono text-[10.5px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">Metrados de la semana</h3>
            {c.metrados.length === 0 ? (
              <Vacio titulo="Sin metrados">No hay cantidades registradas en los partes diarios de la semana.</Vacio>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {c.metrados.map((m) => (
                  <li key={m.partidaId} className="flex flex-col gap-1 py-2.5 @xl:flex-row @xl:items-center @xl:justify-between @xl:gap-4">
                    <p className="min-w-0 break-words text-[13px] text-[var(--text-primary)]">
                      {m.codigo ? <span className="mr-1 font-mono text-[12px] text-[var(--text-secondary)]">{m.codigo}</span> : null}
                      {m.nombre}
                    </p>
                    <p className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                      <strong className="text-[var(--text-primary)]">{fmt(m.cantidadSemana, 2)} {m.unidad}</strong>
                      {m.cantidadAcumulada !== null ? ` · acumulado ${fmt(m.cantidadAcumulada, 2)}` : ""}
                      {m.cantidadContrato !== null ? ` de ${fmt(m.cantidadContrato, 2)}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="mb-2 font-mono text-[10.5px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">Fotos de la semana</h3>
            {c.fotos.total === 0 ? (
              <Vacio titulo="Sin fotos">No se subieron fotos en los partes diarios de la semana.</Vacio>
            ) : (
              <>
                <p className="mb-2 text-[12.5px] text-[var(--text-secondary)]">
                  {c.fotos.total} foto(s) en los partes diarios de la semana.{" "}
                  {c.fotos.enlaces.length === 0
                    ? "El parte diario las guarda dentro del propio registro, sin un enlace directo: ábrelas desde Ejecución › Parte diario."
                    : c.fotos.enlaces.length < c.fotos.total
                      ? `Hay enlace directo para ${c.fotos.enlaces.length}; el resto está dentro de cada parte diario.`
                      : ""}
                </p>
                <ul className="flex flex-wrap gap-2">
                  {c.fotos.enlaces.map((u, i) => (
                    <li key={u}>
                      <a
                        href={u}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center border border-[var(--border-default)] px-3 font-mono text-[10.5px] font-bold uppercase tracking-widest text-[var(--text-primary)] hover:border-[var(--text-primary)]"
                      >
                        Foto {i + 1}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </Panel>

      <Panel titulo="Incidencias">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 @xl:grid-cols-3">
          {[
            ["RDI abiertas", c.incidencias.rdi.disponible, c.incidencias.rdi.abiertas],
            ["RDI nuevas en la semana", c.incidencias.rdi.disponible, c.incidencias.rdi.nuevasSemana],
            ["NCR abiertas", c.incidencias.ncr.disponible, c.incidencias.ncr.abiertas],
            ["NCR nuevas en la semana", c.incidencias.ncr.disponible, c.incidencias.ncr.nuevasSemana],
            ["Accidentes en la semana", c.incidencias.sso.disponible, c.incidencias.sso.accidentesSemana],
            ["Días perdidos en la semana", c.incidencias.sso.disponible, c.incidencias.sso.diasPerdidosSemana],
          ].map(([etiqueta, ok, valor]) => (
            <div key={String(etiqueta)}>
              <dt className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">{String(etiqueta)}</dt>
              <dd className="mt-1 font-mono text-[18px] font-bold tabular-nums text-[var(--text-primary)]">{ok ? String(valor) : "Sin datos"}</dd>
            </div>
          ))}
        </dl>
      </Panel>

      {c.faltantes.avisos.length > 0 ? (
        <Panel titulo="Datos que faltaron" nota="El reporte no inventa lo que no está en la obra.">
          <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-[var(--text-primary)]">
            {c.faltantes.avisos.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {reporte.envios.length > 0 ? (
        <Panel titulo="Envíos por correo" nota={`Último intento: ${fechaHoraCL(ultimoEnvio.enviadoEn)}.`}>
          <ul className="divide-y divide-[var(--border-subtle)]">
            {[...reporte.envios].reverse().map((e, i) => (
              <li key={e.enviadoEn + i} className="flex flex-col gap-1 py-2.5 text-[12.5px] @xl:flex-row @xl:items-center @xl:justify-between">
                <span className="min-w-0 break-all text-[var(--text-primary)]">{e.destinatarios.join(", ")}</span>
                <span className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] uppercase tracking-wide text-[var(--text-secondary)]">
                  {fechaHoraCL(e.enviadoEn)} · {e.automatico ? "automático" : "manual"}
                  <B2BBadge tono={e.ok ? "ok" : "alerta"}>{e.ok ? "Enviado" : "No salió"}</B2BBadge>
                </span>
                {!e.ok && e.error ? <span className="text-[12px] text-[var(--status-error)]">{e.error}</span> : null}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      <p className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
        Semana del {fmtFecha(c.semana.inicio)} al {fmtFecha(c.semana.fin)} · huella {reporte.cifrasHash.slice(0, 10).toUpperCase()}
      </p>
    </motion.div>
  );
}
