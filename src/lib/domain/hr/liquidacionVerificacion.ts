/**
 * OBRAPRO CHILE — Verificación de integridad de la Liquidación de Sueldo.
 *
 * Función PURA (sin Firestore, sin crypto, sin I/O) — sigue el criterio del
 * resto de `src/lib/engines` y `src/lib/domain`: la lógica que decide QUÉ se
 * firma vive en el dominio y es testeable con unit tests; el CÓMO se firma
 * (SHA-256) queda en la capa de servicio.
 *
 * ── Por qué existen DOS hashes distintos ────────────────────────────────────
 * Es una distinción deliberada, no redundancia:
 *
 *   1. `contenidoHash` — SHA-256 del payload canónico que devuelve
 *      `construirPayloadCanonico()`: los montos y datos legales de la
 *      liquidación. Se IMPRIME dentro del PDF y se guarda en Firestore. Puede
 *      recalcularse en cualquier momento desde los datos y comparar: si un
 *      monto fue alterado después de emitir, el hash deja de calzar.
 *
 *   2. `pdfHash` — SHA-256 de los bytes del archivo PDF. Se guarda en
 *      Firestore y en la metadata de Storage, pero NUNCA se imprime dentro del
 *      propio PDF: es matemáticamente imposible que un archivo contenga su
 *      propio hash (escribirlo cambia los bytes y por tanto el hash). Intentarlo
 *      produciría un sello que no calza con el archivo — exactamente el tipo de
 *      "sello fabricado" que este proyecto ya corrigió en `pdfService.ts`
 *      ("Nunca imprimir un hash inventado").
 *
 * El payload canónico incluye SOLO los campos con efecto legal/económico. Se
 * excluyen a propósito los campos mutables de workflow (`estado`, `firmadaEn`,
 * `notificadaEn`, `pdfUrl`): que el trabajador firme su liquidación no debe
 * invalidar el hash del contenido que se le entregó.
 */
import type { LiquidacionSueldo } from "./remuneracionesTypes";

/**
 * Serializa los campos legalmente relevantes de una liquidación en una cadena
 * determinística. El orden es fijo y explícito (no `Object.keys`, que depende
 * del orden de inserción) para que dos ejecuciones sobre los mismos datos
 * produzcan siempre exactamente el mismo string — condición necesaria para que
 * el hash sea verificable a futuro.
 *
 * Los montos se normalizan con `Math.round`: la liquidación se paga en pesos
 * enteros y un `0.0000001` de coma flotante no debe cambiar el hash.
 */
export function construirPayloadCanonico(liq: LiquidacionSueldo): string {
  const n = (v: number | undefined) => String(Math.round(v ?? 0));

  const campos: Array<[string, string]> = [
    ["v", "1"], // versión del formato canónico — permite migrar sin romper hashes viejos
    ["id", liq.id],
    ["organizationId", liq.organizationId],
    ["trabajadorId", liq.trabajadorId],
    ["trabajadorRut", liq.trabajadorRut],
    ["trabajadorNombre", liq.trabajadorNombre],
    ["periodo", liq.periodo],
    ["tipoContrato", String(liq.tipoContrato)],
    ["sueldoBase", n(liq.sueldoBase)],
    ["horasExtrasMonto", n(liq.horasExtrasMonto)],
    ["gratificacionLegal", n(liq.gratificacionLegal)],
    ["totalImponible", n(liq.totalImponible)],
    ["asignacionMovilizacion", n(liq.asignacionMovilizacion)],
    ["asignacionColacion", n(liq.asignacionColacion)],
    ["viaticos", n(liq.viaticos)],
    ["totalNoImponible", n(liq.totalNoImponible)],
    ["totalHaberes", n(liq.totalHaberes)],
    ["afpInstitucion", liq.descuentoAFP.institucion ?? ""],
    ["afpPorcentaje", liq.descuentoAFP.porcentaje.toFixed(4)],
    ["afpMonto", n(liq.descuentoAFP.monto)],
    ["saludInstitucion", liq.descuentoSalud.institucion ?? ""],
    ["saludPorcentaje", liq.descuentoSalud.porcentaje.toFixed(4)],
    ["saludMonto", n(liq.descuentoSalud.monto)],
    ["seguroCesantia", n(liq.descuentoSeguroCesantia)],
    ["impuestoUnico", n(liq.impuestoUnico)],
    ["otrosDescuentos", n(liq.otrosDescuentos)],
    ["totalDescuentos", n(liq.totalDescuentos)],
    ["alcanceLiquido", n(liq.alcanceLiquido)],
    ["generadaEn", liq.generadaEn],
  ];

  return campos.map(([k, v]) => `${k}=${v}`).join("|");
}

/**
 * Formato legible del código de verificación que se imprime en el PDF y se
 * muestra en el portal: 4 grupos de 4 caracteres, en mayúsculas.
 * Ej: "A1B2-C3D4-E5F6-0789".
 *
 * Se usan los primeros 16 hex del hash (64 bits). Es un código de VERIFICACIÓN
 * legible para que una persona pueda compararlo a ojo entre el papel y la
 * pantalla — no es un secreto ni una firma criptográfica: la comparación real
 * se hace contra el hash completo almacenado.
 */
export function formatearCodigoVerificacion(hashHex: string): string {
  const corto = hashHex.slice(0, 16).toUpperCase();
  return (corto.match(/.{1,4}/g) ?? [corto]).join("-");
}

/**
 * Compara dos hashes en tiempo constante respecto de su contenido.
 *
 * No es defensa contra un atacante remoto con cronómetro (aquí no hay secreto
 * que extraer: el hash es público y se imprime en el documento), pero evita el
 * `===` con cortocircuito por si esta función se reutiliza a futuro para
 * comparar un token. El costo es nulo y el hábito es el correcto.
 */
export function hashesCoinciden(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
