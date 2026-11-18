import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { checkRateLimitAsync, rateLimitHeaders } from "@/lib/security/rateLimit";
import { getClientIp } from "@/lib/infrastructure/rateLimiter";

/**
 * GET /api/asistencia/qr/[token]
 *
 * Valida un QR de marcaje y devuelve SOLO lo mínimo que la pantalla pública
 * necesita: datos del proyecto, geocerca y la lista de trabajadores con
 * nombre e id.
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
 * excluye toda esa información. El id del trabajador (su RUT) se mantiene
 * porque es necesario para registrar el marcaje; el resto no sale de aquí.
 */

interface TrabajadorPublico {
  id: string;
  nombres: string;
  apellidos: string;
}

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

    // Nómina del proyecto — solo activos o con licencia, y solo nombre + id.
    // Nunca sueldo, AFP, previsión, mutual ni tipo de contrato.
    //
    // ⚠ Fix ago-2026: leía de organizaciones/{orgId}/trabajadores (subcolección
    // legada) — nadie escribe ahí desde el 23-jul-2026 (RRHHDocumentosRepository,
    // el escritor canónico real, usa la colección plana). Cualquier trabajador
    // dado de alta desde esa fecha era invisible para este QR. Ahora lee del
    // mismo hogar que el CRUD real de RRHH.
    const nominaSnap = await db
      .collection("trabajadores")
      .where("organizationId", "==", organizationId)
      .where("proyectoId", "==", proyectoId)
      .get();

    const trabajadores: TrabajadorPublico[] = nominaSnap.docs
      .map((d) => {
        const t = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          estado: t.estado as string,
          nombres: (t.nombres as string) ?? "",
          apellidos: (t.apellidos as string) ?? "",
        };
      })
      .filter((t) => t.estado === "activo" || t.estado === "licencia")
      .map(({ id, nombres, apellidos }) => ({ id, nombres, apellidos }))
      .sort((a, b) => a.apellidos.localeCompare(b.apellidos));

    return NextResponse.json({
      organizationId,
      proyectoId,
      proyectoNombre: (data.proyectoNombre as string) ?? "",
      geocerca: data.geocerca ?? null,
      trabajadores,
    });
  } catch (error) {
    console.error("[api/asistencia/qr] Error validando token:", error);
    return NextResponse.json(
      { error: "No se pudo validar el QR." },
      { status: 500 },
    );
  }
}
