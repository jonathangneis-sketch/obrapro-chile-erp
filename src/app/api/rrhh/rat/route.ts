import { NextRequest, NextResponse } from "next/server";
import { nombreArchivoSeguro } from "@/lib/api/nombreArchivo";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import {
  handleApiError,
  badRequest,
  tooManyRequests,
} from "@/lib/infrastructure/apiError";
import type { RolObrasPro } from "@/types/core";
import {
  construirRegistroActividades,
  nombreArchivoRat,
  ratACSV,
  ratComoTexto,
  type ResponsableRat,
} from "@/lib/domain/legal/rat";

export const runtime = "nodejs";

/**
 * RAT — Registro de Actividades de Tratamiento (Ley 21.719).
 *
 * ── Por qué esta ruta es staff y no portal ──────────────────────────────────
 *
 * El RAT describe cómo trata los datos la empresa, no los datos de un
 * trabajador. Lo firma el Responsable del Tratamiento (la constructora), así
 * que solo lo exporta quien responde por ella. Un trabajador tiene su propio
 * canal —`/api/portal/mis-datos`— que le muestra lo que se guarda de él.
 *
 * Roles: SUPER_ADMIN, ADMIN y RRHH. Se excluye explícitamente a ITO y
 * CLIENTE, que pueden ver obra pero no gobierno de datos personales.
 */
const ROLES_QUE_EXPORTAN_RAT: readonly RolObrasPro[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "RRHH",
];

/** Campos que la empresa declara y que el RAT necesita. */
interface DeclaracionRat {
  domicilio?: string;
  emailContacto?: string;
  dpoNombre?: string;
  dpoEmail?: string;
}

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

/**
 * Arma el `ResponsableRat` desde el documento de organización.
 *
 * No rellena nada por defecto: si el RUT o el DPO no están, se devuelven
 * vacíos y `construirRegistroActividades` los reporta en `faltantes`.
 */
function responsableDesdeOrganizacion(
  orgId: string,
  datos: Record<string, unknown> | undefined,
): ResponsableRat {
  const d = datos ?? {};
  return {
    nombre: texto(d.razonSocial) || texto(d.nombre) || orgId,
    rut: texto(d.rut),
    domicilio: texto(d.domicilio) || null,
    emailContacto: texto(d.emailContacto) || texto(d.email) || null,
    dpoNombre: texto(d.dpoNombre) || null,
    dpoEmail: texto(d.dpoEmail) || null,
  };
}

/**
 * GET /api/rrhh/rat?formato=csv|txt|json
 *
 * Devuelve el RAT de la organización autenticada. Cada exportación queda
 * auditada: quién la pidió, cuándo y en qué formato, porque el documento
 * declara el tratamiento de datos de todos los trabajadores de la empresa.
 */
export async function GET(req: NextRequest) {
  try {
    const authResult = await verificarSesionStaff(req, ROLES_QUE_EXPORTAN_RAT);
    if (!authResult.ok) {
      return NextResponse.json(
        { error: "No autorizado" },
        { status: authResult.status },
      );
    }
    // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
    const accesoModulo = await verificarModuloDelPlan(authResult.sesion.organizationId, "rrhh");
    if (!accesoModulo.ok) {
      return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
    }
    const sesion = authResult.sesion;

    const ip = getClientIp(req);
    const limite = await checkRateLimit(
      `rat:${sesion.uid}:${ip}`,
      RATE_LIMIT_CONFIGS.DEFAULT,
    );
    if (!limite.allowed) {
      return tooManyRequests(60);
    }

    const formato = new URL(req.url).searchParams.get("formato") ?? "json";
    if (!["json", "csv", "txt"].includes(formato)) {
      return badRequest("Formato no válido. Usa json, csv o txt.");
    }

    const orgSnap = await adminDb()
      .collection("organizaciones")
      .doc(sesion.organizationId)
      .get();

    const rat = construirRegistroActividades({
      responsable: responsableDesdeOrganizacion(
        sesion.organizationId,
        orgSnap.data(),
      ),
    });

    await registrarAuditoria({
      organizationId: sesion.organizationId,
      entidad: "rat",
      entidadId: sesion.organizationId,
      accion: "rat_exportado",
      realizadoPor: sesion.uid,
      rolUsuario: sesion.rolAplicacion,
      valorNuevo: {
        formato,
        version: rat.version,
        actividades: rat.actividades.length,
        faltantes: rat.faltantes.length,
      },
      motivo: `Exportación del Registro de Actividades de Tratamiento en formato ${formato}`,
      ipCliente: ip,
    });

    if (formato === "csv") {
      return new NextResponse(ratACSV(rat), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${nombreArchivoSeguro(nombreArchivoRat(rat), "RAT.csv")}"`,
          // El RAT cambia si cambia la organización o el catálogo; nunca
          // servirlo desde caché intermedia.
          "Cache-Control": "no-store",
        },
      });
    }

    if (formato === "txt") {
      return new NextResponse(ratComoTexto(rat), {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    return NextResponse.json(
      { rat },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleApiError("rrhh/rat", error, req);
  }
}

/**
 * PATCH /api/rrhh/rat
 *
 * Guarda los datos que el RAT necesita y que la organización todavía no
 * declara: domicilio, correo de contacto y DPO.
 *
 * Sin esto, la lista de `faltantes` sería un diagnóstico sin remedio: el
 * documento diría «falta el DPO» y no habría forma de declararlo desde el
 * producto. El RAT se vuelve accionable, que es la diferencia entre un
 * reporte de cumplimiento y una pantalla que informa un problema.
 */
export async function PATCH(req: NextRequest) {
  try {
    const authResult = await verificarSesionStaff(req, ROLES_QUE_EXPORTAN_RAT);
    if (!authResult.ok) {
      return NextResponse.json(
        { error: "No autorizado" },
        { status: authResult.status },
      );
    }
    // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
    const accesoModulo = await verificarModuloDelPlan(authResult.sesion.organizationId, "rrhh");
    if (!accesoModulo.ok) {
      return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
    }
    const sesion = authResult.sesion;

    const body = (await req.json().catch(() => null)) as DeclaracionRat | null;
    if (!body || typeof body !== "object") {
      return badRequest("Cuerpo inválido.");
    }

    const actualizacion: Record<string, string | null> = {};
    const limites: Record<keyof DeclaracionRat, number> = {
      domicilio: 200,
      emailContacto: 200,
      dpoNombre: 120,
      dpoEmail: 200,
    };

    for (const campo of Object.keys(limites) as (keyof DeclaracionRat)[]) {
      if (!(campo in body)) continue;
      const valor = body[campo];
      if (valor !== null && typeof valor !== "string") {
        return badRequest(`El campo ${campo} debe ser texto.`);
      }
      const limpio = typeof valor === "string" ? valor.trim() : "";
      if (limpio.length > limites[campo]) {
        return badRequest(
          `El campo ${campo} supera el largo máximo permitido.`,
        );
      }
      actualizacion[campo] = limpio === "" ? null : limpio;
    }

    if (Object.keys(actualizacion).length === 0) {
      return badRequest("No se recibió ningún campo para guardar.");
    }

    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    for (const campo of ["emailContacto", "dpoEmail"] as const) {
      const valor = actualizacion[campo];
      if (
        typeof valor === "string" &&
        valor !== "" &&
        !emailValido.test(valor)
      ) {
        return badRequest(
          `El correo de ${campo === "dpoEmail" ? "DPO" : "contacto"} no tiene un formato válido.`,
        );
      }
    }

    const orgRef = adminDb()
      .collection("organizaciones")
      .doc(sesion.organizationId);
    const antes = await orgRef.get();
    if (!antes.exists) {
      return NextResponse.json(
        { error: "La organización no existe." },
        { status: 404 },
      );
    }
    const datosAntes = (antes.data() ?? {}) as Record<string, unknown>;

    await orgRef.update(actualizacion);

    await registrarAuditoria({
      organizationId: sesion.organizationId,
      entidad: "rat",
      entidadId: sesion.organizationId,
      accion: "rat_declaracion_actualizada",
      realizadoPor: sesion.uid,
      rolUsuario: sesion.rolAplicacion,
      valorAnterior: Object.fromEntries(
        Object.keys(actualizacion).map((k) => [k, datosAntes[k] ?? null]),
      ),
      valorNuevo: actualizacion,
      motivo: "Actualización de los datos de declaración del RAT",
      ipCliente: getClientIp(req),
    });

    return NextResponse.json({ ok: true, actualizado: actualizacion });
  } catch (error) {
    return handleApiError("rrhh/rat", error, req);
  }
}
