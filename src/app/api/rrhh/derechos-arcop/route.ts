/**
 * GET /api/rrhh/derechos-arcop
 *
 * Lista, para el panel de RRHH, las solicitudes de Rectificación, Cancelación y
 * Oposición de la organización con el plazo ya calculado (`calcularPlazoArcop`)
 * — mismo motor que usa el trabajador en `/api/portal/derechos-arcop`, para que
 * ambos lados vean exactamente los mismos días restantes.
 *
 * Ordenadas por urgencia (vencido → por vencer → ok, y dentro de cada grupo
 * por menos días restantes primero): es un panel de "qué atender ahora", no
 * un historial cronológico.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { adminDb } from "@/lib/firebaseAdmin";
import {
  calcularPlazoArcop,
  describirPlazoArcop,
  LABEL_DERECHO,
  type DerechoArcop,
  type EstadoSolicitudArcop,
  type SeveridadPlazoArcop,
} from "@/lib/domain/legal/derechosArcop";
import type { RolObrasPro } from "@/types/core";

export const runtime = "nodejs";

const COLECCION = "solicitudes_arcop";

/**
 * Quién puede ver y resolver estas solicitudes.
 *
 * Deliberadamente MÁS angosto que `ROLES_NOMINA`: decidir si se corrige o
 * cesa un tratamiento de datos personales es una decisión de RRHH/dirección,
 * no un cálculo contable — CONTADOR queda fuera a propósito, a diferencia de
 * las rutas de liquidaciones donde sí participa.
 */
const ROLES_ARCOP: RolObrasPro[] = ["SUPER_ADMIN", "ADMIN", "RRHH"];

const ORDEN_SEVERIDAD: Record<SeveridadPlazoArcop, number> = {
  vencido: 0,
  por_vencer: 1,
  ok: 2,
};

function comoFecha(valor: unknown): Date | null {
  const conToDate = valor as { toDate?: () => Date } | undefined;
  return typeof conToDate?.toDate === "function" ? conToDate.toDate() : null;
}

export async function GET(request: NextRequest) {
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
    const snap = await adminDb()
      .collection(COLECCION)
      .where("organizationId", "==", sesion.organizationId)
      .get();

    const hoy = new Date();
    const solicitudes = snap.docs.map((doc) => {
      const d = doc.data();
      const derecho = d.derecho as DerechoArcop;
      const estado = d.estado as EstadoSolicitudArcop;
      const fechaSolicitud = comoFecha(d.creadoEn) ?? hoy;
      const plazo = calcularPlazoArcop(fechaSolicitud, derecho, estado, hoy);
      return {
        id: doc.id,
        trabajadorId: d.trabajadorId as string,
        trabajadorNombre: (d.trabajadorNombre as string) ?? "",
        trabajadorRut: (d.trabajadorRut as string) ?? "",
        derecho,
        derechoLabel: LABEL_DERECHO[derecho],
        detalle: d.detalle as string,
        campoObjetado: (d.campoObjetado as string | null) ?? null,
        estado,
        respuesta: (d.respuesta as string | null) ?? null,
        fechaSolicitud: fechaSolicitud.toISOString(),
        fechaLimite: plazo.fechaLimite.toISOString(),
        diasRestantes: plazo.diasRestantes,
        severidad: plazo.severidad,
        plazoTexto: describirPlazoArcop(plazo),
        puedeProrrogarse: plazo.puedeProrrogarse,
      };
    });

    solicitudes.sort((a, b) => {
      const porSeveridad =
        ORDEN_SEVERIDAD[a.severidad] - ORDEN_SEVERIDAD[b.severidad];
      if (porSeveridad !== 0) return porSeveridad;
      return a.diasRestantes - b.diasRestantes;
    });

    return NextResponse.json({ ok: true, solicitudes });
  } catch (error) {
    console.error("[api/rrhh/derechos-arcop GET] Error:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar las solicitudes." },
      { status: 500 },
    );
  }
}
