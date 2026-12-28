/**
 * OBRAPRO CHILE — Vínculo sesión ↔ trabajador para el marcaje por QR.
 *
 * ── Por qué existe (fix de seguridad crítico, oct-2026) ────────────────────────
 *
 * `POST /api/asistencia/marcar` con `metodo: "qr_scan"` usa autenticación
 * ANÓNIMA (`signInAnonymously` en `app/marca-asistencia/[token]/page.tsx`).
 * El endpoint tomaba `organizationId` y `proyectoId` del token QR —correcto—,
 * pero el `trabajadorId` venía del body del cliente y **nunca se comparaba con
 * la identidad autenticada**. Resultado: cualquiera con el token anónimo público
 * y un QR de obra podía registrar marcajes de cualquier trabajador de la nómina.
 *
 * El único control antifraude existente comparaba `deviceId`, un valor que el
 * cliente elige y que se borra limpiando el `localStorage`. La geocerca se
 * calculaba pero nunca bloqueaba.
 *
 * Consecuencia: la cadena de hashes SHA-256 era criptográficamente correcta
 * pero **su emisor no estaba autenticado**. Eso anula la garantía de
 * inalterabilidad exigida por la Resolución Exenta N°38 de la Dirección del
 * Trabajo, que es justo el activo que se declara ante la DT.
 *
 * ── La solución ───────────────────────────────────────────────────────────────
 *
 * Un token anónimo no prueba quién eres. Por eso el servidor exige una prueba
 * real antes de dejar escribir en la cadena: **el PIN de firma del trabajador**
 * (scrypt + salt por trabajador, `timingSafeEqual`, ya implementado y testeado
 * en `lib/auth/pinFirma.ts`).
 *
 *  - El PIN es lo que el trabajador ya conoce y usa para firmar liquidaciones.
 *    Reutilizarlo evita inventar un segundo factor.
 *  - La **sesión autenticada (uid)** queda *vinculada* a un trabajador. Desde ese
 *    momento, ese `uid` solo puede generar marcajes **de ese trabajador**. Un
 *    teléfono compartido no es un problema: el siguiente simplemente libera la
 *    sesión ingresando su propio PIN.
 *  - Sin PIN no hay marcaje anónimo. El camino oficial es el método `capataz`
 *    (sesión real con organización + RBAC), que sigue igual que antes.
 *
 * El vínculo es un documento más de Firestore, así que la asociación es
 * auditable y reversible sin tocar la cadena de hashes ya escrita.
 */

import { FieldValue } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";

/** Método por el que se probó la identidad al crear el vínculo. */
export type MetodoVinculo = "pin";

export interface VinculoQr {
  /** Trabajador al que esta sesión quedó comprometida. */
  trabajadorId: string;
  organizationId: string;
  proyectoId: string;
  metodo: MetodoVinculo;
  vinculadoEn: number;
  /** Último marcaje emitido con este vínculo — para diagnóstico. */
  ultimoMarcajeEn: number | null;
}

/**
 * Cuánto dura el vínculo sesión ↔ trabajador. Pasado este plazo la sesión
 * vuelve a estar libre y el trabajador debe escribir su PIN otra vez.
 *
 * Por qué vence (nov-2026, modelo de amenazas): sin plazo, un teléfono prestado
 * o perdido seguía marcando asistencia a nombre de ese trabajador por tiempo
 * indefinido y un teléfono compartido quedaba atado al primero que lo usó.
 * 16 horas cubren una jornada larga con colación, de modo que durante el día
 * nadie tiene que reescribir el PIN, pero al día siguiente sí. Es un criterio
 * de producto, no un plazo legal.
 */
export const VIGENCIA_VINCULO_MS = 16 * 60 * 60 * 1000;

function coleccionVinculos(db: Firestore, organizationId: string) {
  return db.collection(`organizaciones/${organizationId}/qr_vinculos`);
}

export function vinculoRef(db: Firestore, organizationId: string, uid: string) {
  return coleccionVinculos(db, organizationId).doc(uid);
}

/**
 * Lee el vínculo de la sesión. Devuelve `null` si la sesión está libre o si el
 * vínculo ya venció (también el de documentos antiguos sin fecha de creación:
 * se piden el PIN una vez más y el nuevo vínculo ya queda con fecha).
 * `ahora` se recibe para que el cálculo sea determinista en pruebas.
 */
export async function leerVinculo(
  db: Firestore,
  organizationId: string,
  uid: string,
  ahora: number = Date.now(),
): Promise<VinculoQr | null> {
  const snap = await vinculoRef(db, organizationId, uid).get();
  if (!snap.exists) return null;
  const data = snap.data() as Partial<VinculoQr>;
  if (typeof data.trabajadorId !== "string" || data.trabajadorId.length === 0) {
    return null;
  }
  const vinculadoEn = typeof data.vinculadoEn === "number" ? data.vinculadoEn : 0;
  if (vinculadoEn <= 0 || ahora - vinculadoEn > VIGENCIA_VINCULO_MS) {
    return null;
  }
  return {
    trabajadorId: data.trabajadorId,
    organizationId: data.organizationId ?? organizationId,
    proyectoId: data.proyectoId ?? "",
    metodo: data.metodo ?? "pin",
    vinculadoEn,
    ultimoMarcajeEn: data.ultimoMarcajeEn ?? null,
  };
}

/**
 * Crea o reemplaza el vínculo de la sesión.
 *
 * Reemplazar es deliberado: en un teléfono compartido el trabajador siguiente
 * libera la sesión anterior y vincula la suya. Solo se llega aquí tras verificar el
 * PIN del trabajador destino, así que el reemplazo está siempre justificado por
 * una prueba de identidad válida.
 */
export async function vincularSesion(
  db: Firestore,
  args: {
    organizationId: string;
    uid: string;
    trabajadorId: string;
    proyectoId: string;
    metodo: MetodoVinculo;
  },
): Promise<VinculoQr> {
  const vinculadoEn = Date.now();
  const vinculo: VinculoQr = {
    trabajadorId: args.trabajadorId,
    organizationId: args.organizationId,
    proyectoId: args.proyectoId,
    metodo: args.metodo,
    vinculadoEn,
    ultimoMarcajeEn: null,
  };
  await vinculoRef(db, args.organizationId, args.uid).set(vinculo, {
    merge: true,
  });
  return vinculo;
}

/** Marca de actividad, sin tocar los campos de identidad del vínculo. */
export async function tocarVinculo(
  db: Firestore,
  organizationId: string,
  uid: string,
): Promise<void> {
  await vinculoRef(db, organizationId, uid).update({
    ultimoMarcajeEn: FieldValue.serverTimestamp(),
  } satisfies Record<string, unknown>);
}

/** Libera la sesión para que otro trabajador pueda vincularla. */
export async function liberarVinculo(
  db: Firestore,
  organizationId: string,
  uid: string,
): Promise<void> {
  await vinculoRef(db, organizationId, uid).delete();
}
