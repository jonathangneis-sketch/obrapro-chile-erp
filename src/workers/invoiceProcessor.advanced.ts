/**
 * ⛔ MÓDULO RETIRADO (sep-2026) — no usar.
 *
 * Este archivo era una segunda implementación del procesador de DTE, paralela
 * a `invoiceProcessor.ts` y sin ningún llamador: `processInvoiceRequest` no se
 * invocaba desde ninguna parte del proyecto. Se conservaba con `@ts-nocheck`
 * al tope, o sea con el chequeo de tipos apagado — el mismo mecanismo que ya
 * había roto en silencio la firma de facturas en `signInvoice.ts`.
 *
 * Su contenido era peligroso justamente por parecer la versión "buena":
 *
 *   · Saltaba la verificación HMAC cuando `NODE_ENV !== 'development'` daba
 *     falso. Es la condición equivocada: staging y preview no siempre corren
 *     con NODE_ENV=production, y ahí la firma quedaba sin verificar. El mismo
 *     error que ya se corrigió en la suplantación de portal (`apiSession.ts`).
 *   · `getSecretValue` devolvía `"MOCK_SECRET"` ante cualquier fallo.
 *   · Si la firma lanzaba excepción, la sustituía por
 *     `"<mock>signed advanced</mock>"` y continuaba.
 *   · La llamada al SII estaba comentada y reemplazada por un literal
 *     `{ ok: true, data: { trackId: "mock-123" } }`.
 *   · Terminaba imprimiendo "✅ FACTURA FIRMADA (Advanced) Y ENVIADA
 *     CORRECTAMENTE" y devolviendo `{ ok: true }`.
 *
 * Se deja este stub en vez de borrar el archivo para que quede el rastro en el
 * historial y para que nadie lo reconecte por error creyendo que era la
 * implementación avanzada. El procesador real y mantenido es
 * `invoiceProcessor.ts`.
 *
 * Cuando se confirme que nada lo referencia, este archivo puede eliminarse.
 */

export async function processInvoiceRequest(): Promise<never> {
  throw new Error(
    'invoiceProcessor.advanced fue retirado: era una simulación que declaraba éxito sin firmar ni enviar al SII. Usa processInvoiceTask de invoiceProcessor.ts.',
  );
}
