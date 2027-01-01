"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, RefreshCw, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { B2BButton } from "@/components/b2b";
import { HREF_PLANES } from "@/config/navegacion";
import { etiquetaSemana, semanaAnterior, semanaDesdeClave, type ReporteSemanalDoc } from "@/lib/domain/asistentes/reporteSemanal";
import type { EstadoAsistente } from "@/lib/ai/asistentes/tipos";
import type { ReporteConIntegridad } from "@/lib/services/asistentes/reporteSemanalService";
import { ErrorApi, crearCliente, mensaje, type ListaReportes, type RespuestaConfig } from "./clienteReporte";
import { ListaSemanas } from "./ListaSemanas";
import { PanelConfiguracion } from "./PanelConfiguracion";
import { VistaReporte } from "./VistaReporte";
import { Aviso, BOTON, CAMPO, Confirmacion, Etiquetado, Panel, Vacio } from "./ui";

type Trabajando = null | "generar" | "accion" | "config";

function aDetalle(r: ReporteSemanalDoc, integridadOk: boolean): ReporteConIntegridad {
  return { ...r, integridadOk };
}

export function ReporteSemanalWorkspace({ proyectoId }: { proyectoId: string }) {
  const api = useMemo(() => crearCliente(proyectoId), [proyectoId]);
  const [lista, setLista] = useState<ListaReportes | null>(null);
  const [error, setError] = useState<ErrorApi | Error | null>(null);
  const [clave, setClave] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<ReporteConIntegridad | null>(null);
  const [errorDetalle, setErrorDetalle] = useState<string | null>(null);
  const [config, setConfig] = useState<RespuestaConfig | null>(null);
  const [trabajando, setTrabajando] = useState<Trabajando>(null);
  const [semanaGenerar, setSemanaGenerar] = useState<string>("");
  const [reemplazo, setReemplazo] = useState(false);
  const [verConfig, setVerConfig] = useState(false);
  const pedido = useRef(0);
  const inicial = useRef(true);

  const cargarLista = useCallback(async () => {
    const l = await api.listar();
    setLista(l);
    setError(null);
    return l;
  }, [api]);

  // Carga inicial: lista + configuración (la configuración es opcional: si falla, no se bloquea el reporte).
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const [l, cfg] = await Promise.all([api.listar(), api.configuracion().catch(() => null)]);
        if (!vivo) return;
        setLista(l);
        setConfig(cfg);
        setSemanaGenerar(l.semanaActual);
        if (inicial.current) {
          inicial.current = false;
          const pedida = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("semana") : null;
          setClave(pedida && l.reportes.some((r) => r.clave === pedida) ? pedida : (l.reportes[0]?.clave ?? null));
        }
      } catch (e) {
        if (vivo) setError(e instanceof Error ? e : new Error("No se pudieron cargar los reportes."));
      }
    })();
    return () => {
      vivo = false;
    };
  }, [api]);

  // Detalle de la semana elegida (ignora respuestas que llegan fuera de orden).
  useEffect(() => {
    if (!clave) return;
    const n = ++pedido.current;
    (async () => {
      try {
        const { reporte } = await api.leer(clave);
        if (n !== pedido.current) return;
        setDetalle(reporte);
        setErrorDetalle(null);
      } catch (e) {
        if (n !== pedido.current) return;
        setDetalle(null);
        setErrorDetalle(mensaje(e, "No se pudo cargar el reporte."));
      }
    })();
  }, [api, clave]);

  const elegir = (c: string) => {
    setDetalle(null);
    setErrorDetalle(null);
    setReemplazo(false);
    setClave(c);
  };

  const opcionesSemana = useMemo(() => {
    if (!lista) return [];
    const actual = semanaDesdeClave(lista.semanaActual);
    if (!actual) return [{ clave: lista.semanaActual, texto: lista.semanaActual }];
    const prev = semanaAnterior(actual);
    return [
      { clave: actual.clave, texto: `Esta semana · ${etiquetaSemana(actual)}` },
      { clave: prev.clave, texto: `Semana anterior · ${etiquetaSemana(prev)}` },
    ];
  }, [lista]);

  const existente = lista?.reportes.find((r) => r.clave === semanaGenerar) ?? null;

  async function generar(reemplazar: boolean) {
    setTrabajando("generar");
    try {
      const { reporte } = await api.generar({ semana: semanaGenerar || undefined, reemplazar });
      toast.success(`Reporte de la semana ${reporte.semana.semana}/${reporte.semana.anio} generado como borrador.`);
      setReemplazo(false);
      await cargarLista();
      setDetalle(null);
      setClave(reporte.clave);
      // Si ya estaba seleccionada, el efecto no se dispara: se recarga a mano.
      if (reporte.clave === clave) {
        const { reporte: r } = await api.leer(reporte.clave);
        setDetalle(r);
      }
    } catch (e) {
      toast.error(mensaje(e));
      setReemplazo(false);
    } finally {
      setTrabajando(null);
    }
  }

  function pulsarGenerar() {
    if (existente?.estado === "emitido") return;
    if (existente) setReemplazo(true);
    else void generar(false);
  }

  async function guardarResumen(c: { resumenTexto: string; puntosAtencion: string[] }): Promise<boolean> {
    if (!detalle) return false;
    setTrabajando("accion");
    try {
      const { reporte } = await api.editar(detalle.clave, c);
      setDetalle(aDetalle(reporte, detalle.integridadOk));
      void cargarLista().catch(() => undefined);
      toast.success(detalle.estado === "revisado" ? "Cambios guardados. El reporte volvió a borrador." : "Cambios guardados.");
      return true;
    } catch (e) {
      toast.error(mensaje(e));
      return false;
    } finally {
      setTrabajando(null);
    }
  }

  async function cambiarEstado(estado: EstadoAsistente): Promise<boolean> {
    if (!detalle) return false;
    setTrabajando("accion");
    try {
      const { reporte } = await api.editar(detalle.clave, { estado });
      setDetalle(aDetalle(reporte, detalle.integridadOk));
      void cargarLista().catch(() => undefined);
      toast.success(estado === "revisado" ? "Reporte marcado como revisado." : estado === "emitido" ? "Reporte emitido." : "Reporte devuelto a borrador.");
      return true;
    } catch (e) {
      toast.error(mensaje(e));
      return false;
    } finally {
      setTrabajando(null);
    }
  }

  async function enviar(): Promise<boolean> {
    if (!detalle) return false;
    setTrabajando("accion");
    try {
      const { reporte } = await api.enviar(detalle.clave);
      setDetalle(aDetalle(reporte, detalle.integridadOk));
      void cargarLista().catch(() => undefined);
      toast.success("Correo enviado.");
      return true;
    } catch (e) {
      toast.error(mensaje(e, "No se pudo enviar el correo."));
      // El intento queda registrado en el reporte: se recarga para mostrarlo.
      try {
        const { reporte } = await api.leer(detalle.clave);
        setDetalle(reporte);
      } catch {
        /* se mantiene lo que había */
      }
      return false;
    } finally {
      setTrabajando(null);
    }
  }

  async function descargarPdf() {
    if (!detalle) return;
    try {
      await api.abrirPdf(detalle.clave);
    } catch (e) {
      toast.error(mensaje(e, "No se pudo generar el PDF."));
    }
  }

  async function guardarConfig(b: { envioHabilitado: boolean; envioAutomatico: boolean; destinatarios: string[] }): Promise<boolean> {
    setTrabajando("config");
    try {
      const r = await api.guardarConfiguracion(b);
      setConfig({ config: r.config, puedeEditar: r.puedeEditar });
      toast.success("Configuración guardada.");
      return true;
    } catch (e) {
      toast.error(mensaje(e));
      return false;
    } finally {
      setTrabajando(null);
    }
  }

  // ── Estados de carga y error ──────────────────────────────────────────────
  if (error && !lista) {
    const sinPlan = error instanceof ErrorApi && error.status === 402;
    return (
      <div className="space-y-4">
        <Aviso tono="alerta">{error.message}</Aviso>
        {sinPlan ? (
          <Link href={HREF_PLANES} className="inline-flex min-h-11 items-center border border-[var(--text-primary)] px-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]">
            Ver planes
          </Link>
        ) : (
          <B2BButton variant="outline" className={BOTON} onClick={() => window.location.reload()}>
            Reintentar
          </B2BButton>
        )}
      </div>
    );
  }
  if (!lista) {
    return (
      <p className="flex items-center gap-2 py-10 text-cuerpo text-[var(--text-secondary)]" role="status">
        <Loader2 size={16} className="animate-spin" aria-hidden /> Cargando reportes…
      </p>
    );
  }

  const sinRevisar = lista.reportes.filter((r) => r.nuevoSinRevisar);
  const ocupado = trabajando !== null;

  return (
    <div className="space-y-6">
      {sinRevisar.length > 0 ? (
        <Aviso>
          {sinRevisar.length === 1
            ? `El asistente generó automáticamente el reporte de la ${etiquetaSemana(sinRevisar[0].semana).split(" · ")[0].toLowerCase()} y está esperando tu revisión.`
            : `El asistente generó automáticamente ${sinRevisar.length} reportes que esperan tu revisión.`}{" "}
          Los reportes automáticos siempre quedan como borrador.
        </Aviso>
      ) : null}

      <Panel
        titulo="Generar reporte"
        nota="Cada domingo desde las 18:00 (hora de Chile) el asistente deja un borrador. También puedes generarlo ahora: las cifras se calculan con los datos de la obra a este momento."
        acciones={
          <B2BButton variant="outline" className={BOTON} icon={Settings2} aria-expanded={verConfig} onClick={() => setVerConfig((v) => !v)}>
            Configuración
          </B2BButton>
        }
      >
        <div className="grid grid-cols-1 items-end gap-4 @xl:grid-cols-[minmax(0,1fr)_auto]">
          <Etiquetado etiqueta="Semana" htmlFor="rs-semana">
            <select id="rs-semana" className={CAMPO} value={semanaGenerar} onChange={(e) => { setSemanaGenerar(e.target.value); setReemplazo(false); }} disabled={ocupado}>
              {opcionesSemana.map((o) => (
                <option key={o.clave} value={o.clave}>
                  {o.texto}
                </option>
              ))}
            </select>
          </Etiquetado>
          <B2BButton className={BOTON} icon={RefreshCw} disabled={ocupado || existente?.estado === "emitido"} onClick={pulsarGenerar}>
            {trabajando === "generar" ? "Generando…" : "Generar ahora"}
          </B2BButton>
        </div>
        {existente?.estado === "emitido" ? (
          <p className="mt-4 text-caption text-[var(--text-secondary)]">Esa semana ya tiene un reporte emitido: no se puede volver a generar.</p>
        ) : null}
        {reemplazo ? (
          <div className="mt-4">
            <Confirmacion
              titulo="Reemplazar el reporte de esa semana"
              confirmar="Reemplazar"
              ocupado={trabajando === "generar"}
              onConfirmar={() => void generar(true)}
              onCancelar={() => setReemplazo(false)}
            >
              Ya existe un reporte de esa semana. Si lo generas de nuevo se reemplazan sus cifras y su resumen, incluidas las ediciones que hayas hecho, y vuelve a borrador.
            </Confirmacion>
          </div>
        ) : null}
      </Panel>

      {verConfig ? (
        <Panel titulo="Configuración del envío por correo" nota="Qué pasa con el reporte después de generarse.">
          {config ? (
            <PanelConfiguracion
              key={config.config.actualizadoEn ?? "inicial"}
              datos={config}
              ocupado={ocupado}
              onGuardar={guardarConfig}
            />
          ) : (
            <Aviso tono="alerta">No se pudo cargar la configuración. Recarga la página para intentarlo de nuevo.</Aviso>
          )}
        </Panel>
      ) : null}

      {lista.reportes.length === 0 ? (
        <Vacio titulo="Todavía no hay reportes de esta obra">
          El asistente deja un borrador cada domingo con la curva S, el SPI, el PPC, las partidas más atrasadas, las fotos y las incidencias de la semana. Si la obra aún no
          tiene Carta Gantt, parte diario o plan semanal, el reporte lo dirá en vez de inventar cifras. Puedes generar el primero ahora.
        </Vacio>
      ) : (
        <div className="grid grid-cols-1 gap-6 @4xl:grid-cols-[300px_minmax(0,1fr)] @4xl:items-start">
          <div className="max-h-72 overflow-y-auto @4xl:max-h-none">
            <ListaSemanas reportes={lista.reportes} seleccionada={clave} onElegir={elegir} />
          </div>
          <div className="min-w-0">
            {detalle ? (
              <VistaReporte
                key={detalle.clave}
                reporte={detalle}
                config={config?.config ?? null}
                ocupado={ocupado}
                acciones={{ guardarResumen, cambiarEstado, enviar, descargarPdf }}
              />
            ) : errorDetalle ? (
              <Aviso tono="alerta">{errorDetalle}</Aviso>
            ) : (
              <p className="flex items-center gap-2 py-10 text-cuerpo text-[var(--text-secondary)]" role="status">
                <Loader2 size={16} className="animate-spin" aria-hidden /> Cargando reporte…
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
