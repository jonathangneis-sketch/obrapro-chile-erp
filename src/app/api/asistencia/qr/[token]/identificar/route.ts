import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { checkRateLimitAsync, rateLimitHeaders } from "@/lib/security/rateLimit";
import { getClientIp } from "@/lib/infrastructure/rateLimiter";
import { limpiarRut, esRutValido } from "@/lib/rut";

/**
 * POST /api/asistencia/qr/[token]/identificar   body: { rut }
 *
 * El trabajador escribe SU RUT y el servidor confirma quién es: devuelve
 * `{ id, nombres, apellidos }` de esa persona y de nadie más.
 *
 * Parte 29 (nov-2026): antes `GET /api/asistencia/qr/[token]` entregaba la
 * nómina completa del proyecto (RUT y nombre de todos) a quien tuviera el QR,
 * que está pegado en la faena. Ahora el QR no lista a nadie; para que esta ruta
 * sirva de sondeo habría que adivinar RUTs válidos uno por uno, y se acota con
 * un tope por IP. Un tope solo para fallos no sirve: si el acierto responde
 * distinto del bloqueo, el atacante lo distingue. Por eso el tope es parejo y
 * se aplica ANTES de consultar. 60 intentos por minuto frente a ~20 millones de
 * RUT posibles no permite recorrer la nómina.
 *
 * Responde igual (404) si el RUT no existe, es de otra obra o está inactivo:
 * no confirma a quien pregunta si la persona existe en otra parte.
 */

const NO_ENCONTRADO = "No encontramos ese RUT en esta obra. Revisa el número o avisa a tu jefe de obra.";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const ip = getClientIp(req);

  const rl = await checkRateLimitAsync(`asistencia-qr-id:${ip}`, { windowMs: 60_000, max: 60 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes. Intenta en un minuto." },
      { status: 429, headers: rateLimitHeaders(rl) },
    );
  }

  if (!token || typeof token !== "string") {
    return NextResponse.json({ error: "Token no válido." }, { status: 400 });
  }

  let rutBruto: unknown;
  try {
    rutBruto = ((await req.json()) as { rut?: unknown } | null)?.rut;
  } catch {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 });
  }
  if (typeof rutBruto !== "string" || !esRutValido(rutBruto)) {
    // Un RUT mal escrito no consulta la base: no hay nada que sondear.
    return NextResponse.json({ error: "Ese RUT no es válido. Revisa el número y el dígito verificador." }, { status: 422 });
  }
  const rut = limpiarRut(rutBruto);

  try {
    const db = adminDb();
    const tokenSnap = await db.collection("qr_tokens").doc(token).get();
    if (!tokenSnap.exists) {
      return NextResponse.json({ error: "QR no encontrado." }, { status: 404 });
    }
    const data = tokenSnap.data() as Record<string, unknown>;
    if (data.activo !== true) {
      return NextResponse.json({ error: "Este QR fue revocado." }, { status: 403 });
    }
    const organizationId = data.organizationId as string;
    const proyectoId = data.proyectoId as string;
    if (!organizationId || !proyectoId) {
      return NextResponse.json({ error: "El QR está mal formado." }, { status: 422 });
    }

    const snap = await db
      .collection("trabajadores")
      .where("organizationId", "==", organizationId)
      .where("proyectoId", "==", proyectoId)
      .get();

    const hit = snap.docs.find((d) => {
      const t = d.data() as Record<string, unknown>;
      const rutFicha = typeof t.rut === "string" && t.rut ? t.rut : d.id;
      return (
        limpiarRut(rutFicha) === rut &&
        (t.estado === "activo" || t.estado === "licencia")
      );
    });

    if (!hit) {
      return NextResponse.json({ error: NO_ENCONTRADO }, { status: 404 });
    }

    const t = hit.data() as Record<string, unknown>;
    return NextResponse.json({
      id: hit.id,
      nombres: typeof t.nombres === "string" ? t.nombres : "",
      apellidos: typeof t.apellidos === "string" ? t.apellidos : "",
    });
  } catch (error) {
    console.error("[api/asistencia/qr/identificar] Error:", error);
    return NextResponse.json({ error: "No se pudo validar el RUT." }, { status: 500 });
  }
}
