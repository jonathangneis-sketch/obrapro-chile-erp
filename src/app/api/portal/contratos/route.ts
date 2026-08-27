/**
 * GET /api/portal/contratos
 *
 * Devuelve los contratos DEL TRABAJADOR AUTENTICADO. Mismo criterio que
 * `/api/portal/liquidaciones`: el `trabajadorId` sale del custom claim del
 * token, nunca de la query string.
 *
 * Los contratos en "borrador" se excluyen: son trabajo interno de RRHH que
 * todavía puede cambiar (mismo motivo por el que las liquidaciones en
 * borrador tampoco se muestran).
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { documentosLaboralesAdminRepository } from "@/lib/repositories/DocumentosLaboralesAdminRepository";

export const runtime = "nodejs";

function comoFechaIso(valor: unknown): string | null {
  if (!valor) return null;
  const conToDate = valor as { toDate?: () => Date };
  if (typeof conToDate?.toDate === "function") return conToDate.toDate().toISOString();
  if (typeof valor === "string") return valor;
  return null;
}

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  try {
    const todos = await documentosLaboralesAdminRepository.listContratosPorTrabajador(
      sesion.organizationId,
      sesion.trabajadorId,
    );

    const visibles = todos
      .filter((c) => c.estadoContrato !== "borrador")
      .map((c) => ({
        id: c.id,
        tipoContrato: c.tipoContrato,
        cargo: c.cargo,
        proyectoNombre: c.proyectoNombre ?? null,
        sueldoBase: c.sueldoBase,
        bonoColacion: c.bonoColacion ?? 0,
        bonoMovilizacion: c.bonoMovilizacion ?? 0,
        viaticos: c.viaticos ?? 0,
        clausulas: c.clausulas ?? null,
        fechaInicio: comoFechaIso(c.fechaInicio),
        fechaTermino: comoFechaIso(c.fechaTermino),
        estadoContrato: c.estadoContrato,
        firmado: Boolean(c.firmado || c.firmadaEn),
        firmadaEn: c.firmadaEn ?? null,
      }));

    return NextResponse.json({ ok: true, contratos: visibles });
  } catch (error) {
    console.error("[api/portal/contratos] Error:", error);
    return NextResponse.json({ error: "No se pudieron cargar tus contratos." }, { status: 500 });
  }
}
