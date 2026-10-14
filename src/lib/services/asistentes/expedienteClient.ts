/**
 * ObraPro Chile — Cliente HTTP del Cerebro del expediente (navegador).
 *
 * Los componentes no hablan con Firestore: todo pasa por las rutas
 * `/api/asistentes/expediente/*` con el token de sesión. Cada llamada devuelve
 * datos tipados o lanza `ErrorExpediente` con un mensaje apto para mostrar.
 */

import { auth } from "@/lib/firebase";
import type {
  ChatExpediente,
  DocumentoExpediente,
  MensajeChat,
} from "@/lib/domain/asistentes/expediente/tipos";

const BASE = "/api/asistentes/expediente";

export class ErrorExpediente extends Error {
  constructor(
    mensaje: string,
    readonly status: number,
    readonly codigo?: string,
  ) {
    super(mensaje);
    this.name = "ErrorExpediente";
  }
}

export interface CuotaJSON {
  plan: string;
  mes: string;
  usado: number;
  /** `null` = sin tope. */
  limite: number | null;
  restante: number | null;
}

export interface ListadoExpedienteJSON {
  documentos: DocumentoExpediente[];
  cupos: {
    documentos: number;
    maxDocumentos: number;
    paginas: number;
    maxPaginas: number;
    maxBytesArchivo: number;
  };
}

export interface PaginaJSON {
  documentoId: string;
  titulo: string;
  version: string;
  pagina: number;
  texto: string;
  recortada: boolean;
  totalPaginas: number;
}

export interface RespuestaConversacionJSON {
  mensajes: MensajeChat[];
  desdeCache: boolean;
  cuota: CuotaJSON | null;
  aviso: string;
}

async function token(): Promise<string> {
  const t = await auth.currentUser?.getIdToken();
  if (!t) throw new ErrorExpediente("Tu sesión expiró. Vuelve a iniciar sesión.", 401, "no_autenticado");
  return t;
}

function mensajePorStatus(status: number): string {
  if (status === 413) return "El archivo es demasiado grande para subirlo. Divide el PDF en partes más pequeñas.";
  if (status === 401) return "Tu sesión expiró. Vuelve a iniciar sesión.";
  if (status === 429) return "Demasiadas solicitudes. Espera unos segundos e intenta de nuevo.";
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
  throw new ErrorExpediente(error.error ?? mensajePorStatus(res.status), res.status, error.codigo);
}

async function pedir(ruta: string, proyectoId: string, init: RequestInit = {}): Promise<Response> {
  const t = await token();
  const sep = ruta.includes("?") ? "&" : "?";
  try {
    return await fetch(`${BASE}/${ruta}${sep}proyectoId=${encodeURIComponent(proyectoId)}`, {
      ...init,
      headers: { ...(init.headers ?? {}), Authorization: `Bearer ${t}` },
    });
  } catch {
    throw new ErrorExpediente("Sin conexión con el servidor. Revisa tu red e intenta de nuevo.", 0);
  }
}

async function enviarJSON<T>(ruta: string, proyectoId: string, body: object): Promise<T> {
  const res = await pedir(ruta, proyectoId, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, proyectoId }),
  });
  return leer<T>(res);
}

export const expedienteApi = {
  async listar(proyectoId: string): Promise<ListadoExpedienteJSON> {
    return leer(await pedir("documentos", proyectoId));
  },

  async subir(
    proyectoId: string,
    archivo: File,
    datos: { tipo: string; titulo?: string; version?: string },
  ): Promise<{ documento: DocumentoExpediente; advertencias: string[] }> {
    const form = new FormData();
    form.set("file", archivo);
    form.set("tipo", datos.tipo);
    if (datos.titulo) form.set("titulo", datos.titulo);
    if (datos.version) form.set("version", datos.version);
    return leer(await pedir("documentos", proyectoId, { method: "POST", body: form }));
  },

  async eliminar(proyectoId: string, docId: string): Promise<void> {
    await leer(await pedir(`documentos/${encodeURIComponent(docId)}`, proyectoId, { method: "DELETE" }));
  },

  async verPagina(proyectoId: string, docId: string, pagina: number): Promise<PaginaJSON> {
    return leer(await pedir(`documentos/${encodeURIComponent(docId)}/paginas/${pagina}`, proyectoId));
  },

  /** Abre el PDF original en una pestaña nueva (descarga autenticada → blob). */
  async abrirArchivo(proyectoId: string, docId: string): Promise<void> {
    const res = await pedir(`documentos/${encodeURIComponent(docId)}/archivo`, proyectoId);
    if (!res.ok) await leer(res);
    const url = URL.createObjectURL(await res.blob());
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },

  async preguntar(proyectoId: string, pregunta: string, documentoIds?: string[]): Promise<RespuestaConversacionJSON> {
    return enviarJSON("preguntar", proyectoId, { pregunta, ...(documentoIds?.length ? { documentoIds } : {}) });
  },

  async comparar(
    proyectoId: string,
    e: { modo: "documentos"; documentoIdA: string; documentoIdB: string; tema?: string } | { modo: "tema"; tema: string },
  ): Promise<RespuestaConversacionJSON> {
    return enviarJSON("comparar", proyectoId, e);
  },

  async leerChat(proyectoId: string): Promise<Pick<ChatExpediente, "mensajes" | "actualizadoEn">> {
    return leer(await pedir("chat", proyectoId));
  },

  async borrarChat(proyectoId: string): Promise<void> {
    await leer(await pedir("chat", proyectoId, { method: "DELETE" }));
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
