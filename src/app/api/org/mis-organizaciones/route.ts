/**
 * GET /api/org/mis-organizaciones
 *
 * Organizaciones (workspaces) a las que pertenece el usuario, para el selector
 * de la cabecera.
 *
 * Existe porque el navegador no puede LISTARLAS: las reglas solo dejan leer la
 * organización del claim activo (`token.organizationId == orgId`), y una
 * consulta por `members.{uid}` no puede probar esa condición, así que fallaba
 * siempre con permission-denied. El cliente caía al «espacio personal» y la
 * cabecera mostraba «Admin (Personal)» en vez del nombre de la empresa. Aquí se
 * lista con Admin SDK y solo se devuelven campos de presentación.
 */
import { NextRequest, NextResponse } from "next/server";
import { FieldPath } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";

export const runtime = "nodejs";

const LIMITE = { maxRequests: 30, windowMs: 60_000 };
const MAX_ORGS = 50;

export interface WorkspaceResumen {
  id: string;
  nombre: string;
  tipo: "personal" | "empresa";
  rut?: string;
  rol: string;
}

/** Normaliza un documento de `organizaciones` a lo que muestra el selector. */
export function aWorkspaceResumen(
  id: string,
  data: Record<string, unknown>,
  uid: string,
): WorkspaceResumen {
  const tipoCrudo = (data.tipo ?? data.tipoCuenta) as string | undefined;
  const members = (data.members ?? {}) as Record<string, string>;
  const nombre =
    (typeof data.nombre === "string" && data.nombre.trim()) ||
    (typeof data.razonSocial === "string" && data.razonSocial.trim()) ||
    "Organización sin nombre";
  return {
    id,
    nombre,
    tipo: tipoCrudo === "empresa" ? "empresa" : "personal",
    ...(typeof data.rut === "string" && data.rut ? { rut: data.rut } : {}),
    rol: members[uid] ?? "lector",
  };
}

export async function GET(request: NextRequest) {
  const limite = await checkRateLimit(
    `mis-orgs:${getClientIp(request)}`,
    LIMITE,
  );
  if (!limite.allowed) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes. Espera un momento." },
      { status: 429 },
    );
  }

  const auth = await verificarSesionStaff(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { uid, organizationId } = auth.sesion;

  try {
    const snap = await adminDb()
      .collection("organizaciones")
      .where(new FieldPath("members", uid), "!=", null)
      .limit(MAX_ORGS)
      .get();
    const lista = snap.docs.map((d) =>
      aWorkspaceResumen(d.id, d.data() as Record<string, unknown>, uid),
    );
    // La organización activa siempre va, aunque la consulta no la trajera.
    if (!lista.some((w) => w.id === organizationId)) {
      const activa = await adminDb()
        .collection("organizaciones")
        .doc(organizationId)
        .get();
      if (activa.exists) {
        lista.unshift(
          aWorkspaceResumen(
            activa.id,
            activa.data() as Record<string, unknown>,
            uid,
          ),
        );
      }
    }
    lista.sort((a, b) =>
      a.id === organizationId ? -1 : b.id === organizationId ? 1 : a.nombre.localeCompare(b.nombre, "es"),
    );
    return NextResponse.json({ activa: organizationId, workspaces: lista });
  } catch (error) {
    console.error("[api/org/mis-organizaciones] Error:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar tus organizaciones." },
      { status: 500 },
    );
  }
}
