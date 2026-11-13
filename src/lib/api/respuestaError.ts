/**
 * Respuestas de error para las rutas API.
 *
 * Una ruta nunca devuelve `error.message` tal cual: puede traer nombres de
 * colección, rutas de Firestore o textos del SDK. El detalle se registra en el
 * servidor (con el contexto de la ruta) y el navegador recibe un mensaje en
 * español que una persona entienda.
 */
import { NextResponse } from "next/server";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

const MENSAJE_INTERNO = "Error interno. Inténtalo de nuevo; si persiste, contacta a soporte.";

/** Falla inesperada del servidor: el detalle queda en el registro, no en la respuesta. */
export function respuestaErrorInterno(
  contexto: string,
  error: unknown,
  porDefecto: string = MENSAJE_INTERNO,
  init?: ResponseInit,
): NextResponse {
  console.error(`[${contexto}]`, error);
  return NextResponse.json({ error: porDefecto }, { status: 500, ...init });
}

/**
 * Error que la persona puede corregir (validación, regla de negocio). Respeta
 * los mensajes propios de ObraPro (en español) y oculta los técnicos.
 */
export function respuestaErrorSolicitud(
  contexto: string,
  error: unknown,
  porDefecto = "No se pudo completar la operación. Revisa los datos e inténtalo de nuevo.",
  status = 400,
): NextResponse {
  console.error(`[${contexto}]`, error);
  return NextResponse.json({ error: mensajeErrorUsuario(error, porDefecto) }, { status });
}
