/**
 * Flujo de aprobación de un estado de pago (EDP), lado dominio puro.
 *
 * Los dos pasos que hoy hace la persona desde la pantalla de EDP son:
 *   borrador -> enviado              (se envía al mandante)
 *   borrador | enviado -> aprobado_mandante   (el mandante aprueba)
 * El paso a `facturado` lo hace `generarFacturaDesdeEdpAction` y el cobro lo
 * hace `registrarCobroEdpAction`: ninguno pasa por acá.
 *
 * Es la misma matriz que ya permitían `aprobarEDP` (borrador o enviado) y la
 * regla de Firestore (`flujoEstado in ['borrador','enviado']` hacia `enviado`
 * o `aprobado_mandante`), ahora comprobada en el servidor.
 */

/**
 * Quién puede enviar o aprobar un estado de pago: los mismos roles que ya
 * dejaba escribir la regla de Firestore sobre `estados_de_pago` (la pantalla
 * mostraba el botón a todos y la regla era la única barrera). Quedan fuera
 * ITO, Cliente, Subcontratista, RRHH y Bodega. Además se rechaza el rol de
 * tenancy `lector`.
 */
export const ROLES_AVANZAR_FLUJO_EDP = [
  "SUPER_ADMIN",
  "ADMIN",
  "CONTADOR",
  "GERENTE_PROYECTO",
  "JEFE_TERRENO",
  "PRESUPUESTADOR",
] as const;

export type DestinoFlujoEdp = "enviado" | "aprobado_mandante";

export const DESTINOS_FLUJO_EDP: readonly DestinoFlujoEdp[] = ["enviado", "aprobado_mandante"];

/** Estado de origen que admite cada destino. */
const ORIGENES_PERMITIDOS: Record<DestinoFlujoEdp, readonly string[]> = {
  enviado: ["borrador"],
  aprobado_mandante: ["borrador", "enviado"],
};

export function esDestinoFlujoEdp(v: unknown): v is DestinoFlujoEdp {
  return typeof v === "string" && (DESTINOS_FLUJO_EDP as readonly string[]).includes(v);
}

/**
 * Devuelve `null` si el EDP puede pasar de `actual` a `destino`, o el motivo
 * (apto para pantalla) si no. Un EDP sin `flujoEstado` cuenta como borrador.
 */
export function motivoTransicionEdpInvalida(
  actual: string | undefined | null,
  destino: DestinoFlujoEdp,
): string | null {
  const origen = actual || "borrador";
  if (ORIGENES_PERMITIDOS[destino].includes(origen)) return null;
  return destino === "enviado"
    ? "Solo se puede enviar al mandante un estado de pago en Borrador."
    : "Solo se pueden aprobar EDPs en Borrador o Enviado";
}

// ── Anulación ────────────────────────────────────────────────────────────────
//
// Un EDP creado por error (montos o corte equivocados) no se borra: queda como
// rastro con `flujoEstado: "anulado"`, quién lo anuló, cuándo y por qué. Solo se
// anula mientras está en Borrador o Enviado: hasta ahí no selló cantidades
// facturadas ni creó la cuenta por cobrar (eso ocurre al aprobar). Un EDP
// aprobado o facturado se corrige con una nota de crédito, no se anula.

/**
 * Quién puede anular: los mismos roles que crean, envían y aprueban un EDP
 * (`ROLES_CREAR_EDP` en `edpActions.ts` es la misma lista). Además se rechaza
 * el rol de tenancy `lector`.
 */
export const ROLES_ANULAR_EDP = ROLES_AVANZAR_FLUJO_EDP;

/** Estados desde los que se puede anular un EDP. */
export const ESTADOS_ANULABLES_EDP: readonly string[] = ["borrador", "enviado"];

export const MOTIVO_ANULACION_MIN = 5;
export const MOTIVO_ANULACION_MAX = 500;

/**
 * ¿El EDP está anulado? Un EDP anulado no cuenta en totales, acumulados,
 * retenciones ni libros, y no bloquea la creación del siguiente.
 */
export function esEdpAnulado(edp: { flujoEstado?: unknown } | null | undefined): boolean {
  return edp?.flujoEstado === "anulado";
}

/** Deja fuera los EDP anulados (para sumar totales y contar aprobados). */
export function edpsVigentes<T extends { flujoEstado?: unknown }>(edps: readonly T[]): T[] {
  return edps.filter((e) => !esEdpAnulado(e));
}

/**
 * Devuelve `null` si un EDP en `actual` se puede anular, o el motivo (apto
 * para pantalla) si no. Un EDP sin `flujoEstado` cuenta como borrador.
 */
export function motivoAnulacionEdpInvalida(actual: string | undefined | null): string | null {
  const origen = actual || "borrador";
  if (ESTADOS_ANULABLES_EDP.includes(origen)) return null;
  if (origen === "anulado") return "Este estado de pago ya está anulado.";
  return (
    "Solo se puede anular un estado de pago en Borrador o Enviado. " +
    "Uno aprobado por el mandante o facturado se corrige con una nota de crédito."
  );
}

/**
 * Valida y normaliza el motivo de la anulación (obligatorio, 5 a 500
 * caracteres sin contar espacios al inicio y al final). Lanza con un mensaje
 * apto para pantalla.
 */
export function validarMotivoAnulacion(motivo: unknown): string {
  const texto = typeof motivo === "string" ? motivo.trim() : "";
  if (texto.length < MOTIVO_ANULACION_MIN) {
    throw new Error(`Indica el motivo de la anulación (al menos ${MOTIVO_ANULACION_MIN} caracteres).`);
  }
  if (texto.length > MOTIVO_ANULACION_MAX) {
    throw new Error(`El motivo de la anulación no puede pasar de ${MOTIVO_ANULACION_MAX} caracteres.`);
  }
  return texto;
}
