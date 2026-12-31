import { NextResponse } from "next/server";
import { ResourceService } from "@/lib/services/ResourceService";
import { verifyRequestAuth, denyIfSinEscritura } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import { orgPersonalId } from "@/types/organizacion";
import { respuestaErrorSolicitud } from "@/lib/api/respuestaError";
import { soloCamposPermitidos } from "@/lib/api/listaBlanca";
import { validarEntradaRecurso } from "@/lib/domain/apu/validarEntradaApu";
import type { Resource } from "@/types/apu";

/**
 * Campos que el cliente puede editar en un recurso. Quedan fuera `id`,
 * `organizationId`, `codigo` (lo asigna el servidor), `activo` (solo vía
 * `action`) y `actualizadoEn`.
 */
const CAMPOS_EDITABLES_RECURSO = [
  "descripcion",
  "categoria",
  "unidad",
  "precioBase",
  "moneda",
  "codigoClasificacion",
  "proveedor",
  "observaciones",
] as const;

const resourceService = new ResourceService();

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const invitado = denyIfAnonimo(auth.payload);
  if (invitado) return invitado;
  const forbidden = denyIfSinEscritura(auth, "proyectos");
  if (forbidden) return forbidden;
  const ip = getClientIp(req);
  const rl = await checkRateLimit(
    `resources:${auth.uid}:${ip}`,
    RATE_LIMIT_CONFIGS.DEFAULT,
  );
  if (!rl.allowed)
    return NextResponse.json(
      { error: "Demasiadas solicitudes." },
      { status: 429 },
    );
  // Tenant real desde el claim (un invitado tiene org ≠ org_{uid}); fallback legacy.
  const organizationId = auth.organizationId ?? orgPersonalId(auth.uid);

  try {
    const body = await req.json();
    const { id } = await params;
    const validacion = validarEntradaRecurso(body);
    if (!validacion.ok) {
      return NextResponse.json({ error: validacion.error }, { status: 400 });
    }

    // Validación extra: asegurarse de que el recurso pertenece al tenant
    const existing = await resourceService.getResource(organizationId, id);
    if (!existing || existing.organizationId !== organizationId) {
      return NextResponse.json(
        { error: "Recurso no encontrado o no autorizado." },
        { status: 404 },
      );
    }

    if (body.action === "activate") {
      await resourceService.activateResource(organizationId, id);
    } else if (body.action === "deactivate") {
      await resourceService.deactivateResource(organizationId, id);
    } else {
      const cambios = soloCamposPermitidos(body, CAMPOS_EDITABLES_RECURSO) as Partial<Resource>;
      await resourceService.updateResource(organizationId, id, cambios);
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "";
    if (msg.startsWith("RECURSO_EN_USO:")) {
      // Regla de negocio escrita para la persona: se muestra sin el código.
      return NextResponse.json({ error: msg.replace(/^RECURSO_EN_USO:\s*/, "") }, { status: 409 });
    }
    return respuestaErrorSolicitud("api/resources/[id] PUT", error, "No se pudo actualizar el recurso.");
  }
}
