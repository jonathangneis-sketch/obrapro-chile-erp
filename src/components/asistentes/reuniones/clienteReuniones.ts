"use client";

/**
 * Cliente HTTP del asistente «Secretario de reuniones». Los componentes no
 * hablan con Firestore: todo pasa por /api/asistentes/reuniones/** (que aplica
 * sesión, rol, plan y verificación de citas en el servidor).
 */
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import type { ActaEdicion } from "@/lib/domain/asistentes/reuniones/acta";
import type {
  DetalleReunion,
  ListaReuniones,
  RespuestaActa,
  RespuestaCompromisos,
  RespuestaConfirmarPpc,
  RespuestaPpc,
} from "@/lib/domain/asistentes/reuniones/respuestas";
import type { BorradorCorreo } from "@/lib/domain/asistentes/reuniones/correo";
import type {
  CausaIncumplimiento,
  CompromisoConEstado,
  Asistente,
  Reunion,
  TipoReunion,
} from "@/lib/domain/asistentes/reuniones/tipos";
import type { EstadoAsistente } from "@/lib/ai/asistentes/tipos";

export class ErrorApi extends Error {
  constructor(
    mensaje: string,
    readonly status: number,
  ) {
    super(mensaje);
  }
}

const BASE = "/api/asistentes/reuniones";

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
    listar: () => llamar<ListaReuniones>(`${BASE}?${q}`, {}, "No se pudieron cargar las reuniones."),
    crear: (b: { titulo?: string; fecha: string; hora?: string | null; lugar?: string | null; tipo: TipoReunion; asistentes?: Asistente[] }) =>
      llamar<{ reunion: Reunion }>(BASE, { method: "POST", ...json({ proyectoId, ...b }) }),
    detalle: (id: string) => llamar<DetalleReunion>(`${BASE}/${id}?${q}`, {}, "No se pudo cargar la reunión."),
    editar: (
      id: string,
      b: {
        titulo?: string;
        fecha?: string;
        hora?: string | null;
        lugar?: string | null;
        tipo?: TipoReunion;
        asistentes?: Asistente[];
        agendaManual?: { id?: string; titulo: string; detalle?: string | null; responsable?: string | null }[];
      },
    ) => llamar<{ reunion: Reunion }>(`${BASE}/${id}`, { method: "PATCH", ...json({ proyectoId, ...b }) }),
    eliminar: (id: string) => llamar<{ ok: true }>(`${BASE}/${id}?${q}`, { method: "DELETE" }),
    regenerarAgenda: (id: string) => llamar<{ reunion: Reunion }>(`${BASE}/${id}/agenda`, { method: "POST", ...json({ proyectoId }) }),
    subirArchivo: (id: string, archivo: File) => {
      const form = new FormData();
      form.set("proyectoId", proyectoId);
      form.set("file", archivo);
      return llamar<{ reunion: Reunion }>(`${BASE}/${id}/transcripcion`, { method: "POST", body: form });
    },
    pegarTexto: (id: string, texto: string) =>
      llamar<{ reunion: Reunion }>(`${BASE}/${id}/transcripcion`, { method: "POST", ...json({ proyectoId, texto, formato: "pegado" }) }),
    generarActa: (id: string, o: { reemplazar?: boolean; semana?: string } = {}) =>
      llamar<RespuestaActa>(`${BASE}/${id}/acta/generar`, { method: "POST", ...json({ proyectoId, ...o }) }),
    guardarActa: (id: string, acta: ActaEdicion) =>
      llamar<{ reunion: Reunion }>(`${BASE}/${id}/acta`, { method: "PUT", ...json({ proyectoId, ...acta }) }),
    cambiarEstado: (id: string, estado: EstadoAsistente, confirmarNoVerificadas?: boolean) =>
      llamar<{ reunion: Reunion }>(`${BASE}/${id}/estado`, { method: "POST", ...json({ proyectoId, estado, confirmarNoVerificadas }) }),
    ppc: (id: string, semana?: string) =>
      llamar<RespuestaPpc>(`${BASE}/${id}/ppc?${q}${semana ? `&semana=${semana}` : ""}`, {}, "No se pudo calcular el PPC."),
    confirmarPpc: (
      id: string,
      semana: string,
      causas: { tarjetaId: string; causa: CausaIncumplimiento; nota?: string | null; origen: "ia" | "manual" }[],
    ) => llamar<RespuestaConfirmarPpc>(`${BASE}/${id}/ppc`, { method: "POST", ...json({ proyectoId, semana, causas }) }),
    compromisos: (reunionId?: string) =>
      llamar<RespuestaCompromisos>(`${BASE}/compromisos?${q}${reunionId ? `&reunionId=${reunionId}` : ""}`, {}, "No se pudieron cargar los compromisos."),
    crearCompromiso: (b: { reunionId?: string | null; descripcion: string; responsable: string; fechaCompromiso?: string | null }) =>
      llamar<{ compromiso: CompromisoConEstado }>(`${BASE}/compromisos`, { method: "POST", ...json({ proyectoId, ...b }) }),
    editarCompromiso: (
      id: string,
      b: { descripcion?: string; responsable?: string; fechaCompromiso?: string | null; nota?: string | null; estado?: "abierto" | "cumplido" },
    ) => llamar<{ compromiso: CompromisoConEstado }>(`${BASE}/compromisos/${id}`, { method: "PATCH", ...json({ proyectoId, ...b }) }),
    eliminarCompromiso: (id: string) => llamar<{ ok: true }>(`${BASE}/compromisos/${id}?${q}`, { method: "DELETE" }),
    borradorCorreo: (id: string) => llamar<BorradorCorreo>(`${BASE}/${id}/correo?${q}`, {}, "No se pudo preparar el borrador."),
    enviarCorreo: (id: string, b: { destinatarios: string[]; asunto: string; cuerpo: string }) =>
      llamar<{ ok: true; reunion: Reunion }>(`${BASE}/${id}/correo/enviar`, { method: "POST", ...json({ proyectoId, ...b, confirmado: true }) }),
    /** Abre el PDF en una pestaña nueva (la descarga lleva el token, por eso no es un enlace directo). */
    async abrirPdf(id: string): Promise<void> {
      const res = await authFetch(`${BASE}/${id}/pdf?${q}`);
      if (!res.ok) throw new ErrorApi(await mensajeDeError(res, "No se pudo generar el PDF."), res.status);
      const url = URL.createObjectURL(await res.blob());
      const w = window.open(url, "_blank", "noopener");
      if (!w) {
        const a = document.createElement("a");
        a.href = url;
        a.download = "acta.pdf";
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    },
  };
}

export type ClienteReuniones = ReturnType<typeof crearCliente>;

export function mensaje(e: unknown, porDefecto = "Ocurrió un error. Intenta de nuevo."): string {
  return e instanceof Error && e.message ? e.message : porDefecto;
}
