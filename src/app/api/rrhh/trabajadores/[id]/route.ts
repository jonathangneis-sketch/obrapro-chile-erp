/**
 * PATCH /api/rrhh/trabajadores/[id] — corrige datos de un trabajador.
 *
 * ── Por qué existe ──────────────────────────────────────────────────────
 * Hasta ahora un trabajador se podía CREAR pero nunca EDITAR: la ficha
 * (`dashboard/rrhh/trabajadores/[id]`) es de solo lectura —no tiene un solo
 * `<input>`— y no existía ningún endpoint de actualización. Un RUT mal
 * tecleado, un sueldo base equivocado, una AFP errada o un traslado de obra
 * quedaban así para siempre.
 *
 * La capa de datos y las Firestore Rules ya lo permitían; faltaban las dos
 * capas de arriba. Esta es la de servidor.
 *
 * ── Decisiones ──────────────────────────────────────────────────────────
 * 1. Admin SDK, no SDK cliente. En un route handler el SDK cliente sale sin
 *    autenticar (ver `NominaAdminRepository` para el detalle del bug).
 *
 * 2. La lista blanca de campos y las validaciones viven en
 *    `@/lib/domain/rrhh/edicionTrabajador`, con tests. Un `route.ts` de Next
 *    solo puede exportar métodos HTTP, así que la lógica no se puede probar
 *    desde aquí.
 *
 * 3. Queda registro de auditoría con valor anterior y nuevo. Esto es lo que
 *    hace que valga la pena mover la escritura al servidor: hoy crear un
 *    trabajador o cerrar la nómina ocurre en el navegador y no deja rastro de
 *    quién lo hizo (limitación documentada en `auditLogService.ts`).
 *
 * 4. `organizationId` sale del token, nunca del body ni de la URL.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";
import {
  filtrarCamposEditables,
  prepararCambiosParaGuardar,
  validarCambiosTrabajador,
} from "@/lib/domain/rrhh/edicionTrabajador";

export const runtime = "nodejs";

const LIMITE_EDICION = { maxRequests: 30, windowMs: 60_000 };

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  // Candado de PLAN, no de rol: el rol ya se validó arriba. Son dos preguntas
  // distintas ("¿puedes tú?" vs "¿lo contrató tu empresa?") y por eso esto
  // responde 402 y no 403. Ver src/lib/auth/moduloGuard.ts.
  const accesoModulo = await verificarModuloDelPlan(sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json(
      { error: accesoModulo.error },
      { status: accesoModulo.status },
    );
  }

  const limite = await checkRateLimit(`editar-trabajador:${sesion.uid}`, LIMITE_EDICION);
  if (!limite.allowed) {
    return NextResponse.json(
      { error: "Demasiados cambios seguidos. Espera un momento." },
      { status: 429 },
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const cambios = filtrarCamposEditables(body);

    if (Object.keys(cambios).length === 0) {
      return NextResponse.json(
        { error: "No enviaste ningún campo que se pueda editar." },
        { status: 400 },
      );
    }

    const problema = validarCambiosTrabajador(cambios);
    if (problema) return NextResponse.json({ error: problema }, { status: 400 });

    // Se lee ANTES de escribir por dos motivos: confirmar que la ficha existe y
    // pertenece a esta organización, y guardar el valor anterior en la
    // auditoría — un cambio sin "de qué a qué" no sirve para reconstruir nada.
    const anterior = await liquidacionAdminRepository.getTrabajador(id, sesion.organizationId);
    if (!anterior) {
      return NextResponse.json({ error: "No encontramos ese trabajador." }, { status: 404 });
    }

    const actualizado = await liquidacionAdminRepository.actualizarTrabajador(
      id,
      sesion.organizationId,
      // Fechas como fecha (Timestamp), no como texto: ver prepararCambiosParaGuardar.
      prepararCambiosParaGuardar(cambios),
    );
    if (!actualizado) {
      return NextResponse.json({ error: "No se pudo guardar el cambio." }, { status: 409 });
    }

    const anteriorRegistro = anterior as unknown as Record<string, unknown>;
    await registrarAuditoria({
      organizationId: sesion.organizationId,
      entidad: "trabajador",
      entidadId: id,
      accion: "datos_actualizados",
      realizadoPor: sesion.uid,
      rolUsuario: sesion.rolAplicacion,
      // Solo los campos tocados, no la ficha entera: la bitácora debe permitir
      // leer qué cambió sin tener que diferenciar dos documentos completos.
      valorAnterior: Object.fromEntries(
        Object.keys(cambios).map((k) => [k, anteriorRegistro[k] ?? null]),
      ),
      valorNuevo: cambios,
      ipCliente: getClientIp(request),
    });

    return NextResponse.json({ ok: true, camposActualizados: Object.keys(cambios) });
  } catch (error) {
    console.error("[api/rrhh/trabajadores/[id] PATCH] Error:", error);
    return NextResponse.json({ error: "No se pudo actualizar el trabajador." }, { status: 500 });
  }
}
