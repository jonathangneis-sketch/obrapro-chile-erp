/** Fixtures compartidos por los tests de la capa de proveedores DTE (no es código de producción). */
import type { DocumentoDTE } from "./tipos";
import { construirDocumentoFactura, construirEmisorDesdePerfil, normalizarReceptor } from "./mapeo";

export const PERFIL_ORG = {
  rut: "76.795.561-8",
  razonSocial: "CONSTRUCTORA DEMO SPA",
  giro: "CONSTRUCCION DE EDIFICIOS",
  direccion: "AV. SIEMPRE VIVA 123",
  comuna: "Santiago",
  codigoActividadSII: "412001",
  telefono: "+56 2 2222 3333",
  email: "facturacion@demo.cl",
};

export const RECEPTOR_ENTRADA = {
  rut: "76.430.498-5",
  razonSocial: "HOSTY SPA",
  giro: "SERVICIOS INFORMATICOS",
  direccion: "ARTURO PRAT 527",
  comuna: "Curicó",
};

export const API_KEY_FALSA = "KEY_SECRETA_DE_PRUEBA_9f8e7d6c5b4a";

export function documentoFacturaAfecta(clave = "11111111-2222-3333-4444-555555555555"): DocumentoDTE {
  return construirDocumentoFactura({
    emisor: construirEmisorDesdePerfil(PERFIL_ORG),
    receptor: normalizarReceptor(RECEPTOR_ENTRADA),
    afecta: true,
    montoTotal: 119_000,
    fecha: "2026-10-01",
    fechaVencimiento: "2026-10-31",
    claveIdempotencia: clave,
  }).documento;
}
