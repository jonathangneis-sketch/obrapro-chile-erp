/**
 * Integración con Proveedor DTE (Ej. SimpleAPI / LibreDTE o Haulmer).
 *
 * ⚠ ESTADO REAL (30-sep-2026): la emisión electrónica NO está implementada.
 *
 * Hasta hoy, cuando no había `DTE_PROVIDER_KEY`, este módulo "simulaba una
 * emisión exitosa": fabricaba un TED con firma "FirmaFalsa123" y un PDF de
 * prueba de w3.org, y la pantalla de Facturación lo registraba como "DTE SII
 * Generado". Un documento tributario falso con apariencia de real — en
 * producción, una factura que nunca existió ante el SII. Se eliminó la
 * simulación: ahora la función falla de forma explícita y el usuario sabe que
 * debe emitir el documento con su proveedor de DTE.
 *
 * Para implementarla de verdad se necesita: certificado digital, CAF (folios
 * autorizados), TED firmado, envío al SII y acuse de recibo.
 */

import type { DatosDTE, TipoDTE } from "./dteXml";

export interface EmisionDTEResponse {
  folio: number;
  tipo: TipoDTE;
  xmlTimbrado: string;
  pdfUrl?: string;
  estado: "Aceptado" | "Rechazado";
  timbreTED: string; // El código de barras 2D
}

/** La emisión electrónica de DTE no está disponible (sin proveedor conectado o sin implementar). */
export class DteNoDisponibleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DteNoDisponibleError";
  }
}

export async function emitirDTEReal(_datos: DatosDTE): Promise<EmisionDTEResponse> {
  if (!process.env.DTE_PROVIDER_KEY) {
    throw new DteNoDisponibleError(
      "La emisión electrónica de DTE aún no está disponible: no hay un proveedor de facturación conectado. " +
        "Emite el documento con tu proveedor de DTE y regístralo aquí como factura manual.",
    );
  }
  throw new DteNoDisponibleError(
    "La integración con el proveedor de DTE aún no está implementada. " +
      "Emite el documento con tu proveedor y regístralo aquí como factura manual.",
  );
}
