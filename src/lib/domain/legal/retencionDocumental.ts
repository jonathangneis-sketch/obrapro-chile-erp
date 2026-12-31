/**
 * OBRAPRO CHILE — Qué se puede borrar y qué la ley obliga a conservar.
 *
 * ── El conflicto que resuelve ───────────────────────────────────────────
 * `POST /api/auth/delete-account` implementa el derecho al olvido: si el
 * usuario es el único miembro de su organización, purga sus colecciones. Ese
 * borrado incluía liquidaciones de sueldo, contratos, finiquitos, registro de
 * asistencia, facturación y la propia bitácora de auditoría.
 *
 * Ninguna de esas se puede borrar a petición del titular, y no es una
 * interpretación fina: el derecho de supresión NO alcanza a los datos cuyo
 * tratamiento es necesario para cumplir una obligación legal del responsable
 * —criterio de la Ley 19.628 y explícito en la Ley 21.719 de protección de
 * datos—. Un ex trabajador puede reclamar su finiquito años después; el SII
 * puede fiscalizar hacia atrás; la Dirección del Trabajo exige el registro de
 * asistencia.
 *
 * Borrar igual no es "cumplir mejor con la privacidad": deja a la empresa sin
 * cómo acreditar que pagó sueldos y cotizaciones, y destruye la prueba que
 * protege al propio trabajador.
 *
 * ── Qué hace este módulo ────────────────────────────────────────────────
 * Separa las colecciones en purgables y retenidas, y para cada retenida
 * nombra la norma. No decide plazos ni fechas: hoy el sistema no guarda la
 * fecha de término de la relación laboral ni el período tributario en todas
 * las entidades, así que un corte por antigüedad sería adivinado. Mientras
 * eso no exista, se conserva — errar hacia conservar es reversible; borrar,
 * no.
 */

/** Colecciones que NO se purgan, con la norma que obliga a conservarlas. */
export const RETENCION_LEGAL: Readonly<Record<string, string>> = Object.freeze({
  liquidaciones_sueldo:
    "Comprobante de pago de remuneraciones (Art. 54 Código del Trabajo) y respaldo de cotizaciones previsionales; fiscalizable por la Dirección del Trabajo.",
  contratos_trabajo:
    "El empleador debe mantener el contrato de trabajo a disposición de la fiscalización (Art. 9 Código del Trabajo).",
  finiquitos:
    "Instrumento de término de la relación laboral, ratificado ante ministro de fe (Art. 177 Código del Trabajo). El ex trabajador puede requerir copia.",
  sesiones_firma:
    "Registros de prevención firmados por los trabajadores: respaldo documental de la gestión de riesgos (Art. 72 DS N°44).",
  accidentes_obra:
    "Accidentes del trabajo, su denuncia y medidas: respaldo documental de la gestión de riesgos (Art. 72 DS N°44).",
  asistencia_diaria:
    "Registro de asistencia y determinación de horas de trabajo (Art. 33 Código del Trabajo; Res. Ex. N°38 de la Dirección del Trabajo).",
  finanzas_facturacion:
    "Documento tributario. Debe conservarse mientras esté pendiente el plazo de prescripción del Art. 200 del Código Tributario (hasta 6 años).",
  finanzas_notas_dte:
    "Notas de crédito y débito: documentos tributarios que modifican facturas; misma conservación que la factura que corrigen (Art. 17 y 200 Código Tributario).",
  cuentas_por_cobrar:
    "Respaldo de operaciones con efecto tributario, sujeto al mismo plazo de prescripción (Art. 17 y 200 Código Tributario).",
  finanzas_movimientos_bancarios:
    "Respaldo de la contabilidad y de la conciliación bancaria (Art. 17 Código Tributario).",
  audit_logs:
    "Bitácora de auditoría: es la evidencia de quién hizo qué. Borrarla junto con los datos que registra elimina la prueba del propio borrado.",
});

export interface SeparacionRetencion {
  /** Colecciones que sí se pueden purgar a petición del titular. */
  purgables: string[];
  /** Colecciones conservadas, con su fundamento, para informarlo al usuario. */
  retenidas: { coleccion: string; fundamento: string }[];
}

/**
 * Separa un listado de colecciones entre las purgables y las que la ley
 * obliga a conservar.
 *
 * Preserva el orden recibido en ambas listas: el llamador purga en ese orden
 * y un diff del listado contra `firestore.rules` se lee mucho mejor si el
 * orden no cambia.
 */
export function separarPorRetencionLegal(colecciones: readonly string[]): SeparacionRetencion {
  const purgables: string[] = [];
  const retenidas: { coleccion: string; fundamento: string }[] = [];

  for (const coleccion of colecciones) {
    const fundamento = RETENCION_LEGAL[coleccion];
    if (fundamento) retenidas.push({ coleccion, fundamento });
    else purgables.push(coleccion);
  }

  return { purgables, retenidas };
}

/** ¿Esta colección está sujeta a retención legal? */
export function tieneRetencionLegal(coleccion: string): boolean {
  return Object.prototype.hasOwnProperty.call(RETENCION_LEGAL, coleccion);
}

/**
 * Mensaje para el usuario que pidió borrar su cuenta.
 *
 * Se le dice explícitamente qué se conservó y por qué. Callarlo sería repetir
 * el defecto original de este flujo —que aseguraba "Se ha ejercido el Derecho
 * al Olvido" sin borrar nada—, solo que al revés.
 */
export function explicarRetencion(retenidas: SeparacionRetencion["retenidas"]): string | null {
  if (retenidas.length === 0) return null;
  return (
    "Se eliminó tu cuenta y tus datos, salvo los documentos que la ley chilena obliga a " +
    "conservar aunque lo solicites: " +
    retenidas.map((r) => r.coleccion).join(", ") +
    ". El derecho de supresión no alcanza a los datos necesarios para cumplir una obligación " +
    "legal (Ley 21.719). Estos documentos quedan sin cuenta asociada y solo se conservan para " +
    "responder a una fiscalización o a un requerimiento del propio trabajador."
  );
}
