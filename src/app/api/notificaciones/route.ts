/**
 * /api/notificaciones — bandeja de notificaciones del usuario (Parte 24).
 *
 *  GET   → las últimas 30 dirigidas a su rol o a él, con `leida` por usuario.
 *  POST  → `{ ids: string[] }` o `{ todas: true }`: las marca como leídas.
 *
 * Solo personal de la organización (STAFF). La organización y el rol salen del
 * token verificado, nunca de la petición.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { listarNotificaciones, marcarLeidas } from "@/lib/services/notificaciones/bandeja";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const ses = await verificarSesionStaff(req);
  if (!ses.ok) return NextResponse.json({ error: ses.error }, { status: ses.status });
  const { uid, organizationId, rolAplicacion } = ses.sesion;
  try {
    const notificaciones = await listarNotificaciones({ uid, organizationId, rolAplicacion });
    return NextResponse.json({ notificaciones });
  } catch (e) {
    console.error("[api/notificaciones] GET", e);
    return NextResponse.json({ error: "No se pudieron leer las notificaciones." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const ses = await verificarSesionStaff(req);
  if (!ses.ok) return NextResponse.json({ error: ses.error }, { status: ses.status });
  const { uid, organizationId, rolAplicacion } = ses.sesion;

  const body: unknown = await req.json().catch(() => null);
  const cuerpo = (body && typeof body === "object" ? body : {}) as { ids?: unknown; todas?: unknown };
  const que =
    cuerpo.todas === true
      ? ({ todas: true } as const)
      : Array.isArray(cuerpo.ids) && cuerpo.ids.every((i) => typeof i === "string")
        ? { ids: cuerpo.ids as string[] }
        : null;
  if (!que) {
    return NextResponse.json({ error: "Indica `ids` o `todas: true`." }, { status: 400 });
  }
  try {
    const marcadas = await marcarLeidas({ uid, organizationId, rolAplicacion }, que);
    return NextResponse.json({ marcadas });
  } catch (e) {
    console.error("[api/notificaciones] POST", e);
    return NextResponse.json({ error: "No se pudieron marcar las notificaciones." }, { status: 500 });
  }
}
