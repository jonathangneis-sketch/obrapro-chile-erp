/**
 * GET /api/salud — "¿está vivo el sistema?" (EST-07). PÚBLICO a propósito, para
 * que un monitor externo gratuito (UptimeRobot, Better Stack, Healthchecks.io)
 * lo consulte cada pocos minutos y avise por correo si se cae.
 *
 * Qué responde (y NADA más; sin datos de clientes, sin variables, sin secretos):
 *   { estado: "ok" | "degradado", version: "<7 primeros del commit>" | null,
 *     firestore: "ok" | "error", hora: ISO }
 *
 * Códigos: 200 si todo está bien; 503 si Firestore no responde en 3 s (el
 * monitor lo toma como caída). Nunca devuelve el mensaje del error.
 *
 * Costo: una lectura de 1 documento por consulta (a 5 minutos, unas 290 al día).
 * El límite de peticiones del proxy (middleware) ya protege esta ruta del abuso.
 */
import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TIMEOUT_FIRESTORE_MS = 3_000;

async function firestoreResponde(): Promise<boolean> {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  try {
    const tope = new Promise<never>((_, rechazar) => {
      temporizador = setTimeout(() => rechazar(new Error("timeout")), TIMEOUT_FIRESTORE_MS);
    });
    // Colección que ya existe y se lee desde el servidor; un solo documento.
    await Promise.race([adminDb().collection("indicadores_economicos_chile").limit(1).get(), tope]);
    return true;
  } catch {
    return false;
  } finally {
    if (temporizador) clearTimeout(temporizador);
  }
}

export async function GET() {
  const firestore = await firestoreResponde();
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  return NextResponse.json(
    {
      estado: firestore ? "ok" : "degradado",
      version: sha ? sha.slice(0, 7) : null,
      firestore: firestore ? "ok" : "error",
      hora: new Date().toISOString(),
    },
    {
      status: firestore ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
