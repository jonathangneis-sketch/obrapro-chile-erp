/**
 * Piezas comunes de las rutas `/api/asistentes/reuniones/**`.
 *
 * Dos «slugs» a propósito: el slug es la llave de rate limit Y de cuota.
 *  - `reuniones`        → lo que llama al modelo (acta): 10 por minuto, cuenta cuota.
 *  - `reuniones-datos`  → leer y editar datos (no consume cuota): 120 por minuto,
 *    porque una pantalla de detalle hace varias lecturas seguidas.
 * Todas exigen sesión, rol del módulo `proyectos`, proyecto de la organización
 * del token y un plan con asistentes (lo aplica `crearRutaAsistente`).
 */
import type { ContextoAsistente } from "@/lib/ai/asistentes/ruta";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import type { CtxProyecto } from "./reunionesService";

export const SLUG_IA = "reuniones";
export const SLUG_DATOS = "reuniones-datos";

/** Config base de las rutas que no llaman al modelo. */
export const BASE_DATOS = {
  asistente: SLUG_DATOS,
  permiso: "proyectos",
  consumoCuota: 0,
  rateLimit: { maxRequests: 120, windowMs: 60_000 },
} as const;

const ID = /^[A-Za-z0-9_-]{1,160}$/;

/** `/api/asistentes/reuniones/{reunionId}/…` → `reunionId` (validado). */
export function reunionIdDeUrl(req: Request): string {
  const partes = new URL(req.url).pathname.split("/").filter(Boolean);
  const i = partes.indexOf("reuniones");
  const id = i >= 0 ? partes[i + 1] : undefined;
  if (!id || !ID.test(id)) throw new ErrorAsistente("solicitud_invalida", "Identificador de reunión inválido.");
  return id;
}

/** `/api/asistentes/reuniones/compromisos/{compromisoId}` → `compromisoId` (validado). */
export function compromisoIdDeUrl(req: Request): string {
  const partes = new URL(req.url).pathname.split("/").filter(Boolean);
  const i = partes.indexOf("compromisos");
  const id = i >= 0 ? partes[i + 1] : undefined;
  if (!id || !ID.test(id)) throw new ErrorAsistente("solicitud_invalida", "Identificador de compromiso inválido.");
  return id;
}

export function ctxServicio(ctx: Pick<ContextoAsistente<unknown>, "proyectoId" | "organizationId" | "uid">): CtxProyecto {
  return { proyectoId: ctx.proyectoId, organizationId: ctx.organizationId, uid: ctx.uid };
}

/** Servicio real, cargado perezosamente (no exige entorno de Firebase al importar). */
export async function servicioReuniones() {
  return (await import("./reunionesServicioReal")).servicioReunionesReal();
}
