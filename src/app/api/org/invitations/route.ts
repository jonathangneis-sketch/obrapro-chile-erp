import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import type { RolObrasPro } from "@/types/core";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import {
  handleApiError,
  badRequest,
  unauthorized,
  forbidden,
  tooManyRequests,
} from "@/lib/infrastructure/apiError";

const ROLES_PERMITIDOS: RolObrasPro[] = [
  "ADMIN",
  "GERENTE_PROYECTO",
  "JEFE_TERRENO",
  "PRESUPUESTADOR",
  "RRHH",
  "CONTADOR",
  "BODEGUERO",
  "ITO",
  "CLIENTE",
  "SUBCONTRATISTA",
];

/** Roles que pueden invitar a otros miembros */
const ROLES_PUEDEN_INVITAR: RolObrasPro[] = ["SUPER_ADMIN", "ADMIN"];

/** RFC 5321 */
const EMAIL_REGEX = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{1,63}$/;

/** Limpia un string de caracteres de control y lo trunca al máximo permitido. */
function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "").slice(0, maxLen).trim();
}

/**
 * Extrae y verifica el Authorization Bearer token.
 * Retorna el uid y organizationId del claim si es válido.
 */
async function verifyBearer(
  request: NextRequest,
): Promise<
  | { ok: true; uid: string; organizationId: string }
  | { ok: false; response: NextResponse }
> {
  const authHeader = request.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return { ok: false, response: unauthorized() };
  }
  const idToken = authHeader.slice(7);
  try {
    const decoded = await adminAuth().verifyIdToken(idToken);
    const uid = decoded.uid;
    const organizationId = decoded.organizationId as string | undefined;
    if (!organizationId) {
      return { ok: false, response: forbidden("Sin organización activa") };
    }
    return { ok: true, uid, organizationId };
  } catch {
    return { ok: false, response: unauthorized("Token inválido o expirado") };
  }
}

/**
 * GET /api/org/invitations
 * Lista invitaciones pendientes de la organización del usuario.
 * Auth: header `Authorization: Bearer <idToken>`
 * Rate limit: 30 req/min por IP
 */
export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`invitations:get:${ip}`, {
    ...RATE_LIMIT_CONFIGS.DEFAULT,
    maxRequests: 30,
  });
  if (!rl.allowed) {
    return tooManyRequests(Math.ceil(rl.resetInMs / 1000));
  }

  const auth = await verifyBearer(request);
  if (!auth.ok) return auth.response;
  const { uid, organizationId } = auth;

  try {
    // Verificar membresía real contra Firestore (doble check — el claim
    // puede estar levemente desactualizado si hubo un cambio de rol reciente)
    const orgSnap = await adminDb()
      .collection("organizaciones")
      .doc(organizationId)
      .get();
    if (!orgSnap.exists) {
      return NextResponse.json({ error: "Organización no encontrada" }, { status: 404 });
    }
    const members = (orgSnap.data()?.members ?? {}) as Record<string, string>;
    if (!members[uid]) {
      return forbidden("No perteneces a esta organización");
    }

    const snap = await adminDb()
      .collection("invitaciones")
      .where("organizationId", "==", organizationId)
      .where("estado", "==", "pendiente")
      .get();

    const invitaciones = snap.docs.map((d) => {
      const v = d.data();
      return {
        id: d.id,
        email: (v.email as string) ?? "",
        rol: (v.rol as string) ?? "ADMIN",
        rolAplicacion: (v.rolAplicacion as string) ?? undefined,
        expiresAt: (v.expiresAt as string | undefined) ?? null,
        // token NUNCA se expone al cliente
      };
    });

    return NextResponse.json({ invitaciones });
  } catch (error) {
    return handleApiError("invitations/list", error, request);
  }
}

/**
 * POST /api/org/invitations
 * Genera una nueva invitación para la organización.
 * Body: { rol: RolObrasPro, email?: string }
 * Auth: header `Authorization: Bearer <idToken>`
 * Rate limit: 10 req/min por IP
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`invitations:post:${ip}`, RATE_LIMIT_CONFIGS.AUTH);
  if (!rl.allowed) {
    return tooManyRequests(Math.ceil(rl.resetInMs / 1000));
  }

  const auth = await verifyBearer(request);
  if (!auth.ok) return auth.response;
  const { uid, organizationId } = auth;

  // Solo SUPER_ADMIN y ADMIN pueden invitar — verificar claim primero,
  // luego DB como fallback (claim puede estar levemente desactualizado)
  const decoded = await adminAuth().getUser(uid);
  const callerRole = (decoded.customClaims?.rolAplicacion as string | undefined) ??
    (decoded.customClaims?.role as string | undefined);

  if (!callerRole || !ROLES_PUEDEN_INVITAR.includes(callerRole as RolObrasPro)) {
    // Fallback: verificar en DB en caso de que el claim no esté actualizado
    const orgSnap = await adminDb()
      .collection("organizaciones")
      .doc(organizationId)
      .get();
    if (!orgSnap.exists) {
      return NextResponse.json({ error: "Organización no encontrada" }, { status: 404 });
    }
    let userDoc = await adminDb().collection("usuarios").doc(uid).get();
    if (!userDoc.exists) {
      userDoc = await adminDb().collection("users").doc(uid).get();
    }
    const dbRole = userDoc.data()?.role as string | undefined;
    if (!dbRole || !ROLES_PUEDEN_INVITAR.includes(dbRole as RolObrasPro)) {
      return forbidden("Permisos insuficientes para invitar miembros");
    }
  }

  try {
    const rawBody = (await request.json()) as Record<string, unknown>;
    const rol = sanitizeString(rawBody.rol, 30) || "GERENTE_PROYECTO";
    const email = sanitizeString(rawBody.email, 254).toLowerCase();

    if (!ROLES_PERMITIDOS.includes(rol as RolObrasPro)) {
      return badRequest(
        `Rol inválido. Valores aceptados: ${ROLES_PERMITIDOS.join(", ")}`,
      );
    }
    if (email && !EMAIL_REGEX.test(email)) {
      return badRequest("Formato de email inválido");
    }

    // Token criptográficamente seguro (48 chars hex = 192 bits de entropía)
    const arr = new Uint8Array(24);
    crypto.getRandomValues(arr);
    const token = Array.from(arr)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    const expiresAtIso = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000,
    ).toISOString();

    const docRef = await adminDb().collection("invitaciones").add({
      organizationId,
      createdBy: uid,
      rol,
      email,
      token,
      estado: "pendiente",
      createdAt: new Date().toISOString(),
      expiresAt: expiresAtIso,
    });

    // Generar URL segura desde host real (no hardcoded localhost)
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ??
      (() => {
        const host = request.headers.get("host") ?? "localhost:3000";
        const proto = request.headers.get("x-forwarded-proto") ?? "https";
        return `${proto}://${host}`;
      })();
    const inviteUrl = `${appUrl}/unirse?token=${token}`;

    let emailSent = false;
    if (email) {
      const { sendEmailInvitacion } =
        await import("@/lib/services/email/invitacion");

      const orgDoc = await adminDb()
        .collection("organizaciones")
        .doc(organizationId)
        .get();
      const organizacionNombre = orgDoc.data()?.nombre || "la organización";

      const res = await sendEmailInvitacion({
        destinatario: email,
        organizacionNombre,
        link: inviteUrl,
        expiresAt: expiresAtIso,
      });
      emailSent = res.ok;
    }

    return NextResponse.json({
      id: docRef.id,
      inviteUrl,
      rol,
      email,
      emailSent,
    });
  } catch (error) {
    return handleApiError("invitations/create", error, request);
  }
}
