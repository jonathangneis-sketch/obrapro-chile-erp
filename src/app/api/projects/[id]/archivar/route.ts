import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { denyIfReadOnly } from "@/lib/auth/apiAuth";
import { comprobarLimiteProyectos } from "@/lib/services/limiteProyectos";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import {
  ESTADO_ARCHIVADO,
  ESTADO_REABIERTO_POR_DEFECTO,
  estadoConsumeCupo,
} from "@/lib/domain/proyectos/cupoProyectos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/projects/[id]/archivar
 *
 * Archiva o reabre un proyecto de la organización de la sesión.
 * Body: { accion: "archivar" | "reabrir" }
 *
 *  - archivar: guarda el estado actual en `estadoAntesDeArchivar` y deja el
 *    proyecto en HISTORICO. Un proyecto archivado no consume cupo del plan.
 *  - reabrir: vuelve al estado previo (o ACTIVO). Como vuelve a ocupar un
 *    lugar, se comprueba el cupo igual que al crear: sin lugar responde 403
 *    con `upgrade: true` y el mismo mensaje del límite.
 *
 * Solo gerencia (SUPER_ADMIN, ADMIN, GERENTE_PROYECTO) y nunca un lector.
 * Escribe con Admin SDK porque `proyectos` se gestiona desde el servidor.
 */
const ROLES_QUE_ARCHIVAN = ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO"] as const;

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const ses = await verificarSesionStaff(request, ROLES_QUE_ARCHIVAN);
  if (!ses.ok) return NextResponse.json({ error: ses.error }, { status: ses.status });
  const { uid, organizationId, role, rolAplicacion } = ses.sesion;

  const soloLectura = denyIfReadOnly(role);
  if (soloLectura) return soloLectura;

  const { id } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const accion = (body && typeof body === "object" ? (body as { accion?: unknown }).accion : undefined) ?? null;
  if (accion !== "archivar" && accion !== "reabrir") {
    return NextResponse.json({ error: "Indica la acción: archivar o reabrir." }, { status: 400 });
  }

  try {
    const ref = adminDb().collection("proyectos").doc(id);
    const snap = await ref.get();
    const actual = snap.exists ? (snap.data() as Record<string, unknown>) : null;
    if (!actual || actual.organizationId !== organizationId) {
      return NextResponse.json({ error: "Proyecto no encontrado." }, { status: 404 });
    }

    const consumeCupo = estadoConsumeCupo(actual.estado, actual.fase);
    const ahora = new Date().toISOString();
    let estadoNuevo: string;
    let cambios: Record<string, unknown>;

    if (accion === "archivar") {
      if (actual.estado === ESTADO_ARCHIVADO) {
        return NextResponse.json({ ok: true, estado: ESTADO_ARCHIVADO, sinCambios: true });
      }
      estadoNuevo = ESTADO_ARCHIVADO;
      cambios = {
        estado: ESTADO_ARCHIVADO,
        // Solo se recuerda un estado "vivo": al reabrir vuelve donde estaba.
        ...(consumeCupo && typeof actual.estado === "string" ? { estadoAntesDeArchivar: actual.estado } : {}),
        archivadoPor: uid,
        archivadoEn: ahora,
        actualizadoEn: ahora,
      };
    } else {
      if (consumeCupo) {
        return NextResponse.json({ ok: true, estado: actual.estado ?? null, sinCambios: true });
      }
      // Reabrir vuelve a ocupar un lugar del plan: mismo control que al crear.
      const limite = await comprobarLimiteProyectos(organizationId);
      if (!limite.ok) {
        return NextResponse.json({ error: limite.error, upgrade: limite.upgrade }, { status: 403 });
      }
      const previo = actual.estadoAntesDeArchivar;
      estadoNuevo =
        typeof previo === "string" && estadoConsumeCupo(previo) ? previo : ESTADO_REABIERTO_POR_DEFECTO;
      cambios = { estado: estadoNuevo, reabiertoPor: uid, reabiertoEn: ahora, actualizadoEn: ahora };
    }

    await ref.update(cambios);
    await registrarAuditoria({
      organizationId,
      entidad: "proyecto",
      entidadId: id,
      accion: accion === "archivar" ? "archivado" : "reabierto",
      realizadoPor: uid,
      rolUsuario: rolAplicacion,
      valorAnterior: { estado: actual.estado ?? null },
      valorNuevo: { estado: estadoNuevo },
    });

    return NextResponse.json({ ok: true, estado: estadoNuevo });
  } catch (e) {
    console.error("[api/projects/archivar] POST", e);
    return NextResponse.json(
      { error: "No se pudo cambiar el estado del proyecto. Intenta nuevamente." },
      { status: 500 },
    );
  }
}
