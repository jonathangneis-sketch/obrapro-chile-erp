/**
 * GET /api/portal/liquidaciones
 *
 * Devuelve las liquidaciones DEL TRABAJADOR AUTENTICADO. El `trabajadorId`
 * sale del custom claim del token, nunca de la query string: si viniera del
 * cliente, cambiar un número en la URL mostraría el sueldo de un compañero.
 *
 * Los borradores se excluyen: una liquidación en borrador es trabajo interno de
 * RRHH que aún puede cambiar. Mostrarla generaría reclamos por cifras que
 * todavía no son definitivas.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  try {
    const todas = await liquidacionAdminRepository.listLiquidacionesPorTrabajador(
      sesion.organizationId,
      sesion.trabajadorId,
    );

    const visibles = todas
      .filter((l) => l.estado !== "borrador")
      .map((l) => ({
        id: l.id,
        periodo: l.periodo,
        estado: l.estado,
        alcanceLiquido: l.alcanceLiquido,
        totalHaberes: l.totalHaberes,
        totalDescuentos: l.totalDescuentos,
        totalImponible: l.totalImponible,
        totalNoImponible: l.totalNoImponible,
        sueldoBase: l.sueldoBase,
        horasExtrasMonto: l.horasExtrasMonto,
        gratificacionLegal: l.gratificacionLegal,
        asignacionMovilizacion: l.asignacionMovilizacion,
        asignacionColacion: l.asignacionColacion,
        viaticos: l.viaticos ?? 0,
        descuentoAFP: l.descuentoAFP,
        descuentoSalud: l.descuentoSalud,
        descuentoSeguroCesantia: l.descuentoSeguroCesantia,
        impuestoUnico: l.impuestoUnico ?? 0,
        otrosDescuentos: l.otrosDescuentos ?? 0,
        emitidaEn: l.emitidaEn ?? null,
        firmadaEn: l.firmadaEn ?? null,
        // Se informa SI hay PDF, no dónde está: la ruta de Storage es un detalle
        // de infraestructura y el archivo se sirve por /pdf con autenticación.
        tienePdf: Boolean(l.pdfStoragePath),
        contenidoHash: l.contenidoHash ?? null,
      }));

    return NextResponse.json({ ok: true, liquidaciones: visibles });
  } catch (error) {
    console.error("[api/portal/liquidaciones] Error:", error);
    return NextResponse.json({ error: "No se pudieron cargar tus liquidaciones." }, { status: 500 });
  }
}
