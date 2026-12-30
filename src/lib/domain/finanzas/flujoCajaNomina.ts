/**
 * Nómina en el flujo de caja: qué períodos ya tienen su obligación REAL de
 * remuneraciones (CxP `origen: "nomina"`, generada al liquidar o al generar
 * Previred) y por lo tanto no deben proyectarse otra vez como nómina virtual.
 *
 * Función pura: se prueba con datos falsos, sin Firebase.
 */

export interface DocumentoNominaFlujo {
  origen?: string;
  estado?: string;
  periodo?: string;
}

/**
 * Períodos `YYYY-MM` con nómina real registrada, esté pendiente o ya pagada.
 * Antes solo contaban las «Pendiente»: un mes cuya nómina ya se pagó volvía a
 * recibir la proyección virtual y el egreso se sumaba dos veces. Una
 * obligación anulada no cuenta (ese período sigue sin nómina real).
 */
export function periodosConNominaReal(docs: readonly DocumentoNominaFlujo[]): Set<string> {
  return new Set(
    docs
      .filter(
        (f) =>
          f.origen === "nomina" &&
          f.estado !== "Anulada" &&
          typeof f.periodo === "string" &&
          f.periodo !== "",
      )
      .map((f) => f.periodo as string),
  );
}
