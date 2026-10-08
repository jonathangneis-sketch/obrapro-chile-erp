/**
 * GET /api/portal/finiquitos
 *
 * Devuelve los finiquitos DEL TRABAJADOR AUTENTICADO. Mismo criterio que
 * `/api/portal/liquidaciones` y `/api/portal/contratos`: el `trabajadorId`
 * sale del custom claim del token, nunca de la query string.
 *
 * A diferencia de los contratos, un finiquito no tiene estado "borrador":
 * se crea ya calculado (y marca al trabajador como inactivo en el mismo
 * paso — ver `RRHHDocumentosRepository.crearFiniquito`), así que todos los
 * finiquitos del trabajador son visibles.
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
    const todos = await documentosLaboralesAdminRepository.listFiniquitosPorTrabajador(
      sesion.organizationId,
      sesion.trabajadorId,
    );

    const visibles = todos.map((f) => ({
      id: f.id,
      causal: f.causal,
      fechaTermino: comoFechaIso(f.fechaTermino),
      indemnizacion: f.indemnizacion ?? 0,
      indemnizacionObraFaena: f.indemnizacionObraFaena ?? 0,
      feriado: f.feriado ?? 0,
      aviso: f.aviso ?? 0,
      total: f.total ?? 0,
      firmado: Boolean(f.firmado || f.firmadaEn),
      firmadaEn: f.firmadaEn ?? null,
    }));

    return NextResponse.json({ ok: true, finiquitos: visibles });
  } catch (error) {
    console.error("[api/portal/finiquitos] Error:", error);
    return NextResponse.json({ error: "No se pudieron cargar tus finiquitos." }, { status: 500 });
  }
}
