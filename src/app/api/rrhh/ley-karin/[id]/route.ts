/**
 * PATCH /api/rrhh/ley-karin/[id]
 *
 * Instruye una denuncia: cambia su estado dentro del procedimiento de la Ley
 * 21.643 y registra medidas de resguardo / resolución. Misma regla de acceso
 * que `updateEstadoDenunciaAction` (solo SUPER_ADMIN, ADMIN, RRHH) y la misma
 * traducción a estado público. Deja constancia en la bitácora de auditoría.
 *
 * Body: { estado, medidasResguardo?, resolucion? }
 */
import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { adminDb } from "@/lib/firebaseAdmin";
import { esEstadoDenunciaKarin, estadoPublicoKarin } from "@/lib/domain/hr/plazosLeyKarin";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { getClientIp } from "@/lib/infrastructure/rateLimiter";
import type { RolObrasPro } from "@/types/core";

export const runtime = "nodejs";

const ROLES_INSTRUCTORES_KARIN: RolObrasPro[] = ["SUPER_ADMIN", "ADMIN", "RRHH"];

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!id) return NextResponse.json({ error: "Falta el id de la denuncia." }, { status: 400 });

  const auth = await verificarSesionStaff(request, ROLES_INSTRUCTORES_KARIN);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const accesoModulo = await verificarModuloDelPlan(sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }

  try {
    // Body que no es JSON → cae en la validación de estado (400), no en el 500.
    const body = ((await request.json().catch(() => null)) ?? {}) as {
      estado?: unknown;
      medidasResguardo?: unknown;
      resolucion?: unknown;
    };
    if (!esEstadoDenunciaKarin(body.estado)) {
      return NextResponse.json({ error: "Estado de denuncia inválido." }, { status: 400 });
    }
    const estado = body.estado;
    const medidas = typeof body.medidasResguardo === "string" ? body.medidasResguardo.trim().slice(0, 4000) : "";
    const resolucion = typeof body.resolucion === "string" ? body.resolucion.trim().slice(0, 4000) : "";

    const ref = adminDb().collection("denuncias_karin").doc(id);
    const snap = await ref.get();
    // Anti-IDOR: la denuncia debe ser de la organización del instructor.
    const orgDenuncia = (snap.data()?.organizacionId ?? snap.data()?.organizationId) as string | undefined;
    if (!snap.exists || orgDenuncia !== sesion.organizationId) {
      return NextResponse.json({ error: "Denuncia no encontrada." }, { status: 404 });
    }
    const previo = snap.data()!;
    if (previo.estado === "resuelta") {
      return NextResponse.json({ error: "La denuncia ya está resuelta." }, { status: 409 });
    }
    // Pasar a "medidas de resguardo" sin registrar cuáles serían una constancia vacía.
    if (estado === "medidas_resguardo" && !medidas && !previo.medidasResguardo) {
      return NextResponse.json(
        { error: "Describe las medidas de resguardo adoptadas (Art. 211-B CT)." },
        { status: 400 },
      );
    }

    const updates: Record<string, unknown> = {
      estado,
      estadoPublico: estadoPublicoKarin(estado),
      actualizadoPor: sesion.uid,
      actualizadoEn: FieldValue.serverTimestamp(),
    };
    if (medidas) updates.medidasResguardo = medidas;
    if (estado === "resuelta") {
      updates.fechaResolucion = FieldValue.serverTimestamp();
      if (resolucion) updates.resolucion = resolucion;
    }
    await ref.update(updates);

    // Sin contenido de la denuncia en la bitácora: solo el cambio de estado.
    await registrarAuditoria({
      organizationId: sesion.organizationId,
      entidad: "denuncia_karin",
      entidadId: id,
      accion: "estado_actualizado",
      realizadoPor: sesion.uid,
      rolUsuario: sesion.rolAplicacion,
      valorAnterior: { estado: previo.estado ?? null },
      valorNuevo: { estado },
      motivo: "Instrucción de denuncia Ley 21.643",
      ipCliente: getClientIp(request),
    });

    return NextResponse.json({ ok: true, estado });
  } catch (error) {
    console.error(`[api/rrhh/ley-karin/${id} PATCH] Error:`, error);
    return NextResponse.json({ error: "No se pudo actualizar la denuncia." }, { status: 500 });
  }
}
