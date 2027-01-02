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

// ── Anulación (ene-2027, auditoría P0 n.º 4) ─────────────────────────────────
//
// Un EDP que cobra partidas y queda en Borrador o Enviado bloquea el siguiente
// (ver `motivoBloqueoPorEdpAnterior`). Antes no había cómo salir de eso: el
// aviso decía «elimínalo», pero un EDP nunca se borra. Ahora se ANULA: el
// documento queda, con quién, cuándo y por qué. Solo antes de la aprobación
// del mandante, porque recién ahí se sellan cantidades y nace la cuenta por
// cobrar; un EDP aprobado o facturado se corrige con nota de crédito.

export const ORIGENES_ANULABLES_EDP: readonly string[] = ["borrador", "enviado"];
export const LARGO_MINIMO_MOTIVO_ANULACION = 10;

/** `null` si el EDP se puede anular con ese motivo, o el motivo del rechazo. */
export function motivoAnulacionEdpInvalida(
  actual: string | undefined | null,
  motivo: unknown,
): string | null {
  const origen = actual || "borrador";
  if (!ORIGENES_ANULABLES_EDP.includes(origen)) {
    return "Solo se puede anular un estado de pago en Borrador o Enviado. Uno aprobado o facturado se corrige con una nota de crédito.";
  }
  const texto = typeof motivo === "string" ? motivo.trim() : "";
  if (texto.length < LARGO_MINIMO_MOTIVO_ANULACION) {
    return `Escribe el motivo de la anulación (al menos ${LARGO_MINIMO_MOTIVO_ANULACION} caracteres).`;
  }
  if (texto.length > 500) return "El motivo no puede superar los 500 caracteres.";
  return null;
}
