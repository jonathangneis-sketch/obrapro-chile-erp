/**
 * GET /api/portal/certificados/cotizaciones?desde=yyyy-mm&hasta=yyyy-mm
 *
 * Certificado de cotizaciones previsionales del trabajador autenticado, en PDF y
 * con el logo de su empresa. Suma las liquidaciones EMITIDAS del rango
 * (`resumenCotizacionesTrabajador`), nunca un cálculo con las tasas de hoy. El
 * documento dice «descontadas» y remite a las instituciones para acreditar el
 * pago (ver `CertificadosRrhhPdf`).
 *
 * Si en el rango no hay liquidaciones emitidas responde 404 con el motivo: no se
 * imprime un certificado en blanco como si acreditara algo.
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { validarRangoCotizaciones } from "@/lib/portal/documentos/certificados";
import { json, respuestaPdf } from "@/lib/portal/documentos/respuesta";
import { generarCertificadoCotizaciones } from "@/lib/services/pdf/certificadoPortalPdfService";

export const runtime = "nodejs";
export const maxDuration = 60;

const LIMITE_CERTIFICADO = { maxRequests: 10, windowMs: 60_000 };

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  const rango = validarRangoCotizaciones(
    request.nextUrl.searchParams.get("desde"),
    request.nextUrl.searchParams.get("hasta"),
  );
  if (!rango.ok) return json({ error: rango.error }, 400);

  const limite = await checkRateLimit(`certificado-portal:${sesion.uid}`, LIMITE_CERTIFICADO);
  if (!limite.allowed) return json({ error: "Pediste muchos certificados seguidos. Espera un minuto." }, 429);

  try {
    const [trabajador, organizacion, liquidaciones] = await Promise.all([
      liquidacionAdminRepository.getTrabajador(sesion.trabajadorId, sesion.organizationId),
      liquidacionAdminRepository.getOrganizacionCompleta(sesion.organizationId),
      liquidacionAdminRepository.listLiquidacionesPorTrabajador(sesion.organizationId, sesion.trabajadorId),
    ]);
    if (!trabajador) return json({ error: "No encontramos tu ficha. Habla con Recursos Humanos." }, 404);

    const { buffer } = await generarCertificadoCotizaciones({
      organizacion: (organizacion as unknown as Record<string, unknown> | null) ?? null,
      trabajador,
      liquidaciones,
      desde: rango.desde,
      hasta: rango.hasta,
    });
    if (!buffer) {
      return json({ error: "No hay liquidaciones emitidas en ese rango de meses. Elige otros meses." }, 404);
    }
    return respuestaPdf(buffer, `Certificado_de_cotizaciones_${rango.desde}_${rango.hasta}.pdf`);
  } catch (error) {
    console.error("[api/portal/certificados/cotizaciones] Error:", error);
    return json({ error: "No se pudo generar el certificado. Inténtalo de nuevo." }, 500);
  }
}
