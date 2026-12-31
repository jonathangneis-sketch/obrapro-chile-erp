/**
 * GET /api/version — qué versión de ObraPro está publicada ahora.
 *
 * La usa el navegador (`lib/pwa/versionApp.ts`) para notar que salió una
 * versión nueva y cargarla en el siguiente cambio de pantalla, en vez de
 * seguir mostrando la que quedó abierta o guardada sin conexión.
 *
 * Pública a propósito y sin lecturas a Firestore: devuelve solo el commit
 * publicado (o null fuera de Vercel). Nunca la guarda el navegador ni el
 * service worker (`/api/` está fuera de toda caché en `public/sw.js`).
 */
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA?.trim();
  return NextResponse.json(
    { version: sha ? sha : null },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
