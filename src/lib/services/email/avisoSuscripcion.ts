/**
 * ObraPro Chile — Correos de recordatorio de vencimiento del plan.
 *
 * Privacidad: el asunto y el cuerpo NO llevan nombre de la empresa, de la
 * persona, correo ni RUT. Solo el plan, las fechas y el enlace a Facturación
 * (se entra con sesión). Un correo por destinatario.
 */
import { renderCorreo } from "./plantillaCorreo";
import { formatFechaConOpciones } from "@/lib/formato";
import { enviarEmail, type ResultadoEmail } from "./enviarEmail";
import { claveDelDia } from "./transporteResend";
import type { TramoAviso } from "@/lib/billing/vigencia";

export interface AvisoSuscripcionParams {
  destinatario: string;
  organizationId: string;
  tramo: TramoAviso;
  planNombre: string;
  /** ISO de `venceEn`. */
  venceEn: string;
  /** ISO del fin de la gracia (solo tramos "vence"). */
  graciaHasta?: string | null;
  /** URL absoluta de la pantalla de facturación. */
  enlaceFacturacion: string;
}

const fechaLarga = (iso: string) =>
  formatFechaConOpciones(iso, { day: "numeric", month: "long", year: "numeric" });

export function asuntoAvisoSuscripcion(tramo: TramoAviso, planNombre: string): string {
  switch (tramo) {
    case "7d":
      return `Tu plan ObraPro ${planNombre} vence en 7 días`;
    case "3d":
      return `Tu plan ObraPro ${planNombre} vence en 3 días`;
    case "1d":
      return `Tu plan ObraPro ${planNombre} vence mañana`;
    case "vence":
      return `Tu plan ObraPro ${planNombre} venció: renuévalo`;
    case "corte":
      return `Tu cuenta ObraPro pasó al plan Gratuito`;
  }
}

function cuerpoAviso(p: AvisoSuscripcionParams): string {
  const vence = fechaLarga(p.venceEn);
  switch (p.tramo) {
    case "7d":
    case "3d":
    case "1d":
      return `Tu plan **${p.planNombre}** vence el **${vence}**. El pago es mensual y se renueva manualmente: para no perder las funciones del plan, renuévalo desde Facturación antes de esa fecha. Si ya pagaste por adelantado, no pierdes ningún día.`;
    case "vence":
      return `Tu plan **${p.planNombre}** venció el **${vence}**.${p.graciaHasta ? ` Mantienes el plan hasta el **${fechaLarga(p.graciaHasta)}**; después tu cuenta pasará al plan Gratuito.` : " Tu cuenta pasó al plan Gratuito."} Renueva desde Facturación para no perder las funciones.`;
    case "corte":
      return `Tu plan **${p.planNombre}** venció el **${vence}** y tu cuenta pasó al plan Gratuito. Tus datos y proyectos se conservan; puedes verlos y exportarlos, pero no crear proyectos por encima del límite del plan Gratuito. Renueva desde Facturación cuando quieras.`;
  }
}

export function htmlAvisoSuscripcion(p: AvisoSuscripcionParams): string {
  const critico = p.tramo === "vence" || p.tramo === "corte";
  return renderCorreo({
    categoria: "Tu suscripción",
    tono: critico ? "critico" : "aviso",
    titulo: asuntoAvisoSuscripcion(p.tramo, p.planNombre),
    parrafos: [cuerpoAviso(p)],
    boton: { texto: "Ir a Facturación", url: p.enlaceFacturacion },
    nota: "Recibes este correo por ser administrador de tu organización en ObraPro. ¿Dudas? Escribe a soporte@obrapro.cl.",
    preheader: asuntoAvisoSuscripcion(p.tramo, p.planNombre),
  }).html;
}

export async function enviarAvisoSuscripcion(p: AvisoSuscripcionParams): Promise<ResultadoEmail> {
  return enviarEmail(
    p.destinatario,
    asuntoAvisoSuscripcion(p.tramo, p.planNombre),
    htmlAvisoSuscripcion(p),
    "suscripciones",
    {
      evento: "suscripcion_vencimiento",
      destinatarioTipo: "usuario",
      organizationId: p.organizationId,
      claveIdempotencia: claveDelDia("suscripcion", p.organizationId, p.tramo, p.destinatario),
    },
  );
}
