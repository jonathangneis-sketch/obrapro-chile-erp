/**
 * GET /api/portal/certificados
 *
 * Qué certificados puede pedir el trabajador autenticado y con qué datos:
 *  - antigüedad laboral: disponible mientras siga vinculado a la empresa y la
 *    ficha tenga fecha de ingreso;
 *  - cotizaciones previsionales: los periodos (`yyyy-mm`) con liquidación
 *    emitida, de los que sale el rango que puede elegir.
 *
 * Solo lee la ficha y las liquidaciones del trabajador de la sesión. Los PDF se
 * piden a `/antiguedad` y `/cotizaciones`.
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { antiguedadTexto, ESTADOS_CON_VINCULO } from "@/lib/portal/documentos/certificados";
import { aIso } from "@/lib/portal/documentos/fechasApi";
import { periodosOrdenados } from "@/lib/portal/documentos/modelo";
import { json } from "@/lib/portal/documentos/respuesta";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  try {
    const [trabajador, liquidaciones] = await Promise.all([
      liquidacionAdminRepository.getTrabajador(sesion.trabajadorId, sesion.organizationId),
      liquidacionAdminRepository.listLiquidacionesPorTrabajador(sesion.organizationId, sesion.trabajadorId),
    ]);
    if (!trabajador) return json({ error: "No encontramos tu ficha. Habla con Recursos Humanos." }, 404);

    const fechaIngreso = aIso(trabajador.fechaIngreso);
    const vinculado = ESTADOS_CON_VINCULO.includes(String(trabajador.estado));
    let motivo: string | null = null;
    if (!vinculado) {
      motivo = "Tu contrato ya terminó. Este certificado es para quienes siguen trabajando en la empresa: pídele a Recursos Humanos un certificado de término de relación laboral.";
    } else if (!fechaIngreso) {
      motivo = "Tu ficha no tiene fecha de ingreso. Pídele a Recursos Humanos que la complete.";
    }

    return json({
      ok: true,
      antiguedad: {
        disponible: motivo === null,
        motivo,
        fechaIngreso,
        antiguedad: fechaIngreso ? antiguedadTexto(fechaIngreso) : null,
      },
      cotizaciones: {
        periodos: periodosOrdenados(liquidaciones.filter((l) => l.estado !== "borrador").map((l) => l.periodo)),
      },
    });
  } catch (error) {
    console.error("[api/portal/certificados] Error:", error);
    return json({ error: "No se pudieron cargar tus certificados." }, 500);
  }
}
