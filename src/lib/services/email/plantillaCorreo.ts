/**
 * OBRAPRO CHILE — Plantilla única de los correos que salen de la plataforma.
 *
 * Por qué existe: cada correo armaba su propio HTML (algunos solo un `<p>` y una lista), así que
 * lo que llegaba al buzón se veía distinto según el aviso y, en el caso de las alertas, como texto
 * suelto sin marca. Esta plantilla da a todos el mismo esqueleto profesional: banda de marca,
 * título, mensaje, tarjeta con el detalle, botón y pie.
 *
 * Reglas de oro del correo (por eso el HTML parece de otra época):
 *  - Solo `<table>` y estilos en línea: Gmail, Outlook y el correo del celular ignoran el resto.
 *  - Todo texto que viene de datos (nombres, códigos, mensajes) pasa por `escapeHtml`.
 *  - Los enlaces de los botones solo pueden ser http(s): un `javascript:` se descarta.
 *  - `lang="es"`: sin él Gmail ofrece "traducir del inglés" aunque el texto esté en español.
 *  - Siempre devuelve también una versión en texto plano (mejor entrega y lectores de pantalla).
 *
 * No envía nada ni toca la base de datos: es una función pura.
 */
import { escapeHtml as esc } from "@/lib/utils/escapeHtml";

export type TonoCorreo = "info" | "ok" | "aviso" | "critico";

export interface FilaCorreo {
  etiqueta: string;
  valor: string;
}

export interface CeldaCorreo {
  texto: string;
  /** Color del texto (solo `#RRGGBB`); cualquier otro valor se ignora. */
  color?: string;
  negrita?: boolean;
}

export interface TablaCorreo {
  columnas: string[];
  filas: Array<Array<string | CeldaCorreo>>;
}

export interface BotonCorreo {
  texto: string;
  /** Solo http(s). Cualquier otro esquema se descarta y el botón no se dibuja. */
  url: string;
}

export interface DatosCorreo {
  /** Título grande del mensaje. */
  titulo: string;
  /** Rótulo pequeño sobre el título: "Alerta del sistema", "Recordatorio de cobranza"… */
  categoria?: string;
  tono?: TonoCorreo;
  /** "Hola, Ana". */
  saludo?: string;
  parrafos?: string[];
  /** Lista de puntos dentro de la tarjeta de detalle. */
  puntos?: string[];
  /** Pares etiqueta/valor dentro de la tarjeta de detalle. */
  filas?: FilaCorreo[];
  /** Tabla de varias columnas (por ejemplo, casos con su estado), debajo de los párrafos. */
  tabla?: TablaCorreo;
  boton?: BotonCorreo;
  /** Enlaces de texto bajo el botón (solo http(s)). */
  enlaces?: BotonCorreo[];
  /** Texto pequeño y gris al final del cuerpo. */
  nota?: string;
  /** Si se pasa, el pie dice a quién fue enviado. */
  destinatario?: string;
  /** Texto de vista previa que muestra el buzón junto al asunto. */
  preheader?: string;
}

export interface CorreoRenderizado {
  html: string;
  texto: string;
}

const MARCA = "#15448C";
const TONOS: Record<TonoCorreo, { color: string; fondo: string; etiqueta: string }> = {
  info: { color: MARCA, fondo: "#EEF3FA", etiqueta: "Información" },
  ok: { color: "#15803D", fondo: "#EEF8F1", etiqueta: "Todo en orden" },
  aviso: { color: "#B45309", fondo: "#FEF6E7", etiqueta: "Requiere atención" },
  critico: { color: "#B91C1C", fondo: "#FDEEEE", etiqueta: "Urgente" },
};

/** `true` solo para http(s) bien formados. */
export function esUrlHttp(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/** Escapa y convierte `**texto**` en negrita. Es lo único de formato que se permite en un párrafo. */
function textoConNegrita(texto: string): string {
  return esc(texto).replace(/\*\*(.+?)\*\*/g, '<strong style="color:#111827;">$1</strong>');
}

const quitarNegrita = (texto: string) => texto.replace(/\*\*(.+?)\*\*/g, "$1");

const COLOR_VALIDO = /^#[0-9A-Fa-f]{6}$/;

function bloqueTabla(t: TablaCorreo | undefined): string {
  if (!t || t.columnas.length === 0 || t.filas.length === 0) return "";
  const cab = t.columnas
    .map(
      (c) =>
        `<th align="left" style="padding:8px 10px;font-size:11px;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;border-bottom:2px solid #E5E7EB;">${esc(c)}</th>`,
    )
    .join("");
  const cuerpo = t.filas
    .map((fila) => {
      const celdas = fila
        .map((c) => {
          const celda = typeof c === "string" ? { texto: c } : c;
          const color = celda.color && COLOR_VALIDO.test(celda.color) ? celda.color : "#374151";
          const peso = celda.negrita ? "700" : "400";
          return `<td style="padding:10px;font-size:13px;color:${color};font-weight:${peso};border-bottom:1px solid #F0F1F4;vertical-align:top;">${esc(celda.texto)}</td>`;
        })
        .join("");
      return `<tr>${celdas}</tr>`;
    })
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 24px;border-collapse:collapse;">
        <thead><tr>${cab}</tr></thead>
        <tbody>${cuerpo}</tbody>
      </table>`;
}

function bloqueDetalle(d: DatosCorreo, color: string, fondo: string): string {
  const puntos = (d.puntos ?? []).filter((p) => p.trim().length > 0);
  const filas = (d.filas ?? []).filter((f) => f.etiqueta.trim() && f.valor.trim());
  if (puntos.length === 0 && filas.length === 0) return "";

  const htmlFilas = filas
    .map(
      (f) => `<tr>
          <td style="padding:6px 12px 6px 0;font-size:13px;color:#6B7280;vertical-align:top;white-space:nowrap;">${esc(f.etiqueta)}</td>
          <td style="padding:6px 0;font-size:14px;color:#111827;font-weight:600;vertical-align:top;">${esc(f.valor)}</td>
        </tr>`,
    )
    .join("");
  const tablaFilas = htmlFilas
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;">${htmlFilas}</table>`
    : "";
  const htmlPuntos = puntos
    .map((p) => `<li style="margin:0 0 8px;font-size:14px;color:#1F2937;line-height:1.55;">${esc(p)}</li>`)
    .join("");
  const listaPuntos = htmlPuntos
    ? `<ul style="margin:${tablaFilas ? "12px" : "0"} 0 0;padding:0 0 0 20px;">${htmlPuntos}</ul>`
    : "";

  return `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 24px;">
        <tr>
          <td style="background:${fondo};border-left:4px solid ${color};border-radius:6px;padding:16px 20px;">
            ${tablaFilas}${listaPuntos}
          </td>
        </tr>
      </table>`;
}

/** Arma el correo completo (HTML + texto plano) a partir de datos ya validados por quien llama. */
export function renderCorreo(d: DatosCorreo): CorreoRenderizado {
  const tono = TONOS[d.tono ?? "info"];
  const parrafos = (d.parrafos ?? []).filter((p) => p.trim().length > 0);
  const boton = d.boton && esUrlHttp(d.boton.url) ? d.boton : undefined;

  const htmlParrafos = parrafos
    .map((p) => `<p style="margin:0 0 16px;font-size:15px;color:#374151;line-height:1.6;white-space:pre-line;">${textoConNegrita(p)}</p>`)
    .join("");
  const htmlSaludo = d.saludo
    ? `<p style="margin:0 0 16px;font-size:15px;color:#111827;font-weight:600;">${esc(d.saludo)}</p>`
    : "";
  const htmlBoton = boton
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
        <tr>
          <td style="border-radius:8px;background:${MARCA};">
            <a href="${esc(boton.url)}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;letter-spacing:0.2px;">${esc(boton.texto)}</a>
          </td>
        </tr>
      </table>`
    : "";
  const enlaces = (d.enlaces ?? []).filter((e) => esUrlHttp(e.url));
  const htmlEnlaces = enlaces.length
    ? `<p style="margin:0 0 20px;font-size:13px;line-height:1.8;">${enlaces
        .map((e) => `<a href="${esc(e.url)}" style="color:${MARCA};font-weight:600;">${esc(e.texto)}</a>`)
        .join(" &nbsp;·&nbsp; ")}</p>`
    : "";
  const htmlNota = d.nota
    ? `<p style="margin:0;font-size:12px;color:#6B7280;line-height:1.55;">${esc(d.nota)}</p>`
    : "";
  const htmlCategoria = d.categoria
    ? `<p style="margin:0 0 6px;font-size:12px;color:${tono.color};text-transform:uppercase;letter-spacing:0.8px;font-weight:700;">${esc(d.categoria)}</p>`
    : "";
  const htmlPreheader = d.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${esc(d.preheader)}</div>`
    : "";
  const htmlPieDestino = d.destinatario
    ? `<br/>Este correo fue enviado a ${esc(d.destinatario)}.`
    : "";

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${esc(d.titulo)} — ObraPro</title>
</head>
<body style="margin:0;padding:0;background:#F4F6F9;font-family:'Inter',Arial,Helvetica,sans-serif;">
  ${htmlPreheader}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F9;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#FFFFFF;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background:${MARCA};padding:24px 32px;">
              <span style="font-size:20px;font-weight:700;color:#FFFFFF;letter-spacing:-0.3px;">ObraPro</span>
              <span style="font-size:12px;color:#B7CDF0;margin-left:8px;font-weight:400;">Gestión de obras y empresa</span>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 32px 28px;">
              ${htmlCategoria}
              <h1 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#111827;line-height:1.3;">${esc(d.titulo)}</h1>
              ${htmlSaludo}${htmlParrafos}
              ${bloqueTabla(d.tabla)}
              ${bloqueDetalle(d, tono.color, tono.fondo)}
              ${htmlBoton}${htmlEnlaces}
              ${htmlNota}
            </td>
          </tr>
          <tr>
            <td style="background:#F9FAFB;border-top:1px solid #E5E7EB;padding:20px 32px;">
              <p style="margin:0;font-size:11px;color:#6B7280;line-height:1.6;">
                ObraPro Chile · Plataforma de gestión de obras y empresa.${htmlPieDestino}<br/>
                Es un aviso automático de la plataforma.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const lineas: string[] = [];
  if (d.categoria) lineas.push(d.categoria.toUpperCase());
  lineas.push(d.titulo, "");
  if (d.saludo) lineas.push(d.saludo, "");
  for (const p of parrafos) lineas.push(quitarNegrita(p), "");
  if (d.tabla && d.tabla.columnas.length > 0) {
    lineas.push(d.tabla.columnas.join(" | "));
    for (const fila of d.tabla.filas) lineas.push(fila.map((c) => (typeof c === "string" ? c : c.texto)).join(" | "));
    lineas.push("");
  }
  for (const f of d.filas ?? []) if (f.etiqueta.trim() && f.valor.trim()) lineas.push(`${f.etiqueta}: ${f.valor}`);
  for (const p of d.puntos ?? []) if (p.trim()) lineas.push(`- ${p}`);
  if ((d.filas?.length ?? 0) + (d.puntos?.length ?? 0) > 0) lineas.push("");
  if (boton) lineas.push(`${boton.texto}: ${boton.url}`, "");
  for (const e of enlaces) lineas.push(`${e.texto}: ${e.url}`);
  if (enlaces.length > 0) lineas.push("");
  if (d.nota) lineas.push(d.nota, "");
  lineas.push("ObraPro Chile · aviso automático de la plataforma.");

  return { html, texto: lineas.join("\n") };
}
