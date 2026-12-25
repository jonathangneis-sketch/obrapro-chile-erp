/**
 * ObraPro Chile — Correos de recordatorio de vencimiento del plan.
 *
 * Privacidad: el asunto y el cuerpo NO llevan nombre de la empresa, de la
 * persona, correo ni RUT. Solo el plan, las fechas y el enlace a Facturación
 * (se entra con sesión). Un correo por destinatario.
 */
import { escapeHtml as esc } from "@/lib/utils/escapeHtml";
import { formatFechaConOpciones } from "@/lib/formato";
import { enviarEmail, type ResultadoEmail } from "./enviarEmail";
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
      return `Tu plan <strong>${esc(p.planNombre)}</strong> vence el <strong>${esc(vence)}</strong>. El pago es mensual y se renueva manualmente: para no perder las funciones del plan, renuévalo desde Facturación antes de esa fecha. Si ya pagaste por adelantado, no pierdes ningún día.`;
    case "vence":
      return `Tu plan <strong>${esc(p.planNombre)}</strong> venció el <strong>${esc(vence)}</strong>.${p.graciaHasta ? ` Mantienes el plan hasta el <strong>${esc(fechaLarga(p.graciaHasta))}</strong>; después tu cuenta pasará al plan Gratuito.` : " Tu cuenta pasó al plan Gratuito."} Renueva desde Facturación para no perder las funciones.`;
    case "corte":
      return `Tu plan <strong>${esc(p.planNombre)}</strong> venció el <strong>${esc(vence)}</strong> y tu cuenta pasó al plan Gratuito. Tus datos y proyectos se conservan; puedes verlos y exportarlos, pero no crear proyectos por encima del límite del plan Gratuito. Renueva desde Facturación cuando quieras.`;
  }
}

export function htmlAvisoSuscripcion(p: AvisoSuscripcionParams): string {
  return `<!DOCTYPE html>
<html lang="es"><body style="margin:0;padding:24px;background:#F3F4F6;font-family:Arial,sans-serif;">
<div style="max-width:560px;margin:0 auto;background:#fff;padding:24px;">
  <h2 style="margin:0 0 12px;font-size:18px;color:#111827;">${esc(asuntoAvisoSuscripcion(p.tramo, p.planNombre))}</h2>
  <p style="margin:0 0 16px;font-size:14px;color:#374151;line-height:1.6;">${cuerpoAviso(p)}</p>
  <p style="margin:0 0 8px;"><a href="${esc(p.enlaceFacturacion)}" style="display:inline-block;padding:12px 24px;background:#050505;color:#fff;text-decoration:none;font-size:14px;font-weight:700;">Ir a Facturación</a></p>
  <p style="margin:16px 0 0;font-size:11px;color:#6B7280;">Recibes este correo por ser administrador de tu organización en ObraPro. ¿Dudas? Escribe a soporte@obrapro.cl.</p>
</div></body></html>`;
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
    },
  );
}
