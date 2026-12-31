/**
 * Error de una consulta a la API con su código HTTP. Permite que la pantalla
 * decida por el código y nunca comparando el texto del mensaje.
 */
export class ErrorConsultaApi extends Error {
  constructor(
    mensaje: string,
    readonly status: number,
  ) {
    super(mensaje);
    this.name = "ErrorConsultaApi";
  }
}

/**
 * ¿La API respondió 402, o sea, el plan de la empresa no incluye el módulo?
 * No es una falla: la pantalla sigue sin ese dato y lo dice. Cualquier otro
 * error (red, 401, 403, 429, 500) devuelve false y se trata como falla.
 */
export function esErrorPorPlan(error: unknown): boolean {
  return error instanceof ErrorConsultaApi && error.status === 402;
}

/** ¿La API respondió 403, o sea, el rol de la persona no puede ver ese dato? Tampoco es una falla. */
export function esErrorPorRol(error: unknown): boolean {
  return error instanceof ErrorConsultaApi && error.status === 403;
}
