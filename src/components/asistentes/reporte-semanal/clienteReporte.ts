"use client";

/**
 * Cliente HTTP del asistente «Reporte del domingo». Los componentes no hablan
 * con Firestore: todo pasa por /api/asistentes/reporte-semanal/** (sesión, rol,
 * plan y permisos se aplican en el servidor; el correo nunca sale sin una acción
 * explícita de la persona).
 */
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import type { ConfigReporte, ReporteSemanalDoc } from "@/lib/domain/asistentes/reporteSemanal";
import type { EstadoAsistente } from "@/lib/ai/asistentes/tipos";
import type { ReporteConIntegridad, ResumenListaReporte } from "@/lib/services/asistentes/reporteSemanalService";
import { abrirDocumento } from "@/lib/documentos/visorDocumento";

export class ErrorApi extends Error {
  constructor(
    mensaje: string,
    readonly status: number,
  ) {
    super(mensaje);
  }
}

export interface ListaReportes {
  semanaActual: string;
  reportes: ResumenListaReporte[];
}

export interface RespuestaConfig {
  config: ConfigReporte;
  puedeEditar: boolean;
}

const BASE = "/api/asistentes/reporte-semanal";

async function llamar<T>(url: string, init: RequestInit = {}, porDefecto = "No se pudo completar la acción."): Promise<T> {
  const res = await authFetch(url, init);
  if (!res.ok) throw new ErrorApi(await mensajeDeError(res, porDefecto), res.status);
  return (await res.json()) as T;
}

const json = (body: unknown): RequestInit => ({
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export function crearCliente(proyectoId: string) {
  const q = `proyectoId=${encodeURIComponent(proyectoId)}`;
  return {
    listar: () => llamar<ListaReportes>(`${BASE}?${q}`, {}, "No se pudieron cargar los reportes."),
    leer: (clave: string) =>
      llamar<{ reporte: ReporteConIntegridad }>(`${BASE}?${q}&clave=${encodeURIComponent(clave)}`, {}, "No se pudo cargar el reporte."),
    generar: (o: { semana?: string; reemplazar?: boolean } = {}) =>
      llamar<{ ok: true; creado: boolean; reporte: ReporteSemanalDoc }>(`${BASE}`, { method: "POST", ...json({ proyectoId, ...o }) }, "No se pudo generar el reporte."),
    editar: (clave: string, cambio: { resumenTexto?: string; puntosAtencion?: string[]; estado?: EstadoAsistente }) =>
      llamar<{ ok: true; reporte: ReporteSemanalDoc }>(`${BASE}`, { method: "PATCH", ...json({ proyectoId, clave, ...cambio }) }, "No se pudo guardar el cambio."),
    configuracion: () => llamar<RespuestaConfig>(`${BASE}/configuracion?${q}`, {}, "No se pudo cargar la configuración."),
    guardarConfiguracion: (b: { envioHabilitado?: boolean; envioAutomatico?: boolean; destinatarios?: string[] }) =>
      llamar<RespuestaConfig & { ok: true }>(`${BASE}/configuracion`, { method: "PUT", ...json({ proyectoId, ...b }) }, "No se pudo guardar la configuración."),
    enviar: (clave: string) =>
      llamar<{ ok: true; reporte: ReporteSemanalDoc }>(`${BASE}/enviar`, { method: "POST", ...json({ proyectoId, clave }) }, "No se pudo enviar el correo."),
    /** Abre el PDF en una pestaña nueva (la descarga lleva el token, por eso no es un enlace directo). */
    async abrirPdf(clave: string): Promise<void> {
      const res = await authFetch(`${BASE}/pdf?${q}&clave=${encodeURIComponent(clave)}`);
      if (!res.ok) throw new ErrorApi(await mensajeDeError(res, "No se pudo generar el PDF."), res.status);
      const blob = await res.blob();
      // Vista previa dentro de ObraPro; «Descargar» está en el visor.
      abrirDocumento({
        blob: blob.type ? blob : new Blob([blob], { type: "application/pdf" }),
        nombreArchivo: `Reporte_semanal_${clave}.pdf`,
        titulo: `Reporte semanal ${clave}`,
      });
    },
  };
}

export type ClienteReporte = ReturnType<typeof crearCliente>;

export function mensaje(e: unknown, porDefecto = "Ocurrió un error. Intenta de nuevo."): string {
  return e instanceof Error && e.message ? e.message : porDefecto;
}
