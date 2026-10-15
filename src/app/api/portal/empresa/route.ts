/**
 * GET /api/portal/empresa
 *
 * Datos de la empresa del trabajador para «Mi empresa»: quién es, dónde está,
 * cómo contactar a Recursos Humanos y qué organismos la atienden (mutual y caja
 * de compensación). La organización sale de la sesión, nunca del cliente.
 *
 * Se enumeran los campos uno por uno: el documento `organizaciones/{id}` trae
 * también datos que el trabajador no necesita (integraciones, plan, logo en
 * base64 de hasta 350 mil caracteres, representante legal con RUT…).
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { CAJAS_COMPENSACION } from "@/lib/domain/hr/parametrosLiquidacion";
import { ORGANISMOS, claveOrganismo } from "@/lib/portal/organismos";
import { json } from "@/lib/portal/perfil/respuesta";

export const runtime = "nodejs";

function texto(valor: unknown): string | null {
  return typeof valor === "string" && valor.trim() ? valor.trim() : null;
}

/** Solo http(s): el sitio web lo escribe la empresa y se muestra como enlace. */
function sitioWeb(valor: unknown): string | null {
  const t = texto(valor);
  if (!t) return null;
  const conEsquema = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(conEsquema);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  try {
    const org = await liquidacionAdminRepository.getOrganizacionCompleta(sesion.organizationId);
    if (!org) return json({ error: "No encontramos los datos de tu empresa." }, 404);

    const o = org as unknown as Record<string, unknown>;
    const claveOrg = claveOrganismo(o.organismoLey16744);
    const caja = CAJAS_COMPENSACION.find((c) => c.valor === texto(o.cajaCompensacion));
    const domicilio = [texto(o.direccion), texto(o.comuna), texto(o.region)].filter(Boolean).join(", ");

    return json({
      ok: true,
      empresa: {
        nombre: texto(o.razonSocial) ?? texto(o.nombre) ?? "Tu empresa",
        rut: texto(o.rut),
        giro: texto(o.giro),
        domicilio: domicilio || null,
        telefono: texto(o.telefono),
        email: texto(o.email),
        sitioWeb: sitioWeb(o.website),
        // Mismo campo al que llegan las solicitudes de Derechos ARCOP.
        emailRrhh: texto(o.emailRrhh),
        organismo: claveOrg ? { clave: claveOrg, sigla: ORGANISMOS[claveOrg].sigla, nombre: ORGANISMOS[claveOrg].nombre } : null,
        cajaCompensacion: caja ? caja.etiqueta : null,
      },
    });
  } catch (error) {
    console.error("[api/portal/empresa GET] Error:", error);
    return json({ error: "No se pudieron cargar los datos de tu empresa." }, 500);
  }
}
