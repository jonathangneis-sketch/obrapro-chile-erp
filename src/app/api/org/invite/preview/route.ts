import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import { handleApiError, badRequest, tooManyRequests } from "@/lib/infrastructure/apiError";
import { normalizarRolesInvitacion } from "@/lib/auth/rolesOrg";

/**
 * Patrón de token válido:
 *   - UUID v4:          xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx  (36 chars con guiones)
 *   - Hex de 48 chars:  generado con crypto.getRandomValues (usado por /api/org/invitations)
 *
 * Rechazamos cualquier otro formato antes de consultar Firestore,
 * lo que elimina lookup innecesarios y previene inyección de queries.
 */
const TOKEN_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$|^[0-9a-f]{48}$/i;

/**
 * GET /api/org/invite/preview?token=<uuid_o_hex>
 *
 * Devuelve los datos visibles de una invitación (nombre org, rol, email)
 * sin exponer el documento completo. Reemplaza el acceso directo a Firestore
 * desde el cliente, eliminando la necesidad de "allow read: if true" en las
 * reglas — que permitía listar todos los tokens sin autenticación.
 *
 * Rate limit: 20 req/min por IP — suficiente para uso legítimo (se carga
 * una vez al abrir el link de invitación) y disuasorio para enumeración.
 */
export async function GET(request: NextRequest) {
  // ── Rate limiting ────────────────────────────────────────────────────────
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`invite:preview:${ip}`, {
    ...RATE_LIMIT_CONFIGS.DEFAULT,
    maxRequests: 20, // 20/min es generoso para uso legítimo, disuasorio para bots
  });
  if (!rl.allowed) {
    return tooManyRequests(Math.ceil(rl.resetInMs / 1000));
  }

  const token = request.nextUrl.searchParams.get("token");

  // ── Validación de formato del token ─────────────────────────────────────
  // Rechazamos tokens malformados sin consultar Firestore.
  // Un token legítimo es siempre UUID v4 o hex de 48 chars.
  if (!token || !TOKEN_REGEX.test(token.trim())) {
    return badRequest("Token de invitación con formato inválido");
  }

  const tokenClean = token.trim();

  try {
    const snap = await adminDb()
      .collection("invitaciones")
      .where("token", "==", tokenClean)
      .limit(1)
      .get();

    if (snap.empty) {
      return NextResponse.json({ error: "invalida" }, { status: 404 });
    }

    const data = snap.docs[0].data();

    if (data.estado === "aceptada" || data.estado === "cancelada") {
      return NextResponse.json({ error: "usada" }, { status: 409 });
    }

    if (
      data.estado === "expirada" ||
      (data.expiresAt &&
        new Date(data.expiresAt as string).getTime() < Date.now())
    ) {
      await snap.docs[0].ref.update({ estado: "expirada" }).catch(() => {});
      return NextResponse.json({ error: "expirada" }, { status: 410 });
    }

    // Solo exponer los campos que el usuario necesita ver en la pantalla.
    // Nunca exponer: token, creadoPor, organizationId, ni otros campos internos.
    return NextResponse.json({
      organizacionNombre:
        (data.organizacionNombre as string) ?? "la organización",
      // Siempre un RolObrasPro real (la pantalla /unirse lo usa para mostrar qué
      // módulos tendrá): las invitaciones nuevas guardan `rol` = tenancy y
      // `rolAplicacion` aparte; las legadas guardan el RolObrasPro en `rol`.
      rol: normalizarRolesInvitacion(data).rolAplicacion,
      rolTenancy: normalizarRolesInvitacion(data).rolTenancy,
      email: (data.email as string) ?? "",
    });
  } catch (error) {
    return handleApiError("invite/preview", error, request);
  }
}
