/**
 * Errores de la capa de proveedores DTE.
 *
 * Todos los mensajes están en español y son SEGUROS para mostrar al usuario:
 * jamás incluyen la API key, headers ni el cuerpo completo de la petición.
 */

export type CodigoErrorProveedor =
  | "AUTENTICACION" // 401 / 403: API key inválida, vencida o sin permiso
  | "VALIDACION" // 400 / 422: el proveedor rechazó el contenido del documento
  | "NO_ENCONTRADO" // 404
  | "LIMITE" // 429: límite de peticiones
  | "TIEMPO_AGOTADO" // el proveedor no respondió a tiempo
  | "RED" // no se pudo contactar al proveedor
  | "PROVEEDOR" // 5xx u otro fallo del lado del proveedor
  | "RESPUESTA_INVALIDA" // 2xx pero sin los datos esperados (p. ej. sin folio)
  | "CONFIGURACION"; // falta configuración local

export class ProveedorDTEError extends Error {
  readonly codigo: CodigoErrorProveedor;
  readonly status?: number;
  /**
   * true cuando NO sabemos si el proveedor llegó a emitir el documento
   * (timeout, corte de red, 5xx, respuesta 2xx ilegible). En ese caso NO se
   * debe dar por fallida la emisión ni crear otro documento: se reintenta con
   * la MISMA clave de idempotencia.
   */
  readonly resultadoIncierto: boolean;
  /** true si tiene sentido volver a intentar (con la misma clave). */
  readonly reintentable: boolean;
  /** Código del proveedor (p. ej. "OF-07"), si lo informó. */
  readonly codigoProveedor?: string;

  constructor(
    codigo: CodigoErrorProveedor,
    mensaje: string,
    opts: {
      status?: number;
      resultadoIncierto?: boolean;
      reintentable?: boolean;
      codigoProveedor?: string;
    } = {},
  ) {
    super(mensaje);
    this.name = "ProveedorDTEError";
    this.codigo = codigo;
    this.status = opts.status;
    this.resultadoIncierto = opts.resultadoIncierto ?? false;
    this.reintentable = opts.reintentable ?? false;
    this.codigoProveedor = opts.codigoProveedor;
  }
}

/** La organización no tiene un proveedor de facturación configurado. */
export const MENSAJE_SIN_PROVEEDOR =
  "Configura tu proveedor de facturación en Configuración → Integraciones.";

/**
 * La emisión electrónica no está disponible para esta organización (sin
 * proveedor configurado). La ruta lo traduce a HTTP 409.
 */
export class DteNoDisponibleError extends Error {
  constructor(message: string = MENSAJE_SIN_PROVEEDOR) {
    super(message);
    this.name = "DteNoDisponibleError";
  }
}

/** Los datos de la solicitud no permiten armar un DTE válido (HTTP 400). */
export class DteSolicitudInvalidaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DteSolicitudInvalidaError";
  }
}

/** El documento ya está emitido, o hay una emisión en curso (HTTP 409). */
export class DteConflictoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DteConflictoError";
  }
}

/**
 * El proveedor emitió el documento (hay folio) pero ObraPro no pudo guardarlo.
 * Caso crítico: se informa el folio para que NO se emita de nuevo.
 */
export class DtePersistenciaError extends Error {
  readonly folio: number;
  constructor(folio: number) {
    super(
      `El documento SÍ fue emitido por el proveedor (folio ${folio}) pero no se pudo guardar en ObraPro. ` +
        "No lo emitas otra vez: reintenta la operación (usa la misma clave) o contacta a soporte con ese folio.",
    );
    this.name = "DtePersistenciaError";
    this.folio = folio;
  }
}
