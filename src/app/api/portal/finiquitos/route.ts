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
 *
 * Las fechas salen como texto ISO o `null`. `causalTexto` trae la causal en
 * palabras (la clave «159_5» no le dice nada al trabajador).
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { documentosLaboralesAdminRepository } from "@/lib/repositories/DocumentosLaboralesAdminRepository";
import { CAUSAL_FINIQUITO_LABELS, type CausalFiniquito } from "@/lib/domain/hr/finiquitoCalculos";
import { aIso } from "@/lib/portal/documentos/fechasApi";
import { tieneCopiaDigital } from "@/lib/portal/documentos/modelo";
import { json } from "@/lib/portal/documentos/respuesta";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  try {
    const todos = await documentosLaboralesAdminRepository.listFiniquitosPorTrabajador(
      sesion.organizationId,
      sesion.trabajadorId,
    );

    const visibles = todos.map((f) => ({
      id: f.id,
      causal: f.causal,
      causalTexto: CAUSAL_FINIQUITO_LABELS[f.causal as CausalFiniquito] ?? null,
      fechaTermino: aIso(f.fechaTermino),
      indemnizacion: f.indemnizacion ?? 0,
      indemnizacionObraFaena: f.indemnizacionObraFaena ?? 0,
      feriado: f.feriado ?? 0,
      aviso: f.aviso ?? 0,
      total: f.total ?? 0,
      firmado: Boolean(f.firmado || f.firmadaEn),
      firmadaEn: aIso(f.firmadaEn),
      tienePdf: tieneCopiaDigital(f),
    }));

    return json({ ok: true, finiquitos: visibles });
  } catch (error) {
    console.error("[api/portal/finiquitos] Error:", error);
    return json({ error: "No se pudieron cargar tus finiquitos." }, 500);
  }
}
