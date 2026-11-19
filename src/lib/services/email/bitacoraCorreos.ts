/**
 * ObraPro Chile — Bitácora de correos salientes (`correos_salientes`).
 *
 * ── Por qué existe (18-nov-2026) ────────────────────────────────────────────
 * Hasta hoy, un correo que no salía dejaba un `console.warn` y nada más. En el
 * plan actual de Vercel los registros de ejecución se guardan 1 hora, así que
 * al día siguiente era imposible saber si la liquidación de un trabajador se
 * envió, si Resend la rechazó o si nunca se intentó. Esta colección es ese
 * registro: una fila por intento de correo, escrita con el Admin SDK.
 *
 * Lo que esta bitácora NO sabe (decirlo siempre): si el correo llegó a la
 * bandeja, si rebotó o si lo marcaron como spam. Eso lo informa el webhook de
 * Resend, que todavía no existe. `enviado` significa «Resend lo aceptó y
 * devolvió un identificador», nada más.
 *
 * ── Qué no se guarda ────────────────────────────────────────────────────────
 * El cuerpo del correo no se guarda. Un HTML de liquidación trae sueldo, RUT y
 * domicilio; copiarlo a otra colección multiplica el dato personal sin ninguna
 * necesidad (Ley 21.719, minimización). Quedan el asunto, el destinatario, el
 * evento y la referencia a la entidad: suficiente para reenviar o auditar.
 *
 * ── Sin credenciales no hay bitácora ────────────────────────────────────────
 * En local y en las pruebas no hay credenciales de Admin SDK: en ese caso se
 * omite el registro y se avisa UNA vez por proceso. Nunca se lanza una
 * excepción: una bitácora caída no puede impedir que salga un correo.
 */
import { hayCredencialesAdmin } from "@/lib/infrastructure/credencialesAdmin";
import type { EstadoRegistroCorreo, MotivoFalloCorreo } from "./tiposCorreo";

export const COL_CORREOS_SALIENTES = "correos_salientes";

export interface DatosRegistroCorreo {
  /** Evento del inventario de notificaciones, p. ej. "liquidacion_emitida". */
  evento: string;
  /** Etiqueta técnica que ya usaban los logs, p. ej. "email:liquidacion". */
  etiqueta: string;
  destinatario: string;
  destinatarioTipo: "trabajador" | "usuario" | "externo" | "sistema";
  asunto: string;
  remitente: string;
  organizationId?: string | null;
  /** Documento que originó el correo, p. ej. "liquidaciones_sueldo/abc". */
  entidadRef?: string | null;
  claveIdempotencia?: string | null;
  conAdjunto?: boolean;
}

export interface CierreRegistroCorreo {
  estado: EstadoRegistroCorreo;
  intentos: number;
  proveedorId?: string | null;
  motivo?: MotivoFalloCorreo | null;
  ultimoError?: string | null;
}

export interface RegistroCorreo extends DatosRegistroCorreo {
  estado: EstadoRegistroCorreo;
  intentos: number;
  proveedorId: string | null;
  motivo: MotivoFalloCorreo | null;
  ultimoError: string | null;
  creadoEn: string;
  actualizadoEn: string;
  enviadoEn: string | null;
}

export interface ResumenCorreos {
  desde: string;
  /** Correos de la organización consultada. */
  total: number;
  /**
   * Correos del sistema sin organización (avisos, restablecer contraseña,
   * invitaciones). Solo el número: su asunto y destinatario son de otros.
   */
  sinOrganizacion: number;
  /** Fallidos entre los correos sin organización. */
  sinOrganizacionFallidos: number;
  porEstado: Record<EstadoRegistroCorreo, number>;
  /** El fallo más reciente de la ventana, para explicar qué está pasando. */
  ultimoFallo:
    | { evento: string; asunto: string; motivo: string | null; error: string | null; cuando: string }
    | null;
  /** `false` cuando no hay credenciales de Admin SDK o la consulta falló. */
  disponible: boolean;
}

/** El texto de error completo puede traer el HTML del proveedor: se recorta. */
const LARGO_MAXIMO_ERROR = 500;

let avisoSinCredenciales = false;

function sinCredenciales(): boolean {
  if (hayCredencialesAdmin()) return false;
  if (!avisoSinCredenciales) {
    avisoSinCredenciales = true;
    // `info`, no `warn`: solo ocurre donde no hay Admin SDK (local y pruebas),
    // nunca en producción, y ahí un aviso sería ruido.
    console.info(
      "[bitacora-correos] sin credenciales de Admin SDK: los correos se envían, pero no quedan registrados.",
    );
  }
  return true;
}

function recortar(texto: string): string {
  return texto.length > LARGO_MAXIMO_ERROR
    ? `${texto.slice(0, LARGO_MAXIMO_ERROR)}…`
    : texto;
}

/**
 * Abre el registro en estado `pendiente` ANTES de llamar al proveedor: si la
 * función muere en medio del envío (timeout de Vercel), queda la evidencia de
 * que se intentó. Devuelve el id del documento, o `null` si no se pudo
 * registrar (y entonces el envío sigue igual, sin bitácora).
 */
export async function abrirRegistroCorreo(
  datos: DatosRegistroCorreo,
  ahoraISO = new Date().toISOString(),
): Promise<string | null> {
  if (sinCredenciales()) return null;
  try {
    const { adminDb } = await import("@/lib/firebaseAdmin");
    const ref = adminDb().collection(COL_CORREOS_SALIENTES).doc();
    const registro: RegistroCorreo = {
      ...datos,
      organizationId: datos.organizationId ?? null,
      entidadRef: datos.entidadRef ?? null,
      claveIdempotencia: datos.claveIdempotencia ?? null,
      conAdjunto: datos.conAdjunto ?? false,
      estado: "pendiente",
      intentos: 0,
      proveedorId: null,
      motivo: null,
      ultimoError: null,
      creadoEn: ahoraISO,
      actualizadoEn: ahoraISO,
      enviadoEn: null,
    };
    await ref.set(registro);
    return ref.id;
  } catch (e) {
    console.error("[bitacora-correos] no se pudo abrir el registro:", e);
    return null;
  }
}

/** Cierra el registro con el resultado real del envío. Nunca lanza. */
export async function cerrarRegistroCorreo(
  id: string | null,
  cierre: CierreRegistroCorreo,
  ahoraISO = new Date().toISOString(),
): Promise<void> {
  if (!id || sinCredenciales()) return;
  try {
    const { adminDb } = await import("@/lib/firebaseAdmin");
    await adminDb()
      .collection(COL_CORREOS_SALIENTES)
      .doc(id)
      .set(
        {
          estado: cierre.estado,
          intentos: cierre.intentos,
          proveedorId: cierre.proveedorId ?? null,
          motivo: cierre.motivo ?? null,
          ultimoError: cierre.ultimoError ? recortar(cierre.ultimoError) : null,
          actualizadoEn: ahoraISO,
          enviadoEn: cierre.estado === "enviado" ? ahoraISO : null,
        },
        { merge: true },
      );
  } catch (e) {
    console.error("[bitacora-correos] no se pudo cerrar el registro:", e);
  }
}

/**
 * Resumen de la ventana pedida para la ruta de salud del correo, acotado a
 * UNA organización.
 *
 * Solo `orderBy` + `startAt` sobre `creadoEn` (índice de campo único, el que
 * Firestore crea solo). Un `where` por organización además del orden exigiría
 * un índice compuesto que nadie despliega — el mismo tropiezo que dejó al cron
 * de parámetros legales sin escribir el 7-nov-2026.
 */
export async function resumenCorreos(
  desdeISO: string,
  organizationId: string,
  limite = 500,
): Promise<ResumenCorreos> {
  const vacio: ResumenCorreos = {
    desde: desdeISO,
    total: 0,
    sinOrganizacion: 0,
    sinOrganizacionFallidos: 0,
    porEstado: { pendiente: 0, enviado: 0, fallido: 0 },
    ultimoFallo: null,
    disponible: false,
  };
  if (sinCredenciales()) return vacio;
  try {
    const { adminDb } = await import("@/lib/firebaseAdmin");
    const snap = await adminDb()
      .collection(COL_CORREOS_SALIENTES)
      .orderBy("creadoEn", "desc")
      .limit(limite)
      .get();
    const enVentana = snap.docs
      .map((d) => d.data() as RegistroCorreo)
      .filter((r) => typeof r.creadoEn === "string" && r.creadoEn >= desdeISO);
    // El filtro por organización va en memoria (ver arriba: sin índice
    // compuesto). Nunca se devuelve el asunto ni el destinatario de otra
    // organización: la bitácora es una sola colección para todas.
    const registros = enVentana.filter((r) => r.organizationId === organizationId);
    const delSistema = enVentana.filter((r) => !r.organizationId);
    const porEstado: Record<EstadoRegistroCorreo, number> = {
      pendiente: 0,
      enviado: 0,
      fallido: 0,
    };
    for (const r of registros) {
      if (r.estado in porEstado) porEstado[r.estado] += 1;
    }
    const fallo = registros.find((r) => r.estado === "fallido");
    return {
      desde: desdeISO,
      total: registros.length,
      sinOrganizacion: delSistema.length,
      sinOrganizacionFallidos: delSistema.filter((r) => r.estado === "fallido").length,
      porEstado,
      ultimoFallo: fallo
        ? {
            evento: fallo.evento,
            asunto: fallo.asunto,
            motivo: fallo.motivo ?? null,
            error: fallo.ultimoError ?? null,
            cuando: fallo.actualizadoEn ?? fallo.creadoEn,
          }
        : null,
      disponible: true,
    };
  } catch (e) {
    console.error("[bitacora-correos] no se pudo leer el resumen:", e);
    return vacio;
  }
}
