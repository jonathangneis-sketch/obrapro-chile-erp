/**
 * OBRAPRO CHILE — Jornada y horas extra desde el servidor (Admin SDK).
 *
 * SERVER-ONLY. Nunca importar desde un componente "use client": arrastra
 * `firebase-admin`, que no puede empaquetarse para el navegador.
 *
 * ── Por qué existe ──────────────────────────────────────────────────────
 * Aprobar horas extraordinarias estaba roto por los DOS caminos que
 * existían, cada uno por un motivo distinto:
 *
 *   1. `dashboard/rrhh/asistencia` llamaba a
 *      `AsistenciaRepository.actualizarEstadoHorasExtra` directo desde el
 *      navegador. Esa colección es `organizaciones/{orgId}/resumen_jornada`,
 *      que en `firestore.rules` tiene `allow write: if false` desde jul-2026
 *      —es la versión ACREDITABLE ante la DT, con timestamp de servidor y
 *      cadena de hashes, y por eso solo la escribe el Admin SDK—. Toda
 *      aprobación fallaba con permission-denied.
 *
 *   2. `dashboard/rrhh/conciliacion` llamaba a la ruta
 *      `POST /api/rrhh/conciliacion/[id]/aprobar`, que parecía correcta pero
 *      por dentro invocaba ESE MISMO repositorio de SDK cliente. En un route
 *      handler no hay `window`, así que `authInstance` queda `undefined` (ver
 *      `lib/firebase.ts`) y la escritura sale sin autenticar: Firestore la
 *      rechaza y el `catch` de la ruta lo disfraza de 500 genérico. Es el
 *      mismo bug que tenía la generación del archivo Previred antes de
 *      `NominaAdminRepository`.
 *
 * Resultado: las horas extra —que se pagan con recargo del 50% y son
 * fiscalizables por la DT— no se podían aprobar desde ninguna pantalla.
 *
 * ── Regla de multi-tenancy ──────────────────────────────────────────────
 * El Admin SDK SALTA las Firestore Rules. Acá el aislamiento lo da la RUTA
 * del documento (`organizaciones/{orgId}/...`), y `orgId` siempre viene del
 * token verificado por el route handler, nunca del body ni de la URL.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import type { ResumenJornada } from "@/types/asistencia";

const resumenCol = (orgId: string) => `organizaciones/${orgId}/resumen_jornada`;

/**
 * Tope de lectura. Coincide con el `limit(200)` que ya usaba la ruta GET de
 * conciliación: más que eso necesita paginación, no un tope mayor a ciegas.
 */
const TOPE_RESUMENES = 200;

export type EstadoHorasExtra = "aprobado" | "rechazado";

/** Tope de lectura del libro mensual (≈ 650 trabajadores × 31 días). Si se alcanza, el llamador debe avisar en vez de entregar un libro truncado. */
export const TOPE_LIBRO_ASISTENCIA = 20_000;

class AsistenciaAdminRepositoryImpl {
  /**
   * Todas las jornadas de un mes (`YYYY-MM`), ordenadas por fecha y trabajador.
   *
   * Rango sobre UN solo campo (`fecha`): usa el índice automático, sin índice
   * compuesto. El aislamiento por organización lo da la ruta del documento.
   */
  async listResumenesPorMes(organizationId: string, mes: string): Promise<ResumenJornada[]> {
    const snap = await adminDb()
      .collection(resumenCol(organizationId))
      .where("fecha", ">=", `${mes}-01`)
      .where("fecha", "<=", `${mes}-31`)
      .limit(TOPE_LIBRO_ASISTENCIA)
      .get();

    return snap.docs
      .map((d) => ({ ...(d.data() as ResumenJornada), id: d.id }))
      .sort(
        (a, b) =>
          (a.fecha ?? "").localeCompare(b.fecha ?? "") ||
          (a.trabajadorNombre ?? "").localeCompare(b.trabajadorNombre ?? "", "es"),
      );
  }

  /**
   * Jornadas con horas extra registradas, más recientes primero.
   *
   * El orden se hace en memoria a propósito: combinar `where("horasExtra",
   * ">", 0)` con `orderBy("fecha")` exige un índice compuesto en Firestore, y
   * con el tope de 200 documentos ordenar acá es equivalente y no agrega
   * infraestructura.
   */
  async listConHorasExtra(organizationId: string): Promise<ResumenJornada[]> {
    const snap = await adminDb()
      .collection(resumenCol(organizationId))
      .where("horasExtra", ">", 0)
      .limit(TOPE_RESUMENES)
      .get();

    return snap.docs
      .map((d) => ({ ...(d.data() as ResumenJornada), id: d.id }))
      .sort((a, b) => (b.fecha ?? "").localeCompare(a.fecha ?? ""));
  }

  /** Una jornada puntual, o `null` si no existe en esta organización. */
  async getResumen(
    organizationId: string,
    resumenId: string,
  ): Promise<ResumenJornada | null> {
    const snap = await adminDb()
      .collection(resumenCol(organizationId))
      .doc(resumenId)
      .get();
    if (!snap.exists) return null;
    return { ...(snap.data() as ResumenJornada), id: snap.id };
  }

  /**
   * Aprueba o rechaza las horas extra de una jornada.
   *
   * Devuelve el estado ANTERIOR (o `null` si la jornada no existe) para que
   * el llamador pueda registrar la auditoría con el "de qué a qué" — una
   * bitácora que solo dice el valor nuevo no permite reconstruir nada.
   *
   * Nunca aprueba más horas de las que el marcaje realmente registró: el
   * llamador puede pedir un número, pero el máximo lo pone `horasExtra` del
   * propio resumen, que salió de los marcajes QR con respaldo legal. Sin este
   * tope, la pantalla podría pagar horas que nadie trabajó.
   */
  async actualizarEstadoHorasExtra(
    organizationId: string,
    resumenId: string,
    estado: EstadoHorasExtra,
    horasAprobadas: number,
  ): Promise<{ anterior: ResumenJornada; horasAplicadas: number } | null> {
    const ref = adminDb().collection(resumenCol(organizationId)).doc(resumenId);
    const snap = await ref.get();
    if (!snap.exists) return null;

    const anterior = { ...(snap.data() as ResumenJornada), id: snap.id };

    const horasRegistradas = Number(anterior.horasExtra) || 0;
    const solicitadas = Number.isFinite(horasAprobadas) ? Math.max(0, horasAprobadas) : 0;
    const horasAplicadas =
      estado === "aprobado" ? Math.min(solicitadas, horasRegistradas) : 0;

    await ref.update({
      estadoHorasExtra: estado,
      horasExtraAprobadas: horasAplicadas,
      _syncedAt: FieldValue.serverTimestamp(),
    });

    return { anterior, horasAplicadas };
  }
}

export const asistenciaAdminRepository = new AsistenciaAdminRepositoryImpl();
