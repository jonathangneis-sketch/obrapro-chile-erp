/**
 * OBRAPRO CHILE — Aviso a RRHH de una denuncia Ley Karin.
 *
 * La Ley Karin (Ley 21.643) obliga a la empresa a adoptar de inmediato las
 * medidas de resguardo y, dentro de 3 días desde la denuncia, a investigar o
 * derivarla a la Inspección del Trabajo (el texto oficial no precisa si son
 * días hábiles o corridos: plazo no verificado; este correo no lo afirma). Si
 * la denuncia entra por el portal y nadie recibe el aviso, ese plazo corre en
 * silencio: el trabajador creyó que había denunciado y la empresa no se
 * enteró hasta que la registró.
 *
 * Por eso el aviso se manda en el mismo instante en que se guarda la
 * denuncia, no en un resumen posterior. Si el correo falla, la denuncia YA
 * quedó registrada y el panel de RRHH la muestra igual: el aviso es una ayuda,
 * no la condición para que el hecho quede registrado.
 */
import { escapeHtml as esc } from "@/lib/utils/escapeHtml";
import { enviarEmail, type ResultadoEmail } from "./enviarEmail";

export interface NotificacionDenunciaKarinParams {
  destinatario: string;
  empresaNombre: string;
  /** Tipo de denuncia, ya traducido: acoso laboral, acoso sexual, violencia en el trabajo. */
  tipoLabel: string;
  /** Código de seguimiento que recibe el denunciante (KARIN-AAAA-XXXXX). */
  tokenSeguimiento: string;
  /** Descripción del hecho, recortada. */
  descripcion: string;
  /** El denunciante pidió que su identidad no se comunique a RRHH. */
  anonima: boolean;
  /** Fecha en texto legible. */
  fecha: string;
  /** Enlace al panel de RRHH. */
  panelUrl: string;
}

const ETIQUETAS_TIPO: Record<string, string> = {
  acoso_laboral: "Acoso laboral",
  acoso_sexual: "Acoso sexual",
  violencia_trabajo: "Violencia en el trabajo",
};

/** Traduce el tipo técnico a texto que RRHH entiende de una vistazo. */
export function etiquetaTipoDenuncia(tipo: string): string {
  return ETIQUETAS_TIPO[tipo] ?? "Denuncia Ley Karin";
}

// Todo texto interpolado pasa por `esc`: la descripción la escribe el denunciante
// y el nombre de la empresa sale de la ficha de la organización. El `href` del
// panel lleva una URL que arma el servidor y no se escapa.
function htmlDenunciaKarin({
  empresaNombre,
  tipoLabel,
  tokenSeguimiento,
  descripcion,
  anonima,
  fecha,
  panelUrl,
}: NotificacionDenunciaKarinParams): string {
  // Primero se recorta y después se escapa: al revés se podría cortar una
  // entidad a la mitad (`&am`).
  const resumen = esc(descripcion.slice(0, 1200));
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"/><title>Denuncia Ley Karin - ObraPro</title></head>
<body style="margin:0;padding:0;background:#F4F6F9;font-family:'Inter',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F9;padding:40px 0;">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08);">
      <tr><td style="background:#7F1D1D;padding:28px 36px;">
        <span style="font-size:20px;font-weight:700;color:#fff;">ObraPro</span>
        <span style="font-size:12px;color:#FCA5A5;margin-left:8px;">Alerta Ley Karin</span>
      </td></tr>
      <tr><td style="padding:36px;">
        <p style="margin:0 0 8px;font-size:13px;color:#6B7280;text-transform:uppercase;letter-spacing:.8px;font-weight:600;">Denuncia recibida</p>
        <h1 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#111827;">${esc(tipoLabel)}</h1>
        <p style="margin:0 0 16px;font-size:14px;color:#4B5563;line-height:1.6;">Se recibió una denuncia en el portal del trabajador de <strong>${esc(empresaNombre)}</strong>. La Ley Karin (Ley 21.643) exige adoptar medidas de resguardo de inmediato y, dentro de 3 días, investigar o derivar la denuncia a la Inspección del Trabajo.</p>
        <div style="background:#FEF2F2;border:1px solid #EF4444;border-radius:8px;padding:16px;margin-bottom:24px;">
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="font-size:13px;color:#991B1B;font-weight:600;">Fecha:</td><td style="font-size:13px;color:#7F1D1D;text-align:right;font-weight:700;">${esc(fecha)}</td></tr>
            <tr><td style="font-size:13px;color:#991B1B;font-weight:600;padding-top:8px;">Identidad del denunciante:</td><td style="font-size:13px;color:#7F1D1D;text-align:right;font-weight:700;padding-top:8px;">${anonima ? "Pidió que su identidad no se comunique (anónimo)" : "Identificado en el portal"}</td></tr>
            <tr><td style="font-size:13px;color:#991B1B;font-weight:600;padding-top:8px;">Código de seguimiento:</td><td style="font-size:13px;color:#7F1D1D;text-align:right;font-weight:700;padding-top:8px;">${esc(tokenSeguimiento)}</td></tr>
          </table>
        </div>
        <p style="margin:0 0 8px;font-size:13px;color:#6B7280;font-weight:600;">Descripción de los hechos</p>
        <div style="background:#F9FAFB;border:1px solid #E5E7EB;border-radius:8px;padding:16px;margin-bottom:24px;">
          <p style="margin:0;font-size:13px;color:#374151;line-height:1.6;white-space:pre-wrap;">${resumen}</p>
        </div>
        <table cellpadding="0" cellspacing="0"><tr><td style="border-radius:8px;background:#7F1D1D;">
          <a href="${panelUrl}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#fff;text-decoration:none;">Abrir el panel de denuncias</a>
        </td></tr></table>
      </td></tr>
      <tr><td style="background:#F9FAFB;border-top:1px solid #E5E7EB;padding:20px 36px;">
        <p style="margin:0;font-size:11px;color:#9CA3AF;">ObraPro Chile · Sistema de Recursos Humanos</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

/**
 * Avisa al responsable de RRHH que hay una denuncia nueva.
 *
 * Se dispara desde `POST /api/portal/ley-karin` en el mismo instante en que
 * la denuncia queda registrada.
 */
export async function notificarDenunciaKarinRecibida(
  params: NotificacionDenunciaKarinParams,
): Promise<ResultadoEmail> {
  return enviarEmail(
    params.destinatario,
    `Denuncia Ley Karin recibida - ${params.empresaNombre}`,
    htmlDenunciaKarin(params),
    "leyKarinEmail",
  );
}
