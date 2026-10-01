/**
 * Fábrica de proveedores DTE. SERVER-ONLY.
 *
 * Solo construye adaptadores REALES. El adaptador `simulado` no se importa
 * aquí a propósito (hay un test que lo verifica): nada de producción puede
 * llegar a él.
 */
import { ProveedorDTEError } from "./errores";
import { OpenFacturaProveedor, type OpcionesOpenFactura } from "./openfactura";
import type { AmbienteDTE, ProveedorDTE, ProveedorDTEId } from "./tipos";

export const PROVEEDORES_SOPORTADOS: readonly ProveedorDTEId[] = ["openfactura"];

export interface ConfigProveedor {
  proveedor: ProveedorDTEId;
  ambiente: AmbienteDTE;
  apiKey: string;
  /** Solo tests. */
  fetchImpl?: OpcionesOpenFactura["fetchImpl"];
}

export function crearProveedorDTE(cfg: ConfigProveedor): ProveedorDTE {
  switch (cfg.proveedor) {
    case "openfactura":
      return new OpenFacturaProveedor({
        apiKey: cfg.apiKey,
        ambiente: cfg.ambiente,
        fetchImpl: cfg.fetchImpl,
      });
    default:
      throw new ProveedorDTEError("CONFIGURACION", "Proveedor de facturación no soportado.");
  }
}

export * from "./tipos";
export * from "./errores";
