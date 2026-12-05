/**
 * ObraPro Chile — Aviso de que un automatismo falló.
 *
 * ── Por qué existe (18-nov-2026) ────────────────────────────────────────────
 * De los cinco cron del sistema, solo el de parámetros legales avisaba cuando
 * fallaba; los otros cuatro escribían en el log y se iban. En el plan actual de
 * Vercel el log dura 1 hora, así que una tarea programada podía estar caída
 * días sin que nadie se enterara. Pasó: el 13-nov-2026 el cron de Previred se
 * cortó por el límite de 60 s y nadie lo supo hasta revisar los errores de
 * ejecución cinco días después.
 *
 * Esta función es el único lugar que sabe avisar: deja una alerta en
 * `alertas_sistema` (UNA por origen —y `claveExtra` si se pasa— y por día, para no inundar) y, si está
 * configurado `ALERTAS_EMAIL`, manda el correo.
 *
 * ── Nunca estorba ───────────────────────────────────────────────────────────
 * No lanza nunca y no depende de que haya base de datos: sin credenciales de
 * Admin SDK (local, pruebas) deja el aviso en el log y sigue. El mensaje de
 * `console.error` se escribe SIEMPRE y primero: es lo único que queda si todo
 * lo demás falla.
 */
import { hayCredencialesAdmin } from "@/lib/infrastructure/credencialesAdmin";
import { crearAlertaSistema } from "@/lib/services/parametrosLegalesAdminService";
import { escapeHtml } from "@/lib/utils/escapeHtml";
import {
  EVENTO_AVISO_SISTEMA,
  enviarPorResend,
  remitente,
} from "@/lib/services/email/transporteResend";

export interface Falla {
  /** Qué automatismo falló: "previred", "licitaciones", "correo", … */
  origen: string;
  titulo: string;
  detalle: string[];
  gravedad?: "aviso" | "critica";
  /** Enlace o fuente para revisar, se agrega al pie del correo. */
  fuente?: string;
  /**
   * Discriminador opcional (organización, código de denuncia…) para que dos
   * casos distintos del mismo origen el mismo día no se tapen entre sí. Sin
   * él, el aviso sigue siendo uno por origen y por día.
   */
  claveExtra?: string;
}

export interface ResultadoAviso {
  /** `true` si es el primer aviso de ese origen en el día. */
  alertaNueva: boolean;
  correoEnviado: boolean;
}

export async function avisarFalla(
  falla: Falla,
  ahoraISO = new Date().toISOString(),
): Promise<ResultadoAviso> {
  console.error(`[${falla.origen}] ${falla.titulo}: ${falla.detalle.join(" · ")}`);

  let alertaNueva = true;
  if (hayCredencialesAdmin()) {
    try {
      alertaNueva = await crearAlertaSistema(
        {
          origen: falla.origen,
          gravedad: falla.gravedad ?? "critica",
          titulo: falla.titulo,
          detalle: falla.detalle,
        },
        ahoraISO,
        ...(falla.claveExtra ? [falla.claveExtra] : []),
      );
    } catch (e) {
      // Si no se pudo registrar, el correo igual sale: vale más un aviso
      // repetido que ninguno.
      console.error(`[${falla.origen}] no se pudo registrar la alerta`, e);
    }
  }

  const destino = process.env.ALERTAS_EMAIL;
  if (!alertaNueva || !destino) {
    return { alertaNueva, correoEnviado: false };
  }

  const items = falla.detalle.map((d) => `<li>${escapeHtml(d)}</li>`).join("");
  const pie = falla.fuente
    ? `<p>Fuente: ${escapeHtml(falla.fuente)}</p>`
    : "";
  const resultado = await enviarPorResend(
    {
      from: remitente(),
      to: destino,
      subject: `ObraPro: ${falla.titulo}`,
      html: `<p>${escapeHtml(falla.titulo)}</p><ul>${items}</ul>${pie}`,
      text: [falla.titulo, "", ...falla.detalle.map((d) => `- ${d}`)].join("\n"),
    },
    {
      etiqueta: `aviso:${falla.origen}`,
      evento: EVENTO_AVISO_SISTEMA,
      destinatarioTipo: "sistema",
    },
  );
  return { alertaNueva, correoEnviado: resultado.ok };
}
