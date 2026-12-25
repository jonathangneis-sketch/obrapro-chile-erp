/**
 * OBRAPRO CHILE — Plantilla única de los correos que salen de la plataforma.
 *
 * Por qué existe: cada correo armaba su propio HTML (algunos solo un `<p>` y una lista), así que
 * lo que llegaba al buzón se veía distinto según el aviso y, en el caso de las alertas, como texto
 * suelto sin marca. Esta plantilla da a todos el mismo esqueleto profesional: banda de marca,
 * título, mensaje, tarjeta con el detalle, botón y pie.
 *
 * Estilo: blanco y negro, formal. Franja negra arriba, logo y fecha en el encabezado, titular grande,
 * tarjetas de resumen, tabla con etiquetas de estado, botón negro y pie con logo. El color solo aparece
 * donde informa (estado, números del resumen).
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
import { resolverAppOrigin } from "@/lib/utils/appOrigin";
import { escapeHtml as esc } from "@/lib/utils/escapeHtml";

export type TonoCorreo = "info" | "ok" | "aviso" | "critico";
/** Como `TonoCorreo`, más el gris neutro de "próximo" / "sin dato". */
export type TonoEtiqueta = TonoCorreo | "neutro";

export interface FilaCorreo {
  etiqueta: string;
  valor: string;
}

export interface CeldaCorreo {
  texto: string;
  /** Segunda línea más pequeña y gris bajo el texto (acepta saltos de línea). */
  subtexto?: string;
  /** Dibuja el texto como etiqueta redonda de estado (VENCIDO, CRÍTICO, PRÓXIMO…). */
  pildora?: TonoEtiqueta;
  /** Color del texto (solo `#RRGGBB`); cualquier otro valor se ignora. */
  color?: string;
  negrita?: boolean;
}

export interface TablaCorreo {
  columnas: string[];
  filas: Array<Array<string | CeldaCorreo>>;
}

/** Tarjeta grande del resumen: un número, qué mide y una línea de detalle. */
export interface ResumenCorreo {
  valor: string;
  etiqueta: string;
  detalle?: string;
  tono?: TonoEtiqueta;
}

export interface BotonCorreo {
  texto: string;
  /** Solo http(s). Cualquier otro esquema se descarta y el botón no se dibuja. */
  url: string;
}

export interface DatosCorreo {
  /** Título del mensaje (si hay saludo, va en la segunda línea, más liviana). */
  titulo: string;
  /** Rótulo pequeño sobre el título: "Cobranza", "Gestión de RR.HH."… */
  categoria?: string;
  /** Rótulo de la esquina superior derecha, sobre la fecha: "Resumen diario". Por defecto "Aviso automático". */
  etiquetaEncabezado?: string;
  tono?: TonoCorreo;
  /** "Hola, Ana". Va como titular grande en negrita. */
  saludo?: string;
  parrafos?: string[];
  /** Tarjetas de resumen (hasta 4) bajo los párrafos. */
  resumen?: ResumenCorreo[];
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
  /** Fecha del encabezado. Por defecto, ahora. */
  fecha?: Date;
  /** Origen público de la app (para el logo y los enlaces del pie). Por defecto, el de la plataforma. */
  origen?: string;
}

export interface CorreoRenderizado {
  html: string;
  texto: string;
}

const ORIGEN_RESPALDO = "https://obrapro-chile.vercel.app";
const NEGRO = "#0A0A0A";
const GRIS_TEXTO = "#3F3F3A";
const GRIS_SUAVE = "#6B6B66";
const LINEA = "#E5E5E1";
const FONDO_SUAVE = "#FAFAF8";

const TONOS: Record<TonoEtiqueta, { color: string; fondo: string }> = {
  info: { color: "#15448C", fondo: "#EAF0F9" },
  ok: { color: "#15803D", fondo: "#E8F5EC" },
  aviso: { color: "#B45309", fondo: "#FEF3E2" },
  critico: { color: "#B91C1C", fondo: "#FDECEC" },
  neutro: { color: "#55554F", fondo: "#EFEFEC" },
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
  return esc(texto).replace(/\*\*(.+?)\*\*/g, `<strong style="color:${NEGRO};">$1</strong>`);
}

const quitarNegrita = (texto: string) => texto.replace(/\*\*(.+?)\*\*/g, "$1");

const COLOR_VALIDO = /^#[0-9A-Fa-f]{6}$/;

/** "viernes 25 de diciembre de 2026", en hora de Chile y con la primera letra en mayúscula. */
function fechaLarga(fecha: Date): string {
  const t = fecha.toLocaleDateString("es-CL", {
    timeZone: "America/Santiago",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function etiquetaPildora(texto: string, tono: TonoEtiqueta): string {
  const t = TONOS[tono];
  return `<span style="display:inline-block;padding:4px 11px;border-radius:999px;background:${t.fondo};color:${t.color};font-size:11px;font-weight:700;letter-spacing:0.06em;white-space:nowrap;">&#9679;&nbsp;${esc(texto)}</span>`;
}

function bloqueResumen(items: ResumenCorreo[] | undefined): string {
  const lista = (items ?? []).filter((r) => r.valor.trim() && r.etiqueta.trim()).slice(0, 4);
  if (lista.length === 0) return "";
  const celdas = lista
    .map((r, i) => {
      const t = TONOS[r.tono ?? "neutro"];
      const borde = i > 0 ? `border-left:1px solid ${LINEA};` : "";
      const detalle = r.detalle
        ? `<div style="margin-top:4px;font-size:12px;line-height:1.4;color:${GRIS_SUAVE};">${esc(r.detalle)}</div>`
        : "";
      return `<td valign="top" style="padding:18px 16px;${borde}">
            <div style="font-size:30px;line-height:1;font-weight:800;color:${t.color};"><span style="font-size:14px;vertical-align:middle;">&#9679;</span> ${esc(r.valor)}</div>
            <div style="margin-top:10px;font-size:12px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:${NEGRO};">${esc(r.etiqueta)}</div>${detalle}
          </td>`;
    })
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 28px;border:1px solid ${LINEA};border-radius:10px;background:${FONDO_SUAVE};border-collapse:separate;">
        <tr>${celdas}</tr>
      </table>`;
}

function bloqueTabla(t: TablaCorreo | undefined): string {
  if (!t || t.columnas.length === 0 || t.filas.length === 0) return "";
  const cab = t.columnas
    .map(
      (c) =>
        `<th align="left" style="padding:12px 12px;font-size:11px;font-weight:700;color:${GRIS_SUAVE};text-transform:uppercase;letter-spacing:0.12em;background:#F3F3F0;border-bottom:1px solid ${LINEA};">${esc(c)}</th>`,
    )
    .join("");
  const cuerpo = t.filas
    .map((fila) => {
      const celdas = fila
        .map((c) => {
          const celda = typeof c === "string" ? { texto: c } : c;
          const sub = celda.subtexto
            ? `<div style="margin-top:3px;font-size:12px;line-height:1.45;color:${GRIS_SUAVE};font-weight:400;white-space:pre-line;">${esc(celda.subtexto)}</div>`
            : "";
          if (celda.pildora) {
            return `<td style="padding:14px 12px;border-bottom:1px solid #EDEDE9;vertical-align:top;">${etiquetaPildora(celda.texto, celda.pildora)}${sub}</td>`;
          }
          const color = celda.color && COLOR_VALIDO.test(celda.color) ? celda.color : GRIS_TEXTO;
          const peso = celda.negrita ? "700" : "400";
          return `<td style="padding:14px 12px;font-size:13px;line-height:1.45;color:${color};font-weight:${peso};border-bottom:1px solid #EDEDE9;vertical-align:top;">${esc(celda.texto)}${sub}</td>`;
        })
        .join("");
      return `<tr>${celdas}</tr>`;
    })
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 28px;border:1px solid ${LINEA};border-radius:10px;border-collapse:separate;border-spacing:0;overflow:hidden;">
        <thead><tr>${cab}</tr></thead>
        <tbody>${cuerpo}</tbody>
      </table>`;
}

function bloqueDetalle(d: DatosCorreo, color: string): string {
  const puntos = (d.puntos ?? []).filter((p) => p.trim().length > 0);
  const filas = (d.filas ?? []).filter((f) => f.etiqueta.trim() && f.valor.trim());
  if (puntos.length === 0 && filas.length === 0) return "";

  const htmlFilas = filas
    .map(
      (f) => `<tr>
          <td style="padding:7px 14px 7px 0;font-size:13px;color:${GRIS_SUAVE};vertical-align:top;white-space:nowrap;">${esc(f.etiqueta)}</td>
          <td style="padding:7px 0;font-size:15px;color:${NEGRO};font-weight:700;vertical-align:top;">${esc(f.valor)}</td>
        </tr>`,
    )
    .join("");
  const tablaFilas = htmlFilas
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;">${htmlFilas}</table>`
    : "";
  const htmlPuntos = puntos
    .map((p) => `<li style="margin:0 0 8px;font-size:14px;color:${GRIS_TEXTO};line-height:1.55;">${textoConNegrita(p)}</li>`)
    .join("");
  const listaPuntos = htmlPuntos
    ? `<ul style="margin:${tablaFilas ? "12px" : "0"} 0 0;padding:0 0 0 20px;">${htmlPuntos}</ul>`
    : "";

  return `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 28px;">
        <tr>
          <td style="background:${FONDO_SUAVE};border:1px solid ${LINEA};border-left:4px solid ${color};border-radius:8px;padding:16px 20px;">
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
  // En un correo una ruta relativa no sirve: si no hay origen configurado, se usa la dirección pública de la app.
  const origen = (d.origen ?? resolverAppOrigin()).replace(/\/+$/, "") || ORIGEN_RESPALDO;
  const logo = `${origen}/marca/obrapro-email.png`;
  const fecha = fechaLarga(d.fecha ?? new Date());
  const etiquetaEnc = d.etiquetaEncabezado ?? "Aviso automático";

  const imgLogo = (alto: number) =>
    `<img src="${esc(logo)}" width="${alto * 5}" height="${alto}" alt="OBRA PRO" style="display:block;border:0;outline:none;height:${alto}px;width:${alto * 5}px;font-size:${Math.round(alto / 2)}px;font-weight:800;color:${NEGRO};" />`;

  const htmlParrafos = parrafos
    .map((p) => `<p style="margin:0 0 18px;font-size:16px;color:${GRIS_TEXTO};line-height:1.6;white-space:pre-line;">${textoConNegrita(p)}</p>`)
    .join("");
  const htmlTitular = d.saludo
    ? `<h1 style="margin:0;font-size:30px;font-weight:800;color:${NEGRO};line-height:1.15;letter-spacing:-0.02em;">${esc(d.saludo)}</h1>
              <p style="margin:2px 0 24px;font-size:28px;font-weight:400;color:${NEGRO};line-height:1.2;letter-spacing:-0.02em;">${esc(d.titulo)}</p>`
    : `<h1 style="margin:0 0 24px;font-size:28px;font-weight:800;color:${NEGRO};line-height:1.2;letter-spacing:-0.02em;">${esc(d.titulo)}</h1>`;
  const htmlBoton = boton
    ? `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:6px auto 22px;">
        <tr>
          <td style="border-radius:10px;background:${NEGRO};">
            <a href="${esc(boton.url)}" style="display:inline-block;padding:16px 34px;font-size:16px;font-weight:700;color:#FFFFFF;text-decoration:none;">${esc(boton.texto)}&nbsp;&nbsp;&rarr;</a>
          </td>
        </tr>
      </table>`
    : "";
  const enlaces = (d.enlaces ?? []).filter((e) => esUrlHttp(e.url));
  const htmlEnlaces = enlaces.length
    ? `<p style="margin:0 0 22px;font-size:13px;line-height:1.8;text-align:center;">${enlaces
        .map((e) => `<a href="${esc(e.url)}" style="color:${NEGRO};font-weight:700;">${esc(e.texto)}</a>`)
        .join(" &nbsp;&middot;&nbsp; ")}</p>`
    : "";
  const htmlNota = d.nota
    ? `<p style="margin:0;font-size:12px;color:${GRIS_SUAVE};line-height:1.6;">${esc(d.nota)}</p>`
    : "";
  const htmlCategoria = d.categoria
    ? `<p style="margin:0 0 14px;font-size:12px;color:${GRIS_SUAVE};text-transform:uppercase;letter-spacing:0.18em;font-weight:700;">${esc(d.categoria)} <span style="display:inline-block;width:56px;border-top:1px solid ${NEGRO};vertical-align:middle;margin-left:10px;"></span></p>`
    : "";
  const htmlPreheader = d.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${esc(d.preheader)}</div>`
    : "";
  const htmlPieDestino = d.destinatario ? ` a ${esc(d.destinatario)}` : "";
  const enlacePie = (texto: string, url: string) =>
    `<a href="${esc(url)}" style="color:${NEGRO};text-decoration:none;">${esc(texto)}</a>`;

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${esc(d.titulo)} — ObraPro</title>
</head>
<body style="margin:0;padding:0;background:#F2F2F0;font-family:'Inter',Arial,Helvetica,sans-serif;">
  ${htmlPreheader}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2F2F0;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:#FFFFFF;border:1px solid ${LINEA};border-radius:12px;overflow:hidden;">
          <tr><td style="height:6px;line-height:6px;font-size:0;background:${NEGRO};">&nbsp;</td></tr>
          <tr>
            <td style="padding:24px 36px;border-bottom:1px solid #EDEDE9;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td valign="middle" align="left">${imgLogo(40)}</td>
                  <td valign="middle" align="right" style="font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:${GRIS_SUAVE};line-height:1.7;">
                    ${esc(etiquetaEnc)}<br/><span style="font-size:13px;letter-spacing:0;text-transform:none;color:${GRIS_TEXTO};">${esc(fecha)}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:36px 36px 32px;">
              ${htmlCategoria}
              ${htmlTitular}
              ${htmlParrafos}
              ${bloqueResumen(d.resumen)}
              ${bloqueTabla(d.tabla)}
              ${bloqueDetalle(d, tono.color)}
              ${htmlBoton}${htmlEnlaces}
              ${htmlNota}
            </td>
          </tr>
          <tr>
            <td align="center" style="background:${FONDO_SUAVE};border-top:1px solid ${LINEA};padding:26px 36px 20px;">
              <table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr><td>${imgLogo(30)}</td></tr></table>
              <p style="margin:14px 0 12px;font-size:13px;color:${GRIS_TEXTO};">${enlacePie("Ir a ObraPro", origen)} &nbsp;&middot;&nbsp; ${enlacePie("Términos", `${origen}/legal/terminos`)} &nbsp;&middot;&nbsp; ${enlacePie("Privacidad", `${origen}/legal/privacidad`)}</p>
              <p style="margin:0;font-size:11px;color:${GRIS_SUAVE};line-height:1.6;">Este correo fue enviado automáticamente por OBRA PRO${htmlPieDestino}.<br/>Es un aviso automático de la plataforma.</p>
            </td>
          </tr>
          <tr>
            <td style="background:${NEGRO};padding:11px 36px;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#E5E5E1;">
              OBRA PRO — CONSTRUCCIÓN &amp; GESTIÓN
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const lineas: string[] = [];
  lineas.push(`OBRA PRO · ${etiquetaEnc} · ${fecha}`, "");
  if (d.categoria) lineas.push(d.categoria.toUpperCase());
  if (d.saludo) lineas.push(d.saludo);
  lineas.push(d.titulo, "");
  for (const p of parrafos) lineas.push(quitarNegrita(p), "");
  for (const r of d.resumen ?? []) if (r.valor.trim() && r.etiqueta.trim()) lineas.push(`${r.etiqueta}: ${r.valor}${r.detalle ? ` (${r.detalle})` : ""}`);
  if ((d.resumen?.length ?? 0) > 0) lineas.push("");
  if (d.tabla && d.tabla.columnas.length > 0) {
    lineas.push(d.tabla.columnas.join(" | "));
    for (const fila of d.tabla.filas) {
      lineas.push(
        fila
          .map((c) => {
            if (typeof c === "string") return c;
            return c.subtexto ? `${c.texto} (${c.subtexto.replace(/\n/g, " - ")})` : c.texto;
          })
          .join(" | "),
      );
    }
    lineas.push("");
  }
  for (const f of d.filas ?? []) if (f.etiqueta.trim() && f.valor.trim()) lineas.push(`${f.etiqueta}: ${f.valor}`);
  for (const p of d.puntos ?? []) if (p.trim()) lineas.push(`- ${quitarNegrita(p)}`);
  if ((d.filas?.length ?? 0) + (d.puntos?.length ?? 0) > 0) lineas.push("");
  if (boton) lineas.push(`${boton.texto}: ${boton.url}`, "");
  for (const e of enlaces) lineas.push(`${e.texto}: ${e.url}`);
  if (enlaces.length > 0) lineas.push("");
  if (d.nota) lineas.push(d.nota, "");
  lineas.push("OBRA PRO · Construcción & Gestión · aviso automático de la plataforma.");

  return { html, texto: lineas.join("\n") };
}
