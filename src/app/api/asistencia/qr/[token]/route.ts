import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { checkRateLimitAsync, rateLimitHeaders } from "@/lib/security/rateLimit";
import { getClientIp } from "@/lib/infrastructure/rateLimiter";

/**
 * GET /api/asistencia/qr/[token]
 *
 * Valida un QR de marcaje y devuelve SOLO lo mínimo que la pantalla pública
 * necesita: datos del proyecto y geocerca. Desde la Parte 29 (nov-2026) NO
 * devuelve trabajadores: el QR está pegado en la faena y listaba RUT y nombre
 * de toda la nómina de la obra a quien lo fotografiara. El trabajador se
 * identifica escribiendo su RUT en `POST …/identificar`.
 *
 * ── Por qué existe (fix de seguridad, jul-2026) ──────────────────────────────
 * Antes, la página /marca-asistencia/[token] leía Firestore directamente desde
 * el cliente, lo que obligaba a dos reglas peligrosas:
 *
 *   match /qr_tokens/{token}      { allow read: if true; }
 *   match /.../trabajadores/{rut} { allow read: if isMiembro(orgId) || isAuth(); }
 *
 * `isAuth()` incluye usuarios ANÓNIMOS, y el registro anónimo está abierto a
 * cualquiera. La consecuencia era una cadena de fuga de datos personales:
 *
 *   1. Leer qr_tokens públicamente → obtener organizationId de cualquier obra
 *   2. Autenticarse anónimo → leer la nómina completa de esa organización
 *
 * Eso exponía RUT, nombres, sueldo base, AFP, previsión de salud, mutual y
 * tipo de contrato de todos los trabajadores — datos personales sensibles
 * protegidos por la Ley 21.719, que la propia aplicación declara cumplir.
 *
 * Ahora la validación ocurre en el servidor con Admin SDK y la respuesta
 * excluye toda esa información, nómina incluida.
 */

export async function GET(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  // Ruta pública: tope generoso por IP (una cuadrilla comparte la IP de la obra).
  const rl = await checkRateLimitAsync(`asistencia-qr:${getClientIp(req)}`, {
    windowMs: 60_000,
    max: 120,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes. Intenta en un minuto." },
      { status: 429, headers: rateLimitHeaders(rl) },
    );
  }

  if (!token || typeof token !== "string") {
    return NextResponse.json({ error: "Token no válido." }, { status: 400 });
  }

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
      return NextResponse.json(
        { error: "El QR está mal formado." },
        { status: 422 },
      );
    }

    return NextResponse.json({
      organizationId,
      proyectoId,
      proyectoNombre: (data.proyectoNombre as string) ?? "",
      geocerca: data.geocerca ?? null,
    });
  } catch (error) {
    console.error("[api/asistencia/qr] Error validando token:", error);
    return NextResponse.json(
      { error: "No se pudo validar el QR." },
      { status: 500 },
    );
  }
}
