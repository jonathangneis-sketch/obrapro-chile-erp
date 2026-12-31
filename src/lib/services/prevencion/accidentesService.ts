/**
 * Accidentes de la obra (solo servidor, Admin SDK): `accidentes_obra/{id}`.
 *
 * Sin regla en `firestore.rules`, el cierre por defecto la deja fuera del
 * navegador. No existe función para borrar: se corrige o se anula, con historial.
 *
 * Antes vivían en `proyectos/{id}/herramientas/sso`, que cualquier editor podía
 * sobrescribir. Al leer una obra se copian los que falten; el original no se toca.
 */
import { createHash } from "node:crypto";
import { adminDb } from "@/lib/firebaseAdmin";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { cambiarAccidente, desdeRegistroAnterior, nuevoAccidente, type AccidenteObra } from "@/lib/domain/prevencion/accidentes";
import { ErrorFirma } from "@/lib/domain/prevencion/firma/reglas";
import type { ActorPrevencion } from "./firmaSesionService";

type Guardado = AccidenteObra & { organizationId: string; proyectoId: string; creadoEn: string; creadoPor: string };

const coleccion = () => adminDb().collection("accidentes_obra");

async function exigirObra(proyectoId: string, organizationId: string): Promise<void> {
  const snap = proyectoId && !proyectoId.includes("/") ? await adminDb().collection("proyectos").doc(proyectoId).get() : null;
  if (!snap?.exists || (snap.data() as Record<string, unknown>).organizationId !== organizationId)
    throw new ErrorFirma("No encontramos esa obra.", 404);
}

const publico = (id: string, g: Guardado): AccidenteObra => ({
  id, fecha: g.fecha, tipo: g.tipo, trayecto: g.trayecto, diasPerdidos: g.diasPerdidos, descripcion: g.descripcion, area: g.area,
  resuelto: g.resuelto, conocidoEn: g.conocidoEn, denuncia: g.denuncia, avisoAutoridad: g.avisoAutoridad, anulado: g.anulado, historial: g.historial,
});

async function leerGuardados(proyectoId: string, organizationId: string): Promise<Map<string, Guardado>> {
  const snap = await coleccion().where("organizationId", "==", organizationId).where("proyectoId", "==", proyectoId).get();
  return new Map(snap.docs.map((d) => [d.id, d.data() as Guardado]));
}

/** Mismo id siempre para el mismo registro anterior: copiar dos veces no duplica. */
const idAnterior = (proyectoId: string, id: unknown, v: unknown) =>
  `ant-${createHash("sha256").update(`${proyectoId}|${typeof id === "string" && id ? id : JSON.stringify(v)}`).digest("hex").slice(0, 32)}`;

async function copiarAnteriores(proyectoId: string, organizationId: string, ya: Map<string, Guardado>): Promise<void> {
  const snap = await adminDb().collection("proyectos").doc(proyectoId).collection("herramientas").doc("sso").get();
  const data = snap.exists ? ((snap.data() as { data?: { accidentes?: unknown } }).data ?? {}) : {};
  const viejos = Array.isArray(data.accidentes) ? data.accidentes : [];
  for (const v of viejos) {
    const id = idAnterior(proyectoId, (v as { id?: unknown } | null)?.id, v);
    const datos = ya.has(id) ? null : desdeRegistroAnterior(v);
    if (!datos) continue;
    const fila: Guardado = { ...datos, id, organizationId, proyectoId, creadoEn: new Date().toISOString(), creadoPor: "registro-anterior" };
    // Transacción y no `set`: otra pestaña pudo copiarlo y ya tener cambios.
    ya.set(id, await adminDb().runTransaction(async (tx) => {
      const ref = coleccion().doc(id);
      const actual = await tx.get(ref);
      if (actual.exists) return actual.data() as Guardado;
      tx.create(ref, fila);
      return fila;
    }));
  }
}

export async function listarAccidentes(proyectoId: string, organizationId: string): Promise<AccidenteObra[]> {
  await exigirObra(proyectoId, organizationId);
  const filas = await leerGuardados(proyectoId, organizationId);
  await copiarAnteriores(proyectoId, organizationId, filas);
  return [...filas].map(([id, g]) => publico(id, g)).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id));
}

export async function registrarAccidente(proyectoId: string, cuerpo: unknown, actor: ActorPrevencion): Promise<AccidenteObra> {
  await exigirObra(proyectoId, actor.organizationId);
  const ahora = new Date();
  const datos = nuevoAccidente(cuerpo, fechaISOChile(ahora), ahora, actor.nombre);
  // El id lo pone el formulario: reintentar tras un corte de red no duplica.
  const clave = (cuerpo as { clave?: unknown } | null)?.clave;
  if (typeof clave !== "string" || !/^[\w-]{16,64}$/.test(clave)) throw new ErrorFirma("Solicitud no válida.", 400);
  const ref = coleccion().doc(`acc-${createHash("sha256").update(`${actor.organizationId}|${proyectoId}|${clave}`).digest("hex").slice(0, 32)}`);
  const fila: Guardado = { ...datos, id: ref.id, organizationId: actor.organizationId, proyectoId, creadoEn: ahora.toISOString(), creadoPor: actor.uid };
  const guardado = await adminDb().runTransaction(async (tx) => {
    const actual = await tx.get(ref);
    if (actual.exists) return actual.data() as Guardado;
    tx.create(ref, fila);
    return fila;
  });
  if (guardado === fila) await auditar(ref.id, "registrar", actor);
  return publico(ref.id, guardado);
}

export async function modificarAccidente(id: string, cuerpo: unknown, actor: ActorPrevencion): Promise<AccidenteObra> {
  if (!id || id.includes("/")) throw new ErrorFirma("No encontramos ese accidente.", 404);
  const ref = coleccion().doc(id);
  const ahora = new Date();
  const nuevo = await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const g = snap.exists ? (snap.data() as Guardado) : null;
    if (!g || g.organizationId !== actor.organizationId) throw new ErrorFirma("No encontramos ese accidente.", 404);
    const cambios = cambiarAccidente(g, cuerpo, fechaISOChile(ahora), ahora, actor.nombre);
    tx.update(ref, { ...cambios });
    return { ...g, ...cambios };
  });
  await auditar(id, nuevo.historial[nuevo.historial.length - 1].accion, actor);
  return publico(id, nuevo);
}

const auditar = (id: string, accion: string, actor: ActorPrevencion) =>
  registrarAuditoria({
    organizationId: actor.organizationId, entidad: "accidente_obra", entidadId: id, accion,
    realizadoPor: actor.uid, rolUsuario: actor.rolAplicacion,
  });
