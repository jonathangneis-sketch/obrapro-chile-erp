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
import { enviarEmail, type ResultadoEmail } from "./enviarEmail";
import { renderCorreo } from "./plantillaCorreo";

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
  // Se recorta el texto antes de armarlo; el escape lo hace la plantilla.
  const resumen = descripcion.slice(0, 1200);
  return renderCorreo({
    categoria: "Alerta Ley Karin · Denuncia recibida",
    tono: "critico",
    titulo: tipoLabel,
    parrafos: [
      `Se recibió una denuncia en el portal del trabajador de **${empresaNombre}**. La Ley Karin (Ley 21.643) exige adoptar medidas de resguardo de inmediato y, dentro de 3 días, investigar o derivar la denuncia a la Inspección del Trabajo.`,
      "**Descripción de los hechos**",
      resumen,
    ],
    filas: [
      { etiqueta: "Fecha", valor: fecha },
      {
        etiqueta: "Identidad del denunciante",
        valor: anonima ? "Pidió que su identidad no se comunique (anónimo)" : "Identificado en el portal",
      },
      { etiqueta: "Código de seguimiento", valor: tokenSeguimiento },
    ],
    boton: { texto: "Abrir el panel de denuncias", url: panelUrl },
    nota: "Información confidencial: no la reenvíes. Revisa el detalle solo en el panel, con tu sesión.",
    preheader: `Denuncia Ley Karin recibida en ${empresaNombre}`,
  }).html;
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
