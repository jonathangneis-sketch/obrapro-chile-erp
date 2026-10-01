/**
 * OBRAPRO CHILE — Proveedor DTE SIMULADO. SOLO PARA TESTS.
 *
 * Este adaptador NO está registrado en la fábrica (`index.ts`) y se niega a
 * construirse en producción. Existe para probar el orquestador de emisión
 * (idempotencia, estados, persistencia) sin red ni credenciales.
 *
 * Reglas que lo mantienen honesto:
 *  - Los folios los define el test, explícitamente; no inventa ninguno.
 *  - No fabrica PDF, XML, timbre ni firma: `pdfBase64`/`xmlBase64` solo existen
 *    si el test los entrega.
 *  - Nada de lo que devuelve debe llegar jamás a un usuario real.
 */

import { ProveedorDTEError } from "./errores";
import type {
  AmbienteDTE,
  DocumentoDTE,
  PdfDTE,
  ProveedorDTE,
  ResultadoConexion,
  ResultadoEmision,
  ResultadoEstado,
} from "./tipos";

export interface OpcionesSimulado {
  /** Folios que entregará, en orden. Obligatorio: el simulador no inventa folios. */
  folios: number[];
  pdfBase64?: string;
  estadoConsulta?: ResultadoEstado;
}

export class ProveedorSimulado implements ProveedorDTE {
  readonly id = "simulado" as const;
  readonly ambiente: AmbienteDTE = "sandbox";

  /** Documentos recibidos (incluye reintentos con la misma clave). */
  readonly llamadasEmitir: DocumentoDTE[] = [];
  /** Documentos realmente "emitidos" (una vez por clave de idempotencia). */
  readonly emitidos = new Map<string, ResultadoEmision>();
  /** Si se define, la PRÓXIMA emisión lanza este error (y se limpia). */
  falloProximaEmision?: ProveedorDTEError;
  /** Simula emitir en el proveedor pero perder la respuesta. */
  perderRespuestaProximaEmision = false;

  #folios: number[];
  readonly #opts: OpcionesSimulado;

  constructor(opts: OpcionesSimulado) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("ProveedorSimulado no puede usarse en producción.");
    }
    this.#opts = opts;
    this.#folios = [...opts.folios];
  }

  async emitir(documento: DocumentoDTE): Promise<ResultadoEmision> {
    this.llamadasEmitir.push(documento);

    if (this.falloProximaEmision) {
      const e = this.falloProximaEmision;
      this.falloProximaEmision = undefined;
      throw e;
    }

    let resultado = this.emitidos.get(documento.claveIdempotencia);
    if (!resultado) {
      const folio = this.#folios.shift();
      if (folio === undefined) throw new Error("ProveedorSimulado: el test no definió más folios.");
      resultado = {
        folio,
        tipo: documento.tipo,
        estado: "pendiente",
        trackId: `track-${folio}`,
        ...(this.#opts.pdfBase64 ? { pdfBase64: this.#opts.pdfBase64 } : {}),
        advertencias: [],
      };
      this.emitidos.set(documento.claveIdempotencia, resultado);
    }

    if (this.perderRespuestaProximaEmision) {
      this.perderRespuestaProximaEmision = false;
      throw new ProveedorDTEError("TIEMPO_AGOTADO", "El proveedor no respondió a tiempo.", {
        resultadoIncierto: true,
        reintentable: true,
      });
    }
    return resultado;
  }

  async consultarEstado(): Promise<ResultadoEstado> {
    return this.#opts.estadoConsulta ?? { estado: "pendiente" };
  }

  async obtenerPDF(): Promise<PdfDTE> {
    if (!this.#opts.pdfBase64) {
      throw new ProveedorDTEError("NO_ENCONTRADO", "Sin PDF en el simulador.");
    }
    return { base64: this.#opts.pdfBase64 };
  }

  async probarConexion(): Promise<ResultadoConexion> {
    return { ok: true, mensaje: "Simulado (solo tests)." };
  }
}
