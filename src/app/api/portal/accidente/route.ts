/**
 * GET /api/portal/accidente
 *
 * Qué organismo administra el seguro de accidentes (Ley 16.744) de la empresa
 * del trabajador, para la pantalla «En caso de accidente».
 *
 * El organismo de la EMPRESA (`organizaciones/{id}.organismoLey16744`) manda.
 * Solo si la empresa no lo informó se usa el de la ficha del trabajador
 * (`trabajadores/{id}.mutual`), marcado `origen: "ficha"` para que la pantalla
 * pida confirmarlo: esa ficha puede traer un valor por defecto y mandar a
 * alguien a la mutual equivocada en una emergencia es peor que decir «no sé».
 *
 * Los teléfonos NO salen de aquí: viven en `@/lib/portal/organismos`, con su
 * fuente oficial, y la pantalla los toma de ese módulo.
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { organismoDeLaEmpresa } from "@/lib/portal/organismos";
import { json } from "@/lib/portal/perfil/respuesta";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  try {
    const [trabajador, org] = await Promise.all([
      liquidacionAdminRepository.getTrabajador(sesion.trabajadorId, sesion.organizationId),
      liquidacionAdminRepository.getOrganizacionCompleta(sesion.organizationId),
    ]);

    return json({
      ok: true,
      empresa: { nombre: org?.razonSocial || org?.nombre || "Tu empresa" },
      organismo: organismoDeLaEmpresa(org?.organismoLey16744, trabajador?.mutual),
    });
  } catch (error) {
    console.error("[api/portal/accidente GET] Error:", error);
    return json({ error: "No pudimos cargar los datos de tu mutual." }, 500);
  }
}
