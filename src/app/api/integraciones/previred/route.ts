/**
 * OBRAPRO CHILE — API: Previred (RETIRADA)
 * POST /api/integraciones/previred → 410 Gone
 *
 * ── Por qué se retiró (07-ago-2026) ──────────────────────────────────────────
 * Esta ruta contenía un SEGUNDO generador de planilla Previred, distinto e
 * incompatible con el que la aplicación realmente usa:
 *
 *   - Esta ruta (retirada): ~25 campos, tablas de códigos AFP/Isapre/Mutual
 *     rotuladas "vigentes en Chile (2024)", formato pipe-delimited.
 *   - La ruta real y vigente: POST /api/integraciones/previred/generate →
 *     `PreviredService.generarArchivoCSV()`, formato oficial de 105 campos.
 *     Es la única que la UI invoca (dashboard/rrhh/previred-mutual).
 *
 * Ningún componente ni página llamaba a esta ruta — verificado con grep sobre
 * todo `src/` antes de retirarla. Pero seguía siendo un endpoint VIVO: bastaba
 * un POST autenticado para descargar una planilla previsional con formato y
 * códigos desactualizados, sin ninguna advertencia.
 *
 * Mantener dos implementaciones de un mismo trámite legal no da respaldo: da
 * una que se corrige y otra que queda atrás en silencio, y nadie sabe cuál
 * generó el archivo que se subió a Previred.
 *
 * Se responde 410 Gone (y no se borra el archivo) para que cualquier llamada
 * externa reciba un mensaje explícito con el destino correcto, en vez de un
 * 404 sin explicación.
 */

import { NextResponse } from "next/server";

const MENSAJE =
  "Esta ruta fue retirada. Usa POST /api/integraciones/previred/generate, " +
  "que produce el archivo Previred en el formato oficial de 105 campos. " +
  "La versión anterior generaba una planilla de ~25 campos con códigos de " +
  "AFP/Isapre/Mutual desactualizados (2024).";

function gone() {
  return NextResponse.json(
    {
      error: "Endpoint retirado",
      message: MENSAJE,
      reemplazo: "/api/integraciones/previred/generate",
      code: "ENDPOINT_GONE",
    },
    { status: 410 },
  );
}

export async function POST() {
  return gone();
}

export async function GET() {
  return gone();
}
