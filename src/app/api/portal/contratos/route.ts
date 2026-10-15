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
 *
 * Las fechas salen siempre como texto ISO o `null` (en Firestore son
 * `Timestamp`, que viajaban como `{ _seconds }` y se veían «Invalid Date»).
 * El PDF se pide a `/api/portal/contratos/[id]/pdf`; aquí solo se informa si hay.
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { documentosLaboralesAdminRepository } from "@/lib/repositories/DocumentosLaboralesAdminRepository";
import { aIso } from "@/lib/portal/documentos/fechasApi";
import { tieneCopiaDigital, tipoContratoTexto } from "@/lib/portal/documentos/modelo";
import { json } from "@/lib/portal/documentos/respuesta";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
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
        tipoContratoTexto: tipoContratoTexto(c.tipoContrato),
        cargo: c.cargo,
        proyectoNombre: c.proyectoNombre ?? null,
        sueldoBase: c.sueldoBase,
        bonoColacion: c.bonoColacion ?? 0,
        bonoMovilizacion: c.bonoMovilizacion ?? 0,
        viaticos: c.viaticos ?? 0,
        clausulas: c.clausulas ?? null,
        fechaInicio: aIso(c.fechaInicio),
        fechaTermino: aIso(c.fechaTermino),
        estadoContrato: c.estadoContrato,
        firmado: Boolean(c.firmado || c.firmadaEn),
        firmadaEn: aIso(c.firmadaEn),
        tienePdf: tieneCopiaDigital(c),
      }));

    return json({ ok: true, contratos: visibles });
  } catch (error) {
    console.error("[api/portal/contratos] Error:", error);
    return json({ error: "No se pudieron cargar tus contratos." }, 500);
  }
}
