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
 *
 * Las fechas (`emitidaEn`, `firmadaEn`) salen siempre como texto ISO o `null`:
 * la pantalla las muestra con `@/lib/portal/fechas`.
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { aIso } from "@/lib/portal/documentos/fechasApi";
import { json } from "@/lib/portal/documentos/respuesta";

export const runtime = "nodejs";

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Bonos, anticipos y demás líneas guardadas: solo el nombre y el monto. */
function items(v: unknown): { concepto: string; monto: number }[] {
  if (!Array.isArray(v)) return [];
  return v.map((i: { concepto?: unknown; monto?: unknown }) => ({
    concepto: typeof i?.concepto === "string" && i.concepto.trim() ? i.concepto.trim() : "Otro concepto",
    monto: num(i?.monto),
  }));
}

/** AFP y salud llegan como objeto; en liquidaciones antiguas pueden faltar. */
function descuento(v: unknown): { porcentaje: number; monto: number; institucion: string | null } {
  const o = (v ?? {}) as { porcentaje?: unknown; monto?: unknown; institucion?: unknown };
  return {
    porcentaje: num(o.porcentaje),
    monto: num(o.monto),
    institucion: typeof o.institucion === "string" && o.institucion.trim() ? o.institucion.trim() : null,
  };
}

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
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
        alcanceLiquido: num(l.alcanceLiquido),
        totalHaberes: num(l.totalHaberes),
        totalDescuentos: num(l.totalDescuentos),
        totalImponible: num(l.totalImponible),
        totalNoImponible: num(l.totalNoImponible),
        sueldoBase: num(l.sueldoBase),
        horasExtrasMonto: num(l.horasExtrasMonto),
        gratificacionLegal: num(l.gratificacionLegal),
        asignacionMovilizacion: num(l.asignacionMovilizacion),
        asignacionColacion: num(l.asignacionColacion),
        viaticos: num(l.viaticos),
        itemsHaberesImponibles: items(l.itemsHaberesImponibles),
        itemsHaberesNoImponibles: items(l.itemsHaberesNoImponibles),
        itemsDescuentosAdicionales: items(l.itemsDescuentosAdicionales),
        descuentoAFP: descuento(l.descuentoAFP),
        descuentoSalud: descuento(l.descuentoSalud),
        descuentoSeguroCesantia: num(l.descuentoSeguroCesantia),
        impuestoUnico: num(l.impuestoUnico),
        otrosDescuentos: num(l.otrosDescuentos),
        emitidaEn: aIso(l.emitidaEn),
        firmadaEn: aIso(l.firmadaEn),
        // Se informa SI hay PDF, no dónde está: la ruta de Storage es un detalle
        // de infraestructura y el archivo se sirve por /pdf con autenticación.
        tienePdf: Boolean(l.pdfStoragePath),
        contenidoHash: l.contenidoHash ?? null,
      }));

    return json({ ok: true, liquidaciones: visibles });
  } catch (error) {
    console.error("[api/portal/liquidaciones] Error:", error);
    return json({ error: "No se pudieron cargar tus liquidaciones." }, 500);
  }
}
