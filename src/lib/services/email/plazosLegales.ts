/**
 * OBRAPRO CHILE — Resumen diario de plazos legales por vencer o vencidos
 * (Ley Karin y derechos ARCOP).
 *
 * Privacidad: el correo NO lleva nombres, RUT ni descripción de los hechos.
 * Solo el código de seguimiento (o id de la solicitud), el tipo y los días que
 * restan. El detalle se ve en el panel, con sesión.
 */
import { renderCorreo } from "./plantillaCorreo";
import { enviarEmail, type ResultadoEmail } from "./enviarEmail";
import { claveDelDia } from "./transporteResend";

export interface ItemPlazoLegal {
  /** "karin" | "arcop" */
  origen: "karin" | "arcop";
  /** Código de seguimiento (Karin) o id de la solicitud (ARCOP). */
  codigo: string;
  /** Tipo ya traducido: "Acoso laboral", "Rectificación", … */
  tipo: string;
  severidad: "por_vencer" | "vencido";
  /** Texto legible del plazo: "Quedan 2 días hábiles", "Vencida hace 3 días". */
  plazoTexto: string;
}

export interface ResumenPlazosLegalesParams {
  destinatario: string;
  empresaNombre: string;
  items: ItemPlazoLegal[];
  appOrigin: string;
  organizationId: string;
}

export function htmlPlazosLegales(p: ResumenPlazosLegalesParams): string {
  const vencidos = p.items.filter((i) => i.severidad === "vencido").length;
  return renderCorreo({
    categoria: "Gestión de RR.HH.",
    etiquetaEncabezado: "Plazos legales",
    tono: vencidos > 0 ? "critico" : "aviso",
    titulo: "Plazos legales que requieren atención",
    resumen: [
      { valor: String(vencidos), etiqueta: "Vencidos", detalle: "Requieren acción inmediata", tono: vencidos > 0 ? "critico" : "neutro" },
      { valor: String(p.items.length - vencidos), etiqueta: "Por vencer", detalle: "Aún dentro del plazo", tono: "aviso" },
    ],
    parrafos: [
      `${p.empresaNombre}: hay ${p.items.length} caso(s) con plazo por vencer o vencido. Por privacidad este correo no incluye datos de las personas; revisa el detalle en el panel, con tu sesión.`,
    ],
    tabla: {
      columnas: ["Materia", "Código", "Tipo", "Estado", "Plazo"],
      filas: p.items.map((i) => [
        i.origen === "karin" ? "Ley Karin" : "Derechos ARCOP",
        i.codigo,
        i.tipo,
        {
          texto: i.severidad === "vencido" ? "VENCIDO" : "POR VENCER",
          pildora: i.severidad === "vencido" ? ("critico" as const) : ("aviso" as const),
        },
        i.plazoTexto,
      ]),
    },
    boton: { texto: "Abrir denuncias Ley Karin", url: `${p.appOrigin}/dashboard/rrhh/ley-karin` },
    enlaces: [{ texto: "Abrir derechos ARCOP", url: `${p.appOrigin}/dashboard/rrhh/derechos-arcop` }],
    nota: "Ayuda de gestión: los plazos se cuentan en días hábiles de lunes a viernes sin descontar feriados, así que pueden marcar vencido uno o dos días antes. La Dirección del Trabajo no precisa si los plazos de Ley Karin son hábiles o corridos: confírmalo antes de actuar. No sustituye el cómputo legal formal.",
    preheader: `${vencidos} vencido(s) y ${p.items.length - vencidos} por vencer`,
  }).html;
}

export async function notificarPlazosLegales(
  p: ResumenPlazosLegalesParams,
): Promise<ResultadoEmail> {
  const vencidos = p.items.filter((i) => i.severidad === "vencido").length;
  const asunto = `Plazos legales de RR.HH.: ${vencidos} vencido(s), ${p.items.length - vencidos} por vencer`;
  return enviarEmail(p.destinatario, asunto, htmlPlazosLegales(p), "plazos-legales", {
    evento: "plazos_legales",
    destinatarioTipo: "usuario",
    organizationId: p.organizationId,
    claveIdempotencia: claveDelDia("plazos-legales", p.organizationId, p.destinatario),
  });
}
