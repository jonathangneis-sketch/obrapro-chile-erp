/**
 * Traduce los errores de la capa DTE a respuestas HTTP. Los mensajes son
 * seguros (ya vienen saneados y en español); nunca incluyen la API key.
 */
import { NextResponse } from "next/server";
import {
  DteConflictoError,
  DteNoDisponibleError,
  DtePersistenciaError,
  DteSolicitudInvalidaError,
  ProveedorDTEError,
} from "./proveedores/errores";

const STATUS_PROVEEDOR: Record<ProveedorDTEError["codigo"], number> = {
  AUTENTICACION: 502,
  VALIDACION: 422,
  NO_ENCONTRADO: 404,
  LIMITE: 429,
  TIEMPO_AGOTADO: 504,
  RED: 502,
  PROVEEDOR: 502,
  RESPUESTA_INVALIDA: 502,
  CONFIGURACION: 409,
};

export function respuestaDeErrorDte(err: unknown, contexto: string): NextResponse {
  if (err instanceof DteNoDisponibleError) {
    // 409 (no 501): la función existe; falta que la organización conecte su proveedor.
    return NextResponse.json({ error: err.message, codigo: "SIN_PROVEEDOR" }, { status: 409 });
  }
  if (err instanceof DteSolicitudInvalidaError) {
    return NextResponse.json({ error: err.message, codigo: "SOLICITUD_INVALIDA" }, { status: 400 });
  }
  if (err instanceof DteConflictoError) {
    return NextResponse.json({ error: err.message, codigo: "CONFLICTO" }, { status: 409 });
  }
  if (err instanceof DtePersistenciaError) {
    console.error(`[${contexto}] DTE emitido pero no guardado (folio ${err.folio})`);
    return NextResponse.json(
      { error: err.message, codigo: "EMITIDO_NO_GUARDADO", folio: err.folio, resultadoIncierto: true },
      { status: 500 },
    );
  }
  if (err instanceof ProveedorDTEError) {
    return NextResponse.json(
      {
        error: err.message,
        codigo: err.codigo,
        reintentable: err.reintentable,
        resultadoIncierto: err.resultadoIncierto,
      },
      { status: STATUS_PROVEEDOR[err.codigo] ?? 502 },
    );
  }
  // Solo el nombre del error: el mensaje de una librería podría arrastrar datos de la petición.
  console.error(`[${contexto}] error inesperado:`, err instanceof Error ? err.name : typeof err);
  return NextResponse.json({ error: "Error inesperado al procesar el DTE." }, { status: 500 });
}
