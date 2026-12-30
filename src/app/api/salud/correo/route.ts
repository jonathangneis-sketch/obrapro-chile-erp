/**
 * GET /api/salud/correo — ¿está funcionando el correo del sistema?
 *
 * Solo SUPER_ADMIN y ADMIN de la organización. Responde, sin exponer ningún
 * secreto:
 *  - por dónde sale el correo: SMTP (si está configurado), Resend o ninguno;
 *  - si hay clave de Resend (sí/no, nunca la clave);
 *  - el remitente configurado y si es el de PRUEBAS de Resend
 *    (`onboarding@resend.dev`), que solo entrega al correo de la cuenta;
 *  - si el dominio del remitente está verificado en Resend (cuando la clave
 *    permite consultarlo);
 *  - si hay a quién avisar las fallas (`ALERTAS_EMAIL`, sí/no);
 *  - el resumen de la bitácora `correos_salientes` de los últimos 7 días,
 *    acotado a la organización de quien pregunta;
 *  - `problemas`: la lista en castellano de lo que hay que arreglar, en orden.
 *
 * Por qué existe (18-nov-2026): el remitente de producción resultó ser el de
 * pruebas, así que ningún trabajador ni usuario distinto del dueño de la cuenta
 * de Resend recibía correos (liquidaciones, invitaciones, recuperación de
 * clave), y nada en el sistema lo decía.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { resumenCorreos } from "@/lib/services/email/bitacoraCorreos";
import {
  dominioDelRemitente,
  estadoDominiosResend,
  remitente,
  remitenteEsDePrueba,
} from "@/lib/services/email/transporteResend";
import { configSmtp, remitenteSmtp } from "@/lib/services/email/transporteSmtp";
import { esOperadorPlataforma } from "@/lib/auth/operadorPlataforma";

/** Motivos que el cliente puede resolver por su cuenta; el resto se informa como genérico. */
const MOTIVOS_VISIBLES_CLIENTE = new Set(["destinatario_invalido"]);

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ROLES = ["SUPER_ADMIN", "ADMIN"] as const;
const SIETE_DIAS_MS = 7 * 24 * 60 * 60 * 1000;

export async function GET(req: NextRequest) {
  const ses = await verificarSesionStaff(req, ROLES);
  if (!ses.ok) {
    return NextResponse.json({ error: ses.error }, { status: ses.status });
  }

  const clave = process.env.RESEND_API_KEY;
  const smtp = configSmtp();
  // Con SMTP configurado, todo correo sale por SMTP (ver transporteResend.ts).
  const proveedor: "smtp" | "resend" | "ninguno" = smtp
    ? "smtp"
    : Boolean(clave) && clave !== "PENDIENTE"
      ? "resend"
      : "ninguno";
  const clavePresente = proveedor !== "ninguno";
  const desde = smtp ? remitenteSmtp(remitente(), smtp.direccion) : remitente();
  const dePrueba = proveedor === "resend" && remitenteEsDePrueba(desde);
  const dominio = dominioDelRemitente(desde);
  const alertasEmailConfigurado = Boolean(process.env.ALERTAS_EMAIL);

  // Es la pantalla que dice si el correo funciona: si ella misma falla (Resend
  // no responde, la bitácora no se puede leer) no debe dar un 500 mudo.
  let dominios: Awaited<ReturnType<typeof estadoDominiosResend>> | null;
  let bitacora: Awaited<ReturnType<typeof resumenCorreos>>;
  try {
    [dominios, bitacora] = await Promise.all([
      proveedor === "resend" ? estadoDominiosResend() : Promise.resolve(null),
      resumenCorreos(new Date(Date.now() - SIETE_DIAS_MS).toISOString(), ses.sesion.organizationId),
    ]);
  } catch (error) {
    console.error("[salud/correo] No se pudo revisar el estado del correo:", error);
    return NextResponse.json(
      { error: "No se pudo revisar el estado del correo. Intenta de nuevo en unos minutos." },
      { status: 500 },
    );
  }

  const dominioRegistrado =
    dominio && dominios?.consultado
      ? dominios.dominios.find((d) => d.nombre.toLowerCase() === dominio) ?? null
      : null;
  const dominioVerificado = dominioRegistrado ? dominioRegistrado.estado === "verified" : null;

  const problemas: string[] = [];
  if (!clavePresente) {
    problemas.push(
      "No hay proveedor de correo: falta RESEND_API_KEY (o SMTP_HOST, SMTP_USER y SMTP_PASS) en Vercel. No sale ningún correo.",
    );
  }
  if (dePrueba) {
    problemas.push(
      "El remitente es el de pruebas de Resend (onboarding@resend.dev): solo le llegan correos al dueño de la cuenta de Resend. " +
        "Verifica un dominio propio en resend.com/domains y cambia RESEND_FROM_EMAIL a una dirección de ese dominio, " +
        "o configura un correo de Gmail por SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS), que no requiere dominio.",
    );
  } else if (dominios?.consultado && dominio && !dominioRegistrado) {
    problemas.push(`El dominio del remitente (${dominio}) no está agregado en la cuenta de Resend.`);
  } else if (dominioVerificado === false) {
    problemas.push(
      `El dominio del remitente (${dominio}) está en Resend pero aún no verificado (estado: ${dominioRegistrado?.estado}). Revisa los registros DNS.`,
    );
  }
  if (!alertasEmailConfigurado) {
    problemas.push("Falta ALERTAS_EMAIL: si algo falla, nadie recibe el aviso.");
  }
  if (bitacora.porEstado.fallido > 0) {
    problemas.push(`${bitacora.porEstado.fallido} correo(s) de tu organización no salieron en los últimos 7 días.`);
  }

  /**
   * Vista del cliente (dic-2026). SUPER_ADMIN y ADMIN son roles de la empresa
   * cliente, y esta pantalla les mostraba la configuración interna de la
   * plataforma (variables de Vercel, dominio de Resend, el texto crudo del
   * error del proveedor y cuántos correos mandó el sistema a otras empresas).
   * Ahora eso lo ve solo el operador (`esOperadorPlataforma`); el cliente ve
   * si sus correos salen y qué puede hacer él.
   */
  if (!(await esOperadorPlataforma(ses.sesion))) {
    const problemasCliente: string[] = [];
    if (!clavePresente || dePrueba || dominioVerificado === false || (dominios?.consultado && dominio && !dominioRegistrado)) {
      problemasCliente.push(
        "Por ahora algunos correos automáticos de OBRA PRO pueden no llegar a todos los destinatarios. El equipo de OBRA PRO ya fue avisado y los avisos siguen apareciendo en la campana del panel.",
      );
    }
    if (bitacora.porEstado.fallido > 0) {
      problemasCliente.push(`${bitacora.porEstado.fallido} correo(s) de tu empresa no salieron en los últimos 7 días.`);
    }
    const fallo = bitacora.ultimoFallo;
    return NextResponse.json({
      ok: problemasCliente.length === 0,
      revisadoEn: new Date().toISOString(),
      vista: "cliente",
      configuracion: null,
      bitacora: {
        total: bitacora.total,
        porEstado: bitacora.porEstado,
        disponible: bitacora.disponible,
        sinOrganizacion: 0,
        sinOrganizacionFallidos: 0,
        ultimoFallo: fallo
          ? {
              evento: fallo.evento,
              asunto: fallo.asunto,
              motivo: fallo.motivo && MOTIVOS_VISIBLES_CLIENTE.has(fallo.motivo) ? fallo.motivo : null,
              error: null,
              cuando: fallo.cuando,
            }
          : null,
      },
      problemas: problemasCliente,
    });
  }

  return NextResponse.json({
    ok: problemas.length === 0,
    revisadoEn: new Date().toISOString(),
    vista: "operador",
    configuracion: {
      proveedor,
      clavePresente,
      remitente: desde,
      remitenteDePrueba: dePrueba,
      dominio,
      dominioVerificado,
      dominiosConsultados: dominios?.consultado ?? false,
      alertasEmailConfigurado,
    },
    bitacora,
    problemas,
  });
}
