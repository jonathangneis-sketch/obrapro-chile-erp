import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import {
  cambiarRutOrganizacion,
  COLECCION_RECLAMOS_RUT,
  organizacionVigente,
  registrarReclamoRut,
} from "@/lib/services/reclamoRut";
import { normalizarRut, rutCompacto } from "@/lib/rut";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import {
  badRequest,
  forbidden,
  handleApiError,
  tooManyRequests,
} from "@/lib/infrastructure/apiError";

/**
 * /api/org/rut — RUT de la empresa (30-dic-2026).
 *
 *  · PUT  { rut }  cambia el RUT respetando la unicidad de `rut_empresas`.
 *  · POST { rut }  reclama un RUT que ya tiene otra organización: queda "en
 *    revisión" y el equipo de OBRA PRO lo resuelve (ver `reclamoRut.ts`).
 *
 * ── Por qué existe ───────────────────────────────────────────────────────────
 * El Perfil de la Empresa escribía `rut` directo en Firestore desde el
 * navegador: cualquiera con rol de edición podía poner el RUT de otra empresa
 * sin pasar por la unicidad, y el reclamo del RUT anterior quedaba ocupando un
 * RUT que ya no usaba. Las reglas de Firestore ahora bloquean la clave `rut` al
 * cliente y el cambio pasa por aquí.
 *
 * Autorización: solo SUPER_ADMIN y ADMIN (rol de aplicación del token con
 * revocación y correo verificado) y tenencia owner/editor en el documento real
 * de la organización. La organización sale siempre del token.
 */
const ROLES_RUT = ["SUPER_ADMIN", "ADMIN"] as const;

type Sesion = { uid: string; organizationId: string; email?: string | null };

async function autorizar(
  request: NextRequest,
): Promise<{ ok: true; sesion: Sesion; rolTenancy: string; datos: Record<string, unknown> } | { ok: false; res: NextResponse }> {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`org-rut:${ip}`, RATE_LIMIT_CONFIGS.AUTH);
  if (!rl.allowed) return { ok: false, res: tooManyRequests(Math.ceil(rl.resetInMs / 1000)) };

  const ses = await verificarSesionStaff(request, ROLES_RUT);
  if (!ses.ok) {
    return { ok: false, res: NextResponse.json({ error: ses.error }, { status: ses.status }) };
  }
  const sesion: Sesion = ses.sesion;
  const snap = await adminDb().collection("organizaciones").doc(sesion.organizationId).get();
  if (!snap.exists) return { ok: false, res: badRequest("Organización no encontrada.") };
  const datos = (snap.data() ?? {}) as Record<string, unknown>;
  const members = (datos.members ?? {}) as Record<string, string>;
  const rolTenancy = members[sesion.uid];
  if (rolTenancy !== "owner" && rolTenancy !== "editor") {
    return { ok: false, res: forbidden("No tienes permiso para cambiar el RUT de la empresa.") };
  }
  return { ok: true, sesion, rolTenancy, datos };
}

async function leerRut(request: NextRequest): Promise<unknown> {
  try {
    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) return undefined;
    return (body as Record<string, unknown>).rut;
  } catch {
    return undefined;
  }
}

export async function PUT(request: NextRequest) {
  try {
    const a = await autorizar(request);
    if (!a.ok) return a.res;
    const rut = await leerRut(request);
    if (typeof rut !== "string") return badRequest("Falta el RUT.");

    const r = await cambiarRutOrganizacion(adminDb(), {
      organizationId: a.sesion.organizationId,
      rut,
      uid: a.sesion.uid,
    });
    if (!r.ok) {
      return NextResponse.json(
        { error: r.error, ...(r.codigo ? { codigo: r.codigo, puedeReclamar: true } : {}) },
        { status: r.status },
      );
    }
    if (!r.sinCambios) {
      await registrarAuditoria({
        organizationId: a.sesion.organizationId,
        entidad: "organizacion",
        entidadId: a.sesion.organizationId,
        accion: "rut_modificado",
        realizadoPor: a.sesion.uid,
        rolUsuario: a.rolTenancy,
        valorAnterior: { rut: typeof a.datos.rut === "string" ? a.datos.rut : null },
        valorNuevo: { rut: r.rut },
        ipCliente: getClientIp(request),
      });
    }
    return NextResponse.json({ ok: true, rut: r.rut, sinCambios: Boolean(r.sinCambios) });
  } catch (error) {
    return handleApiError("org/rut", error, request);
  }
}

export async function POST(request: NextRequest) {
  try {
    const a = await autorizar(request);
    if (!a.ok) return a.res;
    const rut = await leerRut(request);
    const canon = normalizarRut(rut);
    const compacto = rutCompacto(rut);
    if (!canon || !compacto) return badRequest("El RUT no es válido. Revisa el dígito verificador.");
    if (a.datos.tipoCuenta === "personal") {
      return badRequest("Una cuenta personal no tiene RUT de empresa.");
    }
    const verificacion = a.datos.rutVerificacion as { estado?: string } | undefined;
    if (verificacion?.estado === "en_revision") {
      return NextResponse.json(
        { error: "Ya tienes un reclamo de RUT en revisión. Te escribiremos a tu correo." },
        { status: 409 },
      );
    }

    // Solo se reclama un RUT de verdad ocupado por otra organización viva. Si
    // está libre, lo correcto es el PUT (sin revisión).
    const db = adminDb();
    const reclamo = await db.collection(COLECCION_RECLAMOS_RUT).doc(compacto).get();
    const duenio = reclamo.exists
      ? ((reclamo.data() as { organizationId?: string } | undefined)?.organizationId ?? null)
      : null;
    if (duenio === a.sesion.organizationId) {
      return NextResponse.json({ ok: true, sinCambios: true });
    }
    let ocupadoPor: string | null = null;
    if (reclamo.exists) {
      if (!duenio) {
        ocupadoPor = "desconocida";
      } else {
        const org = await db.collection("organizaciones").doc(duenio).get();
        if (org.exists && organizacionVigente(org.data() as Record<string, unknown>)) ocupadoPor = duenio;
      }
    }
    if (!ocupadoPor) {
      return NextResponse.json(
        { error: "Ese RUT está libre: guárdalo directamente en el perfil.", codigo: "RUT_LIBRE" },
        { status: 409 },
      );
    }

    const nombre =
      (typeof a.datos.razonSocial === "string" && a.datos.razonSocial) ||
      (typeof a.datos.nombre === "string" && a.datos.nombre) ||
      "Empresa";
    const reclamoId = await registrarReclamoRut(db, {
      rutCanonico: canon,
      organizacionReclamante: a.sesion.organizationId,
      nombreReclamante: nombre,
      uidReclamante: a.sesion.uid,
      emailReclamante: a.sesion.email ?? "",
      organizacionActual: ocupadoPor === "desconocida" ? null : ocupadoPor,
      ip: getClientIp(request),
    });
    return NextResponse.json({ ok: true, rutEnRevision: true, reclamoId });
  } catch (error) {
    return handleApiError("org/rut", error, request);
  }
}
