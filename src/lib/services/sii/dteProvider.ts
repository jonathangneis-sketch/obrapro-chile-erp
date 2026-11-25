/**
 * OBRAPRO CHILE — Emisión de DTE vía PROVEEDOR EXTERNO CERTIFICADO ante el SII.
 *
 * ObraPro no firma, no timbra ni envía al SII: delega en un proveedor que sí
 * está certificado (hoy OpenFactura/Haulmer; ver `proveedores/`). Cada
 * organización conecta SU cuenta con su propia API key en Configuración →
 * Integraciones (`organizaciones/{orgId}/integraciones/{proveedor}`, cifrada,
 * leída solo en el servidor).
 *
 * Historial: hasta 30-sep-2026 esta función "simulaba" una emisión con un TED
 * y un PDF falsos; se eliminó por ser un documento tributario falso con
 * apariencia de real. Hoy:
 *   - sin proveedor configurado → `DteNoDisponibleError` (la ruta responde 409);
 *   - con proveedor → emisión REAL, idempotente (ver `emisionDte.ts`).
 *
 * Esta fachada resuelve las dependencias reales (credenciales, proveedor,
 * Firestore) y delega en el orquestador. El orquestador es el que se prueba.
 */

import { DteNoDisponibleError } from "./proveedores/errores";
import {
  emitirFactura,
  emitirNota,
  obtenerPdfDTE,
  refrescarEstadoDTE,
  type DepsEmision,
  type EmisionDTEResponse,
  type EstadoDTEResponse,
  type SolicitudDocumento,
  type SolicitudEmision,
} from "./emisionDte";

export { DteNoDisponibleError };
export type { EmisionDTEResponse, SolicitudEmision, EstadoDTEResponse, SolicitudDocumento };

/**
 * Arma las dependencias reales de una organización. Lanza `DteNoDisponibleError`
 * si no tiene proveedor configurado. Import dinámico: nada de Firebase Admin se
 * carga hasta que de verdad se necesita.
 */
export async function construirDepsEmision(organizationId: string): Promise<DepsEmision> {
  const { leerIntegracionDTE } = await import("./proveedores/credenciales");
  const integracion = await leerIntegracionDTE(organizationId);
  if (!integracion) throw new DteNoDisponibleError();

  const [{ crearProveedorDTE }, { crearEmisionStoreFirestore }, { fechaISOChile }, { registrarAuditoria }, { avisarFalla }] =
    await Promise.all([
      import("./proveedores"),
      import("./emisionStoreFirestore"),
      import("@/lib/utils/fechaChile"),
      import("@/lib/services/auditLogService"),
      import("@/lib/services/avisoFallos"),
    ]);

  return {
    store: crearEmisionStoreFirestore(),
    proveedor: crearProveedorDTE({
      proveedor: integracion.proveedor,
      ambiente: integracion.ambiente,
      apiKey: integracion.apiKey,
    }),
    codigoSucursalSII: integracion.codigoSucursalSII,
    ahora: () => new Date(),
    hoy: () => fechaISOChile(),
    auditar: (e) => registrarAuditoria(e),
    avisarFalla: (f) => avisarFalla(f),
  };
}

/**
 * Emite una factura de venta o una nota NC/ND. `deps` solo se inyecta en tests.
 *
 * @throws DteNoDisponibleError  sin proveedor configurado (HTTP 409)
 * @throws DteSolicitudInvalidaError  datos que no permiten armar el DTE (HTTP 400)
 * @throws DteConflictoError  emisión en curso / documento manual (HTTP 409)
 * @throws ProveedorDTEError  el proveedor rechazó o falló (mensaje seguro en español)
 * @throws DtePersistenciaError  emitido pero no guardado (incluye el folio)
 */
export async function emitirDTEReal(
  solicitud: SolicitudEmision,
  deps?: DepsEmision,
): Promise<EmisionDTEResponse> {
  const d = deps ?? (await construirDepsEmision(solicitud.organizationId));
  return solicitud.documento === "factura" ? emitirFactura(solicitud, d) : emitirNota(solicitud, d);
}

export async function consultarEstadoDTE(s: SolicitudDocumento, deps?: DepsEmision): Promise<EstadoDTEResponse> {
  return refrescarEstadoDTE(s, deps ?? (await construirDepsEmision(s.organizationId)));
}

export async function obtenerPdfDTEReal(s: SolicitudDocumento, deps?: DepsEmision): Promise<{ base64: string }> {
  return obtenerPdfDTE(s, deps ?? (await construirDepsEmision(s.organizationId)));
}
