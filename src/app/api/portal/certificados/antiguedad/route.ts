/**
 * GET /api/portal/certificados/antiguedad
 *
 * Certificado de antigüedad laboral del trabajador autenticado, en PDF y con el
 * logo y los datos de su empresa. Es el mismo documento que emite el panel de
 * RR.HH. (`CertificadoAntiguedadPdf`); se arma en el servidor con la ficha del
 * trabajador de la sesión. No recibe parámetros: nada que el cliente pueda
 * cambiar para certificar a otra persona.
 *
 * Solo para quien sigue vinculado: el texto dice «se desempeña» y sería falso en
 * un contrato terminado.
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { ESTADOS_CON_VINCULO } from "@/lib/portal/documentos/certificados";
import { aIso } from "@/lib/portal/documentos/fechasApi";
import { json, respuestaPdf } from "@/lib/portal/documentos/respuesta";
import { generarCertificadoAntiguedad } from "@/lib/services/pdf/certificadoPortalPdfService";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Armar un PDF cuesta: se limita por trabajador. */
const LIMITE_CERTIFICADO = { maxRequests: 10, windowMs: 60_000 };

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  const limite = await checkRateLimit(`certificado-portal:${sesion.uid}`, LIMITE_CERTIFICADO);
  if (!limite.allowed) return json({ error: "Pediste muchos certificados seguidos. Espera un minuto." }, 429);

  try {
    const [trabajador, organizacion] = await Promise.all([
      liquidacionAdminRepository.getTrabajador(sesion.trabajadorId, sesion.organizationId),
      liquidacionAdminRepository.getOrganizacionCompleta(sesion.organizationId),
    ]);
    if (!trabajador) return json({ error: "No encontramos tu ficha. Habla con Recursos Humanos." }, 404);

    if (!ESTADOS_CON_VINCULO.includes(String(trabajador.estado))) {
      return json(
        { error: "Tu contrato ya terminó. Este certificado es para quienes siguen trabajando en la empresa: pídele a Recursos Humanos un certificado de término de relación laboral." },
        409,
      );
    }
    if (!aIso(trabajador.fechaIngreso)) {
      return json({ error: "Tu ficha no tiene fecha de ingreso. Pídele a Recursos Humanos que la complete." }, 409);
    }

    const buffer = await generarCertificadoAntiguedad({
      organizacion: (organizacion as unknown as Record<string, unknown> | null) ?? null,
      trabajador,
    });
    return respuestaPdf(buffer, "Certificado_de_antiguedad.pdf");
  } catch (error) {
    console.error("[api/portal/certificados/antiguedad] Error:", error);
    return json({ error: "No se pudo generar el certificado. Inténtalo de nuevo." }, 500);
  }
}
