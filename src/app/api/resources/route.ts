import { NextResponse } from "next/server";
import { ResourceService } from "@/lib/services/ResourceService";
import {
  verifyRequestAuth,
  denyIfSinEscrituraRecursos,
  withOrganizationId,
} from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import { orgPersonalId } from "@/types/organizacion";
import type { Resource } from "@/types/apu";
import { validarEntradaRecurso } from "@/lib/domain/apu/validarEntradaApu";
import { respuestaErrorInterno, respuestaErrorSolicitud } from "@/lib/api/respuestaError";
import { soloCamposPermitidos } from "@/lib/api/listaBlanca";
import { CAMPOS_EDITABLES_RECURSO } from "@/lib/domain/apu/camposEditables";

const resourceService = new ResourceService();

/** Payload aceptado del cliente para crear un recurso — nunca incluye id/organizationId/codigo/activo. */
type NuevoRecursoPayload = Omit<
  Resource,
  "id" | "organizationId" | "codigo" | "activo"
>;

export async function GET(req: Request) {
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const invitado = denyIfAnonimo(auth.payload);
  if (invitado) return invitado;

  const ip = getClientIp(req);
  const rl = await checkRateLimit(
    `resources:${auth.uid}:${ip}`,
    RATE_LIMIT_CONFIGS.DEFAULT,
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes." },
      { status: 429 },
    );
  }

  // organizationId real desde el claim (un invitado tiene org ≠ org_{uid}); fallback legacy.
  const organizationId = auth.organizationId ?? orgPersonalId(auth.uid);

  try {
    const url = new URL(req.url);
    const status =
      url.searchParams.get("status") === "inactive" ? "inactive" : "active";

    const resources: Resource[] =
      status === "inactive"
        ? await resourceService.listInactiveResources(organizationId)
        : await resourceService.listActiveResources(organizationId);

    return NextResponse.json(resources);
  } catch (error: unknown) {
    return respuestaErrorInterno("api/resources GET", error, "No se pudieron cargar los recursos.");
  }
}

export async function POST(req: Request) {
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const invitado = denyIfAnonimo(auth.payload);
  if (invitado) return invitado;

  const forbidden = denyIfSinEscrituraRecursos(auth);
  if (forbidden) return forbidden;

  const ip = getClientIp(req);
  const rl = await checkRateLimit(
    `resources:${auth.uid}:${ip}`,
    RATE_LIMIT_CONFIGS.DEFAULT,
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes." },
      { status: 429 },
    );
  }

  // organizationId real desde el claim — nunca se confía en el campo enviado por el cliente.
  const organizationId = auth.organizationId ?? orgPersonalId(auth.uid);

  try {
    const recibido = await req.json();
    const validacion = validarEntradaRecurso(recibido);
    if (!validacion.ok) {
      return NextResponse.json({ error: validacion.error }, { status: 400 });
    }
    // Lista blanca, como en PUT: nada más del cliente llega a la base.
    const body = soloCamposPermitidos(recibido, CAMPOS_EDITABLES_RECURSO) as NuevoRecursoPayload;

    // withOrganizationId() descarta cualquier `tenantId`/`organizationId` que
    // venga del body y estampa el organizationId resuelto server-side. Esto es
    // lo que corrige el bug de runtime: antes se guardaba `tenantId`, y
    // ResourceService/ResourceRepository leen `organizationId` (quedaba undefined).
    const resourceData = withOrganizationId(
      { ...body, id: crypto.randomUUID() },
      organizationId,
    );

    const newResource = await resourceService.createResource(resourceData);
    return NextResponse.json(newResource, { status: 201 });
  } catch (error: unknown) {
    return respuestaErrorSolicitud("api/resources POST", error, "No se pudo crear el recurso.");
  }
}
