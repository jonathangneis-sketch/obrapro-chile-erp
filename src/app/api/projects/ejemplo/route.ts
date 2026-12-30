import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import {
  ObraEjemploAjenaError,
  borrarObraEjemplo,
  crearObraEjemplo,
  existeObraEjemplo,
} from "@/lib/services/obraEjemploService";
import { idObraEjemplo } from "@/lib/domain/proyectos/obraEjemploId";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { checkRateLimit, getClientIp, RATE_LIMIT_CONFIGS } from "@/lib/infrastructure/rateLimiter";
import { forbidden, handleApiError, tooManyRequests } from "@/lib/infrastructure/apiError";

export const runtime = "nodejs";

/**
 * /api/projects/ejemplo — obra de ejemplo de la organización de la sesión.
 *
 *  GET    → { existe, id }      (cualquier miembro del equipo)
 *  POST   → crea la obra de ejemplo (201) o responde 200 si ya existía
 *  DELETE → la borra con todos sus datos
 *
 * Crear y borrar: solo administración y gerencia de proyectos (los mismos que
 * crean obras) y con tenencia owner/editor en la organización. La organización
 * sale siempre del token, nunca del body. No pasa por el límite del plan: la
 * obra de ejemplo no consume cupo (ver `esProyectoEjemplo`).
 */
const ROLES_GESTION_EJEMPLO = ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO"] as const;

async function esOwnerOEditor(organizationId: string, uid: string): Promise<boolean> {
  const org = await adminDb().collection("organizaciones").doc(organizationId).get();
  const members = ((org.data() ?? {}).members ?? {}) as Record<string, string>;
  return members[uid] === "owner" || members[uid] === "editor";
}

async function limitar(request: NextRequest): Promise<NextResponse | null> {
  const rl = await checkRateLimit(`obra-ejemplo:${getClientIp(request)}`, RATE_LIMIT_CONFIGS.AUTH);
  return rl.allowed ? null : tooManyRequests(Math.ceil(rl.resetInMs / 1000));
}

export async function GET(request: NextRequest) {
  const ses = await verificarSesionStaff(request);
  if (!ses.ok) return NextResponse.json({ error: ses.error }, { status: ses.status });
  const { organizationId } = ses.sesion;
  if (!organizationId) return forbidden("Tu cuenta no tiene una empresa asociada.");
  try {
    const existe = await existeObraEjemplo(organizationId);
    return NextResponse.json({ existe, id: idObraEjemplo(organizationId) });
  } catch (error) {
    return handleApiError("projects/ejemplo GET", error, request);
  }
}

export async function POST(request: NextRequest) {
  const limitado = await limitar(request);
  if (limitado) return limitado;

  const ses = await verificarSesionStaff(request, ROLES_GESTION_EJEMPLO);
  if (!ses.ok) return NextResponse.json({ error: ses.error }, { status: ses.status });
  const { uid, organizationId, rolAplicacion } = ses.sesion;
  if (!organizationId) return forbidden("Tu cuenta no tiene una empresa asociada.");

  try {
    if (!(await esOwnerOEditor(organizationId, uid))) {
      return forbidden("No tienes permiso para cargar la obra de ejemplo.");
    }
    const resultado = await crearObraEjemplo({
      organizationId,
      uid,
      hoy: fechaISOChile(),
      ahora: new Date().toISOString(),
    });
    if (resultado.creada) {
      await registrarAuditoria({
        organizationId,
        entidad: "proyecto",
        entidadId: resultado.id,
        accion: "obra_ejemplo_creada",
        realizadoPor: uid,
        rolUsuario: rolAplicacion,
        motivo: "Obra de ejemplo cargada con un clic (datos ficticios).",
        ipCliente: getClientIp(request),
      });
    }
    return NextResponse.json(resultado, { status: resultado.creada ? 201 : 200 });
  } catch (error) {
    return handleApiError("projects/ejemplo POST", error, request);
  }
}

export async function DELETE(request: NextRequest) {
  const limitado = await limitar(request);
  if (limitado) return limitado;

  const ses = await verificarSesionStaff(request, ROLES_GESTION_EJEMPLO);
  if (!ses.ok) return NextResponse.json({ error: ses.error }, { status: ses.status });
  const { uid, organizationId, rolAplicacion } = ses.sesion;
  if (!organizationId) return forbidden("Tu cuenta no tiene una empresa asociada.");

  try {
    if (!(await esOwnerOEditor(organizationId, uid))) {
      return forbidden("No tienes permiso para borrar la obra de ejemplo.");
    }
    const resultado = await borrarObraEjemplo(organizationId);
    if (resultado.borrada) {
      await registrarAuditoria({
        organizationId,
        entidad: "proyecto",
        entidadId: resultado.id,
        accion: "obra_ejemplo_borrada",
        realizadoPor: uid,
        rolUsuario: rolAplicacion,
        motivo: "Obra de ejemplo borrada con sus datos.",
        ipCliente: getClientIp(request),
      });
    }
    return NextResponse.json(resultado);
  } catch (error) {
    if (error instanceof ObraEjemploAjenaError) return forbidden(error.message);
    return handleApiError("projects/ejemplo DELETE", error, request);
  }
}
