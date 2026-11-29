/**
 * PATCH /api/rrhh/derechos-arcop/[id]
 *
 * Responde, rechaza o prorroga UNA solicitud ARCOP (Rectificación, Cancelación
 * u Oposición).
 *
 * El sistema nunca decide por su cuenta (ver `derechosArcop.ts`): esta ruta
 * solo registra la decisión que ya tomó el Responsable del Tratamiento y
 * avisa al trabajador. No hay una acción "corregir el dato automáticamente" —
 * si RRHH acoge la rectificación, la corrección de la ficha se hace donde
 * siempre se ha hecho (`/dashboard/rrhh/trabajadores/[id]`); y si acoge una
 * cancelación, el borrado de lo que ya no sea necesario también es manual, con
 * el fundamento de lo que se conserva escrito en la respuesta. Esta ruta deja
 * constancia de que se resolvió y por qué.
 *
 * Body:
 *   { "accion": "responder" | "rechazar", "respuesta": string }
 *   { "accion": "prorrogar" }
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { getClientIp } from "@/lib/infrastructure/rateLimiter";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import {
  calcularPlazoArcop,
  LABEL_DERECHO,
  type DerechoArcop,
  type EstadoSolicitudArcop,
} from "@/lib/domain/legal/derechosArcop";
import { notificarSolicitudArcopResuelta } from "@/lib/services/email/rrhhNotificaciones";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";
import type { RolObrasPro } from "@/types/core";

export const runtime = "nodejs";

const COLECCION = "solicitudes_arcop";
const ROLES_ARCOP: RolObrasPro[] = ["SUPER_ADMIN", "ADMIN", "RRHH"];

function comoFecha(valor: unknown): Date | null {
  const conToDate = valor as { toDate?: () => Date } | undefined;
  return typeof conToDate?.toDate === "function" ? conToDate.toDate() : null;
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!id) {
    return NextResponse.json(
      { error: "Falta el id de la solicitud." },
      { status: 400 },
    );
  }

  const auth = await verificarSesionStaff(request, ROLES_ARCOP);
  if (!auth.ok)
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const accesoModulo = await verificarModuloDelPlan(
    sesion.organizationId,
    "rrhh",
  );
  if (!accesoModulo.ok) {
    return NextResponse.json(
      { error: accesoModulo.error },
      { status: accesoModulo.status },
    );
  }

  try {
    // Body que no es JSON (o `null`) → "Acción no reconocida" (400), no 500.
    const body = ((await request.json().catch(() => null)) ?? {}) as {
      accion?: unknown;
      [k: string]: unknown;
    };
    const accion = body.accion as string;
    if (!["responder", "rechazar", "prorrogar"].includes(accion)) {
      return NextResponse.json(
        { error: "Acción no reconocida." },
        { status: 400 },
      );
    }

    const db = adminDb();
    const ref = db.collection(COLECCION).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json(
        { error: "Solicitud no encontrada." },
        { status: 404 },
      );
    }
    const data = snap.data()!;

    // Nunca confiar en que el id solo alcanza: se verifica que la solicitud
    // sea de ESTA organización antes de tocarla — mismo criterio que
    // `LiquidacionAdminRepository.actualizarTrabajador`.
    if (data.organizationId !== sesion.organizationId) {
      return NextResponse.json(
        { error: "Solicitud no encontrada." },
        { status: 404 },
      );
    }

    const derecho = data.derecho as DerechoArcop;
    const estadoActual = data.estado as EstadoSolicitudArcop;
    const fechaSolicitud = comoFecha(data.creadoEn) ?? new Date();
    const plazoActual = calcularPlazoArcop(
      fechaSolicitud,
      derecho,
      estadoActual,
      new Date(),
    );

    if (accion === "prorrogar") {
      if (!plazoActual.puedeProrrogarse) {
        return NextResponse.json(
          {
            error:
              "Esta solicitud ya no se puede prorrogar (vencida, cerrada, o ya prorrogada una vez).",
          },
          { status: 400 },
        );
      }
      // Transacción: dos clics simultáneos no deben prorrogar dos veces, ni
      // prorrogar una solicitud que otro usuario acaba de cerrar.
      const prorrogada = await db.runTransaction(async (tx) => {
        const fresca = await tx.get(ref);
        const estadoFresco = fresca.data()?.estado as
          EstadoSolicitudArcop | undefined;
        if (estadoFresco !== "pendiente") return false;
        tx.update(ref, {
          estado: "prorrogada",
          prorrogadaEn: FieldValue.serverTimestamp(),
        });
        return true;
      });
      if (!prorrogada) {
        return NextResponse.json(
          {
            error:
              "La solicitud cambió de estado mientras la editabas. Recarga la lista.",
          },
          { status: 409 },
        );
      }
      await registrarAuditoria({
        organizationId: sesion.organizationId,
        entidad: "solicitud_arcop",
        entidadId: id,
        accion: "prorrogada",
        realizadoPor: sesion.uid,
        rolUsuario: sesion.rolAplicacion,
        valorNuevo: { estado: "prorrogada" },
        motivo: "Solicitud ARCOP prorrogada por 30 días corridos",
        ipCliente: getClientIp(request),
      });
      return NextResponse.json({ ok: true, estado: "prorrogada" });
    }

    // responder | rechazar
    if (plazoActual.cerrado) {
      return NextResponse.json(
        { error: "Esta solicitud ya fue resuelta." },
        { status: 400 },
      );
    }

    const respuesta =
      typeof body.respuesta === "string" ? body.respuesta.trim() : "";
    if (respuesta.length < 5) {
      return NextResponse.json(
        {
          error:
            "Escribe una respuesta para el trabajador antes de cerrar la solicitud.",
        },
        { status: 400 },
      );
    }

    const nuevoEstado: EstadoSolicitudArcop =
      accion === "responder" ? "respondida" : "rechazada";
    const resuelta = await db.runTransaction(async (tx) => {
      const fresca = await tx.get(ref);
      const estadoFresco = fresca.data()?.estado as
        EstadoSolicitudArcop | undefined;
      if (estadoFresco === "respondida" || estadoFresco === "rechazada")
        return false;
      tx.update(ref, {
        estado: nuevoEstado,
        respuesta,
        respondidoPorEmail: sesion.email ?? null,
        respondidoEn: FieldValue.serverTimestamp(),
      });
      return true;
    });
    if (!resuelta) {
      return NextResponse.json(
        { error: "Esta solicitud ya fue resuelta." },
        { status: 409 },
      );
    }

    await registrarAuditoria({
      organizationId: sesion.organizationId,
      entidad: "solicitud_arcop",
      entidadId: id,
      accion: nuevoEstado,
      realizadoPor: sesion.uid,
      rolUsuario: sesion.rolAplicacion,
      valorNuevo: { estado: nuevoEstado, respuesta },
      motivo:
        accion === "responder"
          ? "Solicitud ARCOP acogida"
          : "Solicitud ARCOP rechazada",
      ipCliente: getClientIp(request),
    });

    // Aviso al trabajador — best-effort: el registro YA quedó guardado, así
    // que un correo que falla no debe dar a entender que la respuesta no se
    // guardó. Mismo orden de fallback que `/api/rrhh/vacaciones/[id]/aprobar`.
    let notificado = false;
    try {
      const trabajadorSnap = await db
        .collection("trabajadores")
        .doc(data.trabajadorId as string)
        .get();
      const trabajadorData = trabajadorSnap.data();
      const correo =
        trabajadorData?.portalEmail ??
        trabajadorData?.emailPersonal ??
        trabajadorData?.emailEmpresa ??
        null;

      if (correo) {
        const appOrigin = resolverAppOrigin(request);
        const envio = await notificarSolicitudArcopResuelta({
          destinatario: correo,
          nombreTrabajador: (data.trabajadorNombre as string) ?? "trabajador/a",
          derechoLabel: LABEL_DERECHO[derecho],
          acogida: accion === "responder",
          respuesta,
          portalUrl: `${appOrigin}/portal/derechos-arcop`,
        });
        notificado = envio.ok;
        if (!envio.ok) {
          console.error(
            `[api/rrhh/derechos-arcop/${id}] Falló el envío del correo:`,
            envio.error,
          );
        }
      } else {
        console.warn(
          `[api/rrhh/derechos-arcop/${id}] trabajador ${data.trabajadorId} sin correo registrado — no se notificó.`,
        );
      }
    } catch (err) {
      console.error(
        `[api/rrhh/derechos-arcop/${id}] Error notificando al trabajador:`,
        err,
      );
    }

    return NextResponse.json({ ok: true, estado: nuevoEstado, notificado });
  } catch (error) {
    console.error(`[api/rrhh/derechos-arcop/${id} PATCH] Error:`, error);
    return NextResponse.json(
      { error: "No se pudo actualizar la solicitud." },
      { status: 500 },
    );
  }
}
