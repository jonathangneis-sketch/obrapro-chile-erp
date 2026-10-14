/**
 * ObraPro Chile — Cliente HTTP del Revisor de contratos (navegador).
 *
 * Los componentes no hablan con Firestore: todo pasa por las rutas
 * `/api/asistentes/contratos/*` con el token de sesión. Cada llamada devuelve
 * datos tipados o lanza `ErrorContratos` con un mensaje apto para mostrar.
 */

import type { RolDocumento } from "@/lib/domain/asistentes/contratos/constantes";
import type { CambiosRiesgo } from "@/lib/domain/asistentes/contratos/edicion";
import type { DocumentoRevision, ResumenRevision, RevisionContrato } from "@/lib/domain/asistentes/contratos/tipos";
import type { EstadoAsistente } from "@/lib/ai/asistentes/tipos";
import { auth } from "@/lib/firebase";

const BASE = "/api/asistentes/contratos";

/** Revisión tal como la devuelve la API: además dice si el análisis quedó desactualizado. */
export interface VistaRevision extends RevisionContrato {
  desactualizada: boolean;
}

export interface CuotaJSON {
  plan: string;
  mes: string;
  usado: number;
  /** `null` = sin tope. */
  limite: number | null;
  restante: number | null;
}

export interface PaginaContratoJSON {
  documentoId: string;
  documento: string;
  pagina: number;
  totalPaginas: number;
  texto: string;
  origen: "pdf" | "texto";
}

export class ErrorContratos extends Error {
  constructor(
    mensaje: string,
    readonly status: number,
    readonly codigo?: string,
  ) {
    super(mensaje);
    this.name = "ErrorContratos";
  }
}

async function token(): Promise<string> {
  const t = await auth.currentUser?.getIdToken();
  if (!t) throw new ErrorContratos("Tu sesión expiró. Vuelve a iniciar sesión.", 401, "no_autenticado");
  return t;
}

export function mensajePorStatus(status: number): string {
  if (status === 413) return "El archivo es demasiado grande para subirlo (máximo 4 MB por archivo). Comprime el PDF o súbelo en partes.";
  if (status === 401) return "Tu sesión expiró. Vuelve a iniciar sesión.";
  if (status === 429) return "Demasiadas solicitudes. Espera unos segundos e intenta de nuevo.";
  if (status === 504) return "El análisis tardó demasiado. Intenta de nuevo; no se descontó la consulta.";
  if (status >= 500) return "El servicio no respondió. Intenta de nuevo en unos minutos.";
  return "No se pudo completar la solicitud.";
}

async function leer<T>(res: Response): Promise<T> {
  if (res.ok) return (await res.json()) as T;
  let error: { error?: string; codigo?: string } = {};
  try {
    error = await res.json();
  } catch {
    // Respuesta no-JSON (p. ej. el límite de tamaño de la plataforma): mensaje genérico por status.
  }
  throw new ErrorContratos(error.error ?? mensajePorStatus(res.status), res.status, error.codigo);
}

async function pedir(ruta: string, proyectoId: string, init: RequestInit = {}, extra = ""): Promise<Response> {
  const t = await token();
  const qs = `proyectoId=${encodeURIComponent(proyectoId)}${extra ? `&${extra}` : ""}`;
  try {
    return await fetch(`${BASE}${ruta}?${qs}`, {
      ...init,
      headers: { ...(init.headers ?? {}), Authorization: `Bearer ${t}` },
    });
  } catch {
    throw new ErrorContratos("Sin conexión con el servidor. Revisa tu red e intenta de nuevo.", 0);
  }
}

const json = (cuerpo: object): RequestInit => ({
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(cuerpo),
});

/** Sube un formulario con progreso real (fetch no reporta el avance de la subida). */
function enviarFormulario<T>(url: string, form: FormData, tokenSesion: string, alProgreso?: (fraccion: number) => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("Authorization", `Bearer ${tokenSesion}`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && alProgreso) alProgreso(e.loaded / e.total);
    };
    xhr.onerror = () => reject(new ErrorContratos("Sin conexión con el servidor. Revisa tu red e intenta de nuevo.", 0));
    xhr.ontimeout = () => reject(new ErrorContratos("La subida tardó demasiado. Intenta de nuevo.", 0));
    xhr.onload = () => {
      let cuerpo: { error?: string; codigo?: string } & Record<string, unknown> = {};
      try {
        cuerpo = JSON.parse(xhr.responseText || "{}");
      } catch {
        // no-JSON
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(cuerpo as T);
      else reject(new ErrorContratos(cuerpo.error ?? mensajePorStatus(xhr.status), xhr.status, cuerpo.codigo));
    };
    xhr.timeout = 120_000;
    xhr.send(form);
  });
}

export type EntradaSubida = { archivo: File } | { texto: string; nombre: string };

export const contratosApi = {
  async listar(proyectoId: string): Promise<ResumenRevision[]> {
    return (await leer<{ revisiones: ResumenRevision[] }>(await pedir("", proyectoId))).revisiones;
  },

  async obtener(proyectoId: string, revisionId: string): Promise<VistaRevision> {
    return (await leer<{ revision: VistaRevision }>(await pedir("", proyectoId, {}, `revisionId=${encodeURIComponent(revisionId)}`))).revision;
  },

  async crear(proyectoId: string, titulo: string): Promise<VistaRevision> {
    return (await leer<{ revision: VistaRevision }>(await pedir("", proyectoId, { method: "POST", ...json({ proyectoId, titulo }) }))).revision;
  },

  async eliminar(proyectoId: string, revisionId: string): Promise<void> {
    await leer(await pedir("", proyectoId, { method: "DELETE" }, `revisionId=${encodeURIComponent(revisionId)}`));
  },

  async subirDocumento(
    proyectoId: string,
    revisionId: string,
    rol: RolDocumento,
    entrada: EntradaSubida,
    alProgreso?: (fraccion: number) => void,
  ): Promise<{ documento: DocumentoRevision; revision: VistaRevision }> {
    const form = new FormData();
    form.set("proyectoId", proyectoId);
    form.set("revisionId", revisionId);
    form.set("rol", rol);
    if ("archivo" in entrada) form.set("file", entrada.archivo);
    else {
      form.set("texto", entrada.texto);
      form.set("nombre", entrada.nombre);
    }
    return enviarFormulario(`${BASE}/documentos?proyectoId=${encodeURIComponent(proyectoId)}`, form, await token(), alProgreso);
  },

  async quitarDocumento(proyectoId: string, revisionId: string, documentoId: string): Promise<VistaRevision> {
    const r = await leer<{ revision: VistaRevision }>(
      await pedir("/documentos", proyectoId, { method: "DELETE" }, `revisionId=${encodeURIComponent(revisionId)}&documentoId=${encodeURIComponent(documentoId)}`),
    );
    return r.revision;
  },

  async analizar(proyectoId: string, revisionId: string, forzar = false): Promise<{ revision: VistaRevision; desdeCache: boolean; cuota: CuotaJSON | null }> {
    return leer(await pedir("/analizar", proyectoId, { method: "POST", ...json({ proyectoId, revisionId, forzar }) }));
  },

  async editarRiesgo(proyectoId: string, revisionId: string, riesgoId: string, cambios: CambiosRiesgo): Promise<VistaRevision> {
    const r = await leer<{ revision: VistaRevision }>(
      await pedir("", proyectoId, { method: "PATCH", ...json({ proyectoId, revisionId, accion: "riesgo", riesgoId, cambios }) }),
    );
    return r.revision;
  },

  async editarConflicto(proyectoId: string, revisionId: string, conflictoId: string, estado: "pendiente" | "revisado" | "descartado"): Promise<VistaRevision> {
    const r = await leer<{ revision: VistaRevision }>(
      await pedir("", proyectoId, { method: "PATCH", ...json({ proyectoId, revisionId, accion: "conflicto", conflictoId, estado }) }),
    );
    return r.revision;
  },

  async cambiarEstado(proyectoId: string, revisionId: string, estado: EstadoAsistente, reconoceNoVerificadas?: boolean): Promise<VistaRevision> {
    const r = await leer<{ revision: VistaRevision }>(
      await pedir("", proyectoId, { method: "PATCH", ...json({ proyectoId, revisionId, accion: "estado", estado, ...(reconoceNoVerificadas !== undefined ? { reconoceNoVerificadas } : {}) }) }),
    );
    return r.revision;
  },

  async renombrar(proyectoId: string, revisionId: string, titulo: string): Promise<VistaRevision> {
    const r = await leer<{ revision: VistaRevision }>(
      await pedir("", proyectoId, { method: "PATCH", ...json({ proyectoId, revisionId, accion: "titulo", titulo }) }),
    );
    return r.revision;
  },

  async verPagina(proyectoId: string, revisionId: string, documentoId: string, pagina: number): Promise<PaginaContratoJSON> {
    return leer(
      await pedir("/pagina", proyectoId, {}, `revisionId=${encodeURIComponent(revisionId)}&documentoId=${encodeURIComponent(documentoId)}&pagina=${pagina}`),
    );
  },

  /** Abre el informe PDF en una pestaña nueva (la descarga lleva el token, por eso no es un enlace directo). */
  async abrirInforme(proyectoId: string, revisionId: string): Promise<void> {
    const res = await pedir("/pdf", proyectoId, {}, `revisionId=${encodeURIComponent(revisionId)}`);
    if (!res.ok) await leer(res);
    const url = URL.createObjectURL(await res.blob());
    const w = window.open(url, "_blank", "noopener");
    if (!w) {
      const a = document.createElement("a");
      a.href = url;
      a.download = "revision-contrato.pdf";
      a.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },

  /** Uso mensual de consultas de IA (no consume). */
  async cuota(): Promise<(CuotaJSON & { incluyeIA: boolean }) | null> {
    try {
      const t = await token();
      const res = await fetch("/api/asistentes/cuota", { headers: { Authorization: `Bearer ${t}` } });
      return res.ok ? ((await res.json()) as CuotaJSON & { incluyeIA: boolean }) : null;
    } catch {
      return null;
    }
  },
};
