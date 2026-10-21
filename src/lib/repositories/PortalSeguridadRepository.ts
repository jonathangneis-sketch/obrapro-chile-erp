/**
 * Persistencia de la seguridad del Portal del Trabajador (SERVER-ONLY).
 *
 *  - `portal_bloqueos/{rutCanonico}`: estado del bloqueo progresivo por RUT.
 *  - `portal_accesos/{auto}`: registro de accesos (con `organizationId`, patrón
 *    de colección plana raíz). Ambas son solo Admin SDK (reglas `if false`).
 *
 * `portal_accesos` se consulta por `trabajadorId` (índice de campo único) y se
 * ordena en memoria: evita un índice compuesto y el historial de UNA persona es
 * pequeño.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import {
  ESTADO_LIMPIO,
  registrarFallo,
  type EstadoBloqueo,
} from "@/lib/portal/bloqueoLogin";
import type { AccesoPortal } from "@/lib/portal/accesoPortal";

const BLOQUEOS = "portal_bloqueos";
const ACCESOS = "portal_accesos";

/** Id de documento seguro: el RUT canónico ya es `12345678-5`. */
const idBloqueo = (rut: string) => rut.replace(/[^0-9K-]/gi, "").toUpperCase();

export const portalSeguridadRepository = {
  async leerBloqueo(rutCanonico: string): Promise<EstadoBloqueo> {
    const snap = await adminDb().collection(BLOQUEOS).doc(idBloqueo(rutCanonico)).get();
    if (!snap.exists) return ESTADO_LIMPIO;
    const d = snap.data() ?? {};
    return {
      fallos: Array.isArray(d.fallos)
        ? d.fallos.filter((x: unknown): x is number => typeof x === "number")
        : [],
      bloqueadoHasta:
        typeof d.bloqueadoHasta === "number" ? d.bloqueadoHasta : undefined,
    };
  },

  /** Anota un fallo dentro de una transacción para que dos intentos simultáneos no se pisen. */
  async anotarFallo(
    rutCanonico: string,
    ahora: number,
  ): Promise<{ estado: EstadoBloqueo; recienBloqueado: boolean }> {
    const db = adminDb();
    const ref = db.collection(BLOQUEOS).doc(idBloqueo(rutCanonico));
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const d = snap.exists ? (snap.data() ?? {}) : {};
      const actual: EstadoBloqueo = {
        fallos: Array.isArray(d.fallos)
          ? d.fallos.filter((x: unknown): x is number => typeof x === "number")
          : [],
        bloqueadoHasta:
          typeof d.bloqueadoHasta === "number" ? d.bloqueadoHasta : undefined,
      };
      const r = registrarFallo(actual, ahora);
      const payload: Record<string, unknown> = { fallos: r.estado.fallos };
      if (r.estado.bloqueadoHasta) payload.bloqueadoHasta = r.estado.bloqueadoHasta;
      tx.set(ref, payload);
      return r;
    });
  },

  async limpiarBloqueo(rutCanonico: string): Promise<void> {
    await adminDb().collection(BLOQUEOS).doc(idBloqueo(rutCanonico)).delete();
  },

  async registrarAcceso(acceso: AccesoPortal): Promise<void> {
    const limpio: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(acceso)) if (v !== undefined) limpio[k] = v;
    await adminDb().collection(ACCESOS).add(limpio);
  },

  async listarAccesos(
    organizationId: string,
    trabajadorId: string,
    limite = 30,
  ): Promise<AccesoPortal[]> {
    const snap = await adminDb()
      .collection(ACCESOS)
      .where("trabajadorId", "==", trabajadorId)
      .limit(200)
      .get();
    return snap.docs
      .map((d) => d.data() as AccesoPortal)
      .filter((a) => a.organizationId === organizationId)
      .sort((a, b) => b.en.localeCompare(a.en))
      .slice(0, limite);
  },
};
