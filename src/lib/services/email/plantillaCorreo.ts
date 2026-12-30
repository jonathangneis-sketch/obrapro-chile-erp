/**
 * OBRAPRO CHILE — Plantilla única de los correos que salen de la plataforma.
 *
 * Diseño (30-dic-2026, a partir del correo «¿Fuiste tú?» que pidió el dueño):
 * tarjeta blanca centrada, logo arriba, insignia con la categoría, titular grande,
 * bajada, tarjeta de detalle con íconos, botón negro de ancho completo, botón
 * secundario, lista de acciones, aviso final y pie con logo y enlaces. Todos los
 * correos (seguridad, RR.HH., cobranza, reportes, invitaciones) usan este mismo
 * esqueleto; cada uno llena solo las piezas que necesita.
 *
 * Reglas de oro del correo (por eso el HTML parece de otra época):
 *  - Solo `<table>` y estilos en línea: Gmail, Outlook y el correo del celular
 *    ignoran casi todo lo demás. El `<style>` del encabezado solo agrega mejoras
 *    (celular angosto y modo oscuro) donde el cliente las entiende.
 *  - Todo texto que viene de datos (nombres, códigos, mensajes) pasa por `escapeHtml`.
 *  - Los enlaces solo pueden ser http(s): un `javascript:` se descarta.
 *  - `lang="es"`: sin él Gmail ofrece "traducir del inglés" aunque el texto esté en español.
 *  - Íconos en PNG (Gmail y Outlook no muestran SVG), servidos desde `/marca/correo/`
 *    y generados con `scripts/generar-iconos-correo.mjs`. Cada uno con `alt` vacío:
 *    son decoración, el texto al lado ya dice lo que significan.
 *  - Siempre devuelve también una versión en texto plano (mejor entrega y lectores de pantalla).
 *
 * No envía nada ni toca la base de datos: es una función pura.
 */
import { formatFechaConOpciones } from "@/lib/formato";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";
import { escapeHtml as esc } from "@/lib/utils/escapeHtml";

export type TonoCorreo = "info" | "ok" | "aviso" | "critico";
/** Como `TonoCorreo`, más el gris neutro de "próximo" / "sin dato". */
export type TonoEtiqueta = TonoCorreo | "neutro";

/** Íconos disponibles en `public/marca/correo/` (ver `scripts/generar-iconos-correo.mjs`). */
export type IconoCorreo =
  | "cuenta"
  | "organizacion"
  | "computador"
  | "celular"
  | "tablet"
  | "ubicacion"
  | "fecha"
  | "escudo"
  | "candado"
  | "sesiones"
  | "dispositivos"
  | "correo"
  | "alerta"
  | "campana"
  | "documento"
  | "equipo"
  | "llave"
  | "listo";

export interface FilaCorreo {
  etiqueta: string;
  valor: string;
  /** Ícono a la izquierda de la fila (tarjeta de detalle). */
  icono?: IconoCorreo;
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

export interface BotonPrincipal extends BotonCorreo {
  /** Marca de verificación delante del texto («✓ Sí, fui yo»). */
  conCheck?: boolean;
}

export interface BotonSecundario extends BotonCorreo {
  /** `peligro`: fondo rosado y ✕ delante («No fui yo»). `neutro`: borde gris. */
  tono?: "peligro" | "neutro";
}

/** Fila de la lista de acciones («Cambiar contraseña · Actualiza la contraseña…»). */
export interface AccionCorreo extends BotonCorreo {
  descripcion?: string;
  icono?: IconoCorreo;
}

export interface EnlaceDestacado extends BotonCorreo {
  icono?: IconoCorreo;
}

export interface AlertaCorreo {
  /** Acepta `**negrita**`. */
  texto: string;
  tono?: "aviso" | "critico" | "info";
}

export interface DatosCorreo {
  /** Titular grande del mensaje («¿Fuiste tú?»). */
  titulo: string;
  /** Bajada bajo el titular («Nuevo inicio de sesión en tu cuenta de **OBRA PRO**»). Acepta `**negrita**`. */
  subtitulo?: string;
  /** Texto de la insignia sobre el titular: «Seguridad de tu cuenta», «Gestión de RR.HH.»… */
  categoria?: string;
  /** Ícono de la insignia. Por defecto, la campana (o el escudo si la categoría habla de seguridad). */
  iconoCategoria?: IconoCorreo;
  /** Insignia cuando no hay `categoria` («Resumen diario»). Por defecto «Aviso automático». */
  etiquetaEncabezado?: string;
  tono?: TonoCorreo;
  /** «Hola, Ana:». Va antes de los párrafos, en negrita. */
  saludo?: string;
  parrafos?: string[];
  /** Centra los párrafos (textos cortos, como el aviso de inicio de sesión). */
  parrafosCentrados?: boolean;
  /** Tarjetas de resumen (hasta 4) bajo los párrafos. */
  resumen?: ResumenCorreo[];
  /** Lista de puntos dentro de una tarjeta con borde del color del tono. */
  puntos?: string[];
  /** Pares etiqueta/valor en la tarjeta de detalle (con ícono si se indica). */
  filas?: FilaCorreo[];
  /** Tabla de varias columnas (por ejemplo, casos con su estado), debajo de los párrafos. */
  tabla?: TablaCorreo;
  boton?: BotonPrincipal;
  botonSecundario?: BotonSecundario;
  /** Título de la lista de acciones. Por defecto «Acciones recomendadas». */
  tituloAcciones?: string;
  acciones?: AccionCorreo[];
  /** Enlace centrado bajo las acciones («Avisar al administrador ›»). */
  enlaceDestacado?: EnlaceDestacado;
  /** Enlaces de texto bajo el botón (solo http(s)). */
  enlaces?: BotonCorreo[];
  /** Recuadro de aviso al final del cuerpo («Si no reconoces este acceso…»). */
  alerta?: AlertaCorreo;
  /** Texto pequeño y gris al final del cuerpo. */
  nota?: string;
  /** Si se pasa, el pie dice a quién fue enviado. */
  destinatario?: string;
  /**
   * `true` si la respuesta a este correo llega a una persona (hay dirección de
   * respuesta). Por defecto el pie pide no responder.
   */
  respondible?: boolean;
  /** Reemplaza la segunda línea del pie (por ejemplo, en un correo que escribió una persona). */
  notaPie?: string;
  /** Texto de vista previa que muestra el buzón junto al asunto. */
  preheader?: string;
  /** Fecha del correo («Martes 17 de noviembre de 2026»). Por defecto, ahora. */
  fecha?: Date;
  /** Muestra la fecha bajo el titular. Por defecto sí; el aviso de inicio de sesión ya la trae en el detalle. */
  mostrarFecha?: boolean;
  /** Origen público de la app (para el logo y los enlaces). Por defecto, el de la plataforma. */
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
const LINEA = "#E7E7E3";
const FONDO_PAGINA = "#F3F3F1";
const FONDO_SUAVE = "#FAFAF8";
const FUENTE = "'Inter','Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const TONOS: Record<TonoEtiqueta, { color: string; fondo: string }> = {
  info: { color: "#15448C", fondo: "#EAF0F9" },
  ok: { color: "#15803D", fondo: "#E8F5EC" },
  aviso: { color: "#B45309", fondo: "#FEF3E2" },
  critico: { color: "#B91C1C", fondo: "#FDECEC" },
  neutro: { color: "#55554F", fondo: "#EFEFEC" },
};

const ICONOS_VALIDOS = new Set<IconoCorreo>([
  "cuenta",
  "organizacion",
  "computador",
  "celular",
  "tablet",
  "ubicacion",
  "fecha",
  "escudo",
  "candado",
  "sesiones",
  "dispositivos",
  "correo",
  "alerta",
  "campana",
  "documento",
  "equipo",
  "llave",
  "listo",
]);

/** `true` solo para http(s) bien formados. */
export function esUrlHttp(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/** Escapa y convierte `**texto**` en negrita. Es lo único de formato que se permite en un texto. */
function textoConNegrita(texto: string): string {
  return esc(texto).replace(
    /\*\*(.+?)\*\*/g,
    `<strong class="op-texto" style="color:${NEGRO};font-weight:700;">$1</strong>`,
  );
}

const quitarNegrita = (texto: string) => texto.replace(/\*\*(.+?)\*\*/g, "$1");

const COLOR_VALIDO = /^#[0-9A-Fa-f]{6}$/;

/** "Viernes 25 de diciembre de 2026", en hora de Chile y con la primera letra en mayúscula. */
function fechaLarga(fecha: Date): string {
  const t = formatFechaConOpciones(fecha, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function etiquetaPildora(texto: string, tono: TonoEtiqueta): string {
  const t = TONOS[tono];
  return `<span style="display:inline-block;padding:4px 11px;border-radius:999px;background:${t.fondo};color:${t.color};font-size:11px;font-weight:700;letter-spacing:0.06em;white-space:nowrap;">&#9679;&nbsp;${esc(texto)}</span>`;
}

/**
 * Ícono dentro de su círculo. El círculo viene dibujado en el PNG (`-c.png`):
 * no depende de `border-radius` (Outlook lo ignora) y no desaparece cuando
 * Gmail o Samsung invierten los colores en modo oscuro.
 */
function circuloIcono(origen: string, icono: IconoCorreo, tam = 40): string {
  if (!ICONOS_VALIDOS.has(icono)) return "";
  return `<img src="${esc(`${origen}/marca/correo/${icono}-c.png`)}" width="${tam}" height="${tam}" alt="" style="display:block;border:0;outline:none;width:${tam}px;height:${tam}px;" />`;
}

function bloqueResumen(items: ResumenCorreo[] | undefined): string {
  const lista = (items ?? []).filter((r) => r.valor.trim() && r.etiqueta.trim()).slice(0, 4);
  if (lista.length === 0) return "";
  const celdas = lista
    .map((r, i) => {
      const t = TONOS[r.tono ?? "neutro"];
      const borde = i > 0 ? `border-left:1px solid ${LINEA};` : "";
      const detalle = r.detalle
        ? `<div class="op-suave" style="margin-top:4px;font-size:12px;line-height:1.4;color:${GRIS_SUAVE};">${esc(r.detalle)}</div>`
        : "";
      return `<td valign="top" class="op-borde" style="padding:18px 16px;${borde}">
            <div style="font-size:28px;line-height:1;font-weight:800;color:${t.color};"><span style="font-size:13px;vertical-align:middle;">&#9679;</span> ${esc(r.valor)}</div>
            <div class="op-texto" style="margin-top:10px;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:${NEGRO};">${esc(r.etiqueta)}</div>${detalle}
          </td>`;
    })
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" class="op-tarjeta" style="width:100%;margin:0 0 24px;border:1px solid ${LINEA};border-radius:14px;background:${FONDO_SUAVE};border-collapse:separate;">
        <tr>${celdas}</tr>
      </table>`;
}

function bloqueTabla(t: TablaCorreo | undefined): string {
  if (!t || t.columnas.length === 0 || t.filas.length === 0) return "";
  const cab = t.columnas
    .map(
      (c) =>
        `<th align="left" class="op-suave op-borde" style="padding:12px 12px;font-size:11px;font-weight:700;color:${GRIS_SUAVE};text-transform:uppercase;letter-spacing:0.1em;background:#F6F6F3;border-bottom:1px solid ${LINEA};">${esc(c)}</th>`,
    )
    .join("");
  const cuerpo = t.filas
    .map((fila) => {
      const celdas = fila
        .map((c) => {
          const celda = typeof c === "string" ? { texto: c } : c;
          const sub = celda.subtexto
            ? `<div class="op-suave" style="margin-top:3px;font-size:12px;line-height:1.45;color:${GRIS_SUAVE};font-weight:400;white-space:pre-line;">${esc(celda.subtexto)}</div>`
            : "";
          if (celda.pildora) {
            return `<td class="op-borde" style="padding:14px 12px;border-bottom:1px solid #EDEDE9;vertical-align:top;">${etiquetaPildora(celda.texto, celda.pildora)}${sub}</td>`;
          }
          const conColor = Boolean(celda.color && COLOR_VALIDO.test(celda.color));
          const color = conColor ? (celda.color as string) : GRIS_TEXTO;
          const peso = celda.negrita ? "700" : "400";
          const clase = conColor ? "op-borde" : "op-texto op-borde";
          return `<td class="${clase}" style="padding:14px 12px;font-size:13px;line-height:1.45;color:${color};font-weight:${peso};border-bottom:1px solid #EDEDE9;vertical-align:top;">${esc(celda.texto)}${sub}</td>`;
        })
        .join("");
      return `<tr>${celdas}</tr>`;
    })
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" class="op-tarjeta" style="width:100%;margin:0 0 24px;border:1px solid ${LINEA};border-radius:14px;border-collapse:separate;border-spacing:0;overflow:hidden;background:#FFFFFF;">
        <thead><tr>${cab}</tr></thead>
        <tbody>${cuerpo}</tbody>
      </table>`;
}

/** Tarjeta de detalle: filas con ícono, etiqueta en versalitas y valor. */
function bloqueFilas(filas: FilaCorreo[], origen: string, colorTono: string | null): string {
  if (filas.length === 0) return "";
  const conIcono = filas.some((f) => f.icono && ICONOS_VALIDOS.has(f.icono));
  // Sin íconos (avisos de RR.HH., cobranza…), el borde izquierdo lleva el color del tono.
  const acento = !conIcono && colorTono ? `border-left:4px solid ${colorTono};` : "";
  const html = filas
    .map((f, i) => {
      const borde = i < filas.length - 1 ? `border-bottom:1px solid #EFEFEB;` : "";
      const icono = conIcono
        ? `<td width="56" valign="middle" class="op-borde" style="width:56px;padding:12px 0 12px 16px;${borde}">${f.icono ? circuloIcono(origen, f.icono) : ""}</td>`
        : "";
      return `<tr>
          ${icono}<td valign="middle" width="40%" class="op-etq op-suave op-borde" style="width:40%;padding:12px 12px 12px ${conIcono ? "12px" : "18px"};font-size:12px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:${GRIS_SUAVE};${borde}">${esc(f.etiqueta)}</td>
          <td valign="middle" class="op-val op-texto op-borde" style="padding:12px 18px 12px 0;font-size:15px;line-height:1.45;color:${NEGRO};word-break:break-word;${borde}">${esc(f.valor)}</td>
        </tr>`;
    })
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" class="op-tarjeta" style="width:100%;margin:0 0 24px;border:1px solid ${LINEA};${acento}border-radius:14px;background:#FFFFFF;border-collapse:separate;">${html}</table>`;
}

function bloquePuntos(puntos: string[], color: string): string {
  if (puntos.length === 0) return "";
  const html = puntos
    .map(
      (p) =>
        `<li class="op-texto" style="margin:0 0 8px;font-size:14px;color:${GRIS_TEXTO};line-height:1.55;">${textoConNegrita(p)}</li>`,
    )
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 24px;">
        <tr>
          <td class="op-tarjeta" style="background:${FONDO_SUAVE};border:1px solid ${LINEA};border-left:4px solid ${color};border-radius:12px;padding:16px 20px 8px;">
            <ul style="margin:0;padding:0 0 0 20px;">${html}</ul>
          </td>
        </tr>
      </table>`;
}

function bloqueBotones(principal: BotonPrincipal | undefined, secundario: BotonSecundario | undefined): string {
  let html = "";
  if (principal) {
    const marca = principal.conCheck ? `<span aria-hidden="true">&#10003;&nbsp;&nbsp;</span>` : "";
    html += `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 12px;">
        <tr>
          <td align="center" class="op-boton-pri" style="border-radius:12px;background:${NEGRO};mso-padding-alt:16px 20px;">
            <a href="${esc(principal.url)}" class="op-boton-pri-texto" style="display:block;padding:16px 20px;font-size:17px;line-height:1.3;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:12px;">${marca}${esc(principal.texto)}</a>
          </td>
        </tr>
      </table>`;
  }
  if (secundario) {
    const peligro = (secundario.tono ?? "peligro") === "peligro";
    const fondo = peligro ? "#FDF3F1" : "#FFFFFF";
    const borde = peligro ? "#E9B8AE" : LINEA;
    const color = peligro ? "#B42318" : NEGRO;
    const marca = peligro ? `<span aria-hidden="true">&#10005;&nbsp;&nbsp;</span>` : "";
    html += `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 12px;">
        <tr>
          <td align="center" class="${peligro ? "op-sec-peligro" : "op-tarjeta"}" style="border-radius:12px;background:${fondo};border:1px solid ${borde};mso-padding-alt:15px 20px;">
            <a href="${esc(secundario.url)}" class="${peligro ? "op-sec-peligro-texto" : "op-texto"}" style="display:block;padding:15px 20px;font-size:17px;line-height:1.3;font-weight:700;color:${color};text-decoration:none;border-radius:12px;">${marca}${esc(secundario.texto)}</a>
          </td>
        </tr>
      </table>`;
  }
  return html ? `${html}<div style="height:12px;line-height:12px;font-size:0;">&nbsp;</div>` : "";
}

function bloqueAcciones(titulo: string, acciones: AccionCorreo[], origen: string): string {
  if (acciones.length === 0) return "";
  const filas = acciones
    .map((a, i) => {
      const borde = i < acciones.length - 1 ? `border-bottom:1px solid #EFEFEB;` : "";
      const icono = a.icono ? circuloIcono(origen, a.icono) : "";
      const desc = a.descripcion
        ? `<span class="op-suave" style="display:block;margin-top:2px;font-size:13px;line-height:1.4;font-weight:400;color:${GRIS_SUAVE};">${esc(a.descripcion)}</span>`
        : "";
      return `<tr>
          <td width="56" valign="middle" class="op-borde" style="width:56px;padding:12px 0 12px 16px;${borde}">${icono}</td>
          <td valign="middle" class="op-borde" style="padding:12px 8px 12px 12px;${borde}">
            <a href="${esc(a.url)}" class="op-texto" style="display:block;font-size:15px;line-height:1.35;font-weight:600;color:${NEGRO};text-decoration:none;">${esc(a.texto)}${desc}</a>
          </td>
          <td width="36" align="center" valign="middle" class="op-borde" style="width:36px;padding:12px 14px 12px 0;${borde}">
            <a href="${esc(a.url)}" class="op-suave" aria-hidden="true" tabindex="-1" style="font-size:22px;line-height:1;color:${GRIS_SUAVE};text-decoration:none;">&#8250;</a>
          </td>
        </tr>`;
    })
    .join("");
  return `<h2 class="op-texto" style="margin:8px 0 10px;font-size:16px;line-height:1.4;font-weight:700;color:${NEGRO};">${esc(titulo)}</h2>
      <table role="presentation" cellpadding="0" cellspacing="0" class="op-tarjeta" style="width:100%;margin:0 0 22px;border:1px solid ${LINEA};border-radius:14px;background:#FFFFFF;border-collapse:separate;">${filas}</table>`;
}

function bloqueEnlaceDestacado(e: EnlaceDestacado | undefined, origen: string): string {
  if (!e) return "";
  const icono = e.icono ? circuloIcono(origen, e.icono, 26) : "";
  const celdaIcono = icono ? `<td valign="middle" style="padding-right:8px;">${icono}</td>` : "";
  return `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto 22px;">
        <tr>${celdaIcono}<td valign="middle"><a href="${esc(e.url)}" class="op-texto" style="font-size:16px;font-weight:600;color:${NEGRO};text-decoration:underline;text-underline-offset:3px;">${esc(e.texto)}</a>&nbsp;<span class="op-texto" style="font-size:16px;color:${NEGRO};">&#8250;</span></td></tr>
      </table>`;
}

function bloqueAlerta(a: AlertaCorreo | undefined, origen: string): string {
  if (!a || !a.texto.trim()) return "";
  const tono = a.tono ?? "aviso";
  const fondo = tono === "critico" ? "#FBEDEC" : tono === "info" ? "#EEF2F8" : "#F4F2EE";
  const icono = circuloIcono(origen, tono === "info" ? "campana" : "alerta", 38);
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 8px;">
        <tr>
          <td class="op-alerta" style="background:${fondo};border-radius:12px;padding:16px 18px;">
            <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;">
              <tr>
                <td width="38" valign="middle" style="width:38px;padding-right:12px;">
                  ${icono}
                </td>
                <td valign="middle" class="op-texto" style="font-size:15px;line-height:1.5;color:${GRIS_TEXTO};white-space:pre-line;">${textoConNegrita(a.texto)}</td>
              </tr>
            </table>
          </td>
        </tr>
      </table>`;
}

const ESTILOS_BASE = `
    :root { color-scheme: light dark; supported-color-schemes: light dark; }
    body { margin:0 !important; padding:0 !important; width:100% !important; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
    table { border-collapse: collapse; }
    img { -ms-interpolation-mode: bicubic; }
    a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; }
    @media only screen and (max-width: 620px) {
      .op-pad { padding-left: 20px !important; padding-right: 20px !important; }
      .op-h1 { font-size: 34px !important; }
      .op-sub { font-size: 19px !important; }
      .op-etq { display: block !important; width: auto !important; padding: 12px 16px 0 12px !important; border-bottom: 0 !important; }
      .op-val { display: block !important; padding: 2px 16px 12px 12px !important; }
      .op-insignia-texto { letter-spacing: 0.1em !important; }
    }
`;

/** Modo oscuro aparte: si un cliente descarta este bloque, no arrastra el de celular. */
const ESTILOS_OSCURO = `
    @media (prefers-color-scheme: dark) {
      .op-fondo { background: #121211 !important; }
      .op-contenedor { background: #1B1B1A !important; border-color: #33332F !important; }
      .op-tarjeta { background: #222220 !important; border-color: #3A3A35 !important; }
      .op-borde { border-color: #33332F !important; }
      .op-texto { color: #F2F2EF !important; }
      .op-suave { color: #B9B9B2 !important; }
      .op-insignia { background: #262624 !important; border-color: #3A3A35 !important; }
      .op-boton-pri { background: #F2F2EF !important; }
      .op-boton-pri-texto { color: #0A0A0A !important; }
      .op-sec-peligro { background: #2B1B19 !important; border-color: #7A3A31 !important; }
      .op-sec-peligro-texto { color: #F4A99D !important; }
      .op-alerta { background: #2A2722 !important; }
    }
    [data-ogsb] .op-fondo { background: #121211 !important; }
    [data-ogsb] .op-contenedor { background: #1B1B1A !important; }
    [data-ogsb] .op-tarjeta { background: #222220 !important; }
    [data-ogsb] .op-insignia { background: #262624 !important; }
    [data-ogsb] .op-boton-pri { background: #F2F2EF !important; }
    [data-ogsb] .op-alerta { background: #2A2722 !important; }
    [data-ogsb] .op-sec-peligro { background: #2B1B19 !important; }
    [data-ogsc] .op-texto { color: #F2F2EF !important; }
    [data-ogsc] .op-suave { color: #B9B9B2 !important; }
    [data-ogsc] .op-boton-pri-texto { color: #0A0A0A !important; }
    [data-ogsc] .op-sec-peligro-texto { color: #F4A99D !important; }
`;

/** Arma el correo completo (HTML + texto plano) a partir de datos ya validados por quien llama. */
export function renderCorreo(d: DatosCorreo): CorreoRenderizado {
  const tono = TONOS[d.tono ?? "info"];
  const parrafos = (d.parrafos ?? []).filter((p) => p.trim().length > 0);
  const boton = d.boton && esUrlHttp(d.boton.url) ? d.boton : undefined;
  const botonSec = d.botonSecundario && esUrlHttp(d.botonSecundario.url) ? d.botonSecundario : undefined;
  const acciones = (d.acciones ?? []).filter((a) => a.texto.trim() && esUrlHttp(a.url));
  const destacado = d.enlaceDestacado && esUrlHttp(d.enlaceDestacado.url) ? d.enlaceDestacado : undefined;
  const enlaces = (d.enlaces ?? []).filter((e) => esUrlHttp(e.url));
  const filas = (d.filas ?? []).filter((f) => f.etiqueta.trim() && f.valor.trim());
  const puntos = (d.puntos ?? []).filter((p) => p.trim().length > 0);
  // En un correo una ruta relativa no sirve: si no hay origen configurado, se usa la dirección pública de la app.
  const origen = (d.origen ?? resolverAppOrigin()).replace(/\/+$/, "") || ORIGEN_RESPALDO;
  const fecha = fechaLarga(d.fecha ?? new Date());
  const insignia = d.categoria ?? d.etiquetaEncabezado ?? "Aviso automático";
  const iconoInsignia: IconoCorreo = d.iconoCategoria ?? (/segur/i.test(insignia) ? "escudo" : "campana");
  const tituloAcciones = d.tituloAcciones ?? "Acciones recomendadas";

  // Logo sobre placa blanca (568×152): en modo oscuro sigue legible sin CSS.
  const logo = (alto: number) => {
    const ancho = Math.round((alto * 568) / 152);
    return `<img src="${esc(`${origen}/marca/obrapro-email-placa.png`)}" width="${ancho}" height="${alto}" alt="OBRA PRO" style="display:block;border:0;outline:none;height:${alto}px;width:${ancho}px;font-size:${Math.round(alto / 3)}px;font-weight:800;color:${NEGRO};" />`;
  };

  const alinear = d.parrafosCentrados ? "center" : "left";
  const htmlSaludo = d.saludo
    ? `<p class="op-texto" style="margin:0 0 14px;font-size:17px;font-weight:700;color:${NEGRO};line-height:1.5;text-align:${alinear};">${esc(d.saludo)}</p>`
    : "";
  const htmlParrafos = parrafos
    .map(
      (p) =>
        `<p class="op-texto" style="margin:0 0 18px;font-size:16px;color:${GRIS_TEXTO};line-height:1.6;white-space:pre-line;text-align:${alinear};">${textoConNegrita(p)}</p>`,
    )
    .join("");
  const htmlSubtitulo = d.subtitulo
    ? `<p class="op-sub op-texto" style="margin:0 0 20px;font-size:22px;font-weight:400;color:${GRIS_TEXTO};line-height:1.35;text-align:center;">${textoConNegrita(d.subtitulo)}</p>`
    : "";
  const htmlFecha =
    d.mostrarFecha === false
      ? ""
      : `<p class="op-suave" style="margin:0 0 20px;font-size:13px;color:${GRIS_SUAVE};line-height:1.4;text-align:center;">${esc(fecha)}</p>`;
  const htmlEnlaces = enlaces.length
    ? `<p style="margin:0 0 22px;font-size:14px;line-height:1.8;text-align:center;">${enlaces
        .map((e) => `<a href="${esc(e.url)}" class="op-texto" style="color:${NEGRO};font-weight:700;">${esc(e.texto)}</a>`)
        .join(` <span class="op-suave" style="color:${GRIS_SUAVE};">&nbsp;&middot;&nbsp;</span> `)}</p>`
    : "";
  const htmlNota = d.nota
    ? `<p class="op-suave" style="margin:14px 0 0;font-size:12px;color:${GRIS_SUAVE};line-height:1.6;word-break:break-word;">${esc(d.nota)}</p>`
    : "";
  const htmlPreheader = d.preheader
    ? `<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">${esc(d.preheader)}${"&#8199;&#65279;&#847;".repeat(60)}</div>`
    : "";
  const htmlPieDestino = d.destinatario ? ` a ${esc(d.destinatario)}` : "";
  const notaRespuesta =
    d.notaPie?.trim() ||
    (d.respondible ? "Si tienes dudas, puedes responder a este correo." : "Por seguridad, no respondas a este mensaje.");
  const enlacePie = (texto: string, url: string) =>
    `<a href="${esc(url)}" class="op-texto" style="color:${GRIS_TEXTO};text-decoration:none;">${esc(texto)}</a>`;
  const separadorPie = `<span class="op-suave" style="color:#A3A39D;">&nbsp;&nbsp;&middot;&nbsp;&nbsp;</span>`;
  const urlSeguridad = `${origen}/dashboard/configuracion/seguridad`;

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="format-detection" content="telephone=no, date=no, address=no, email=no" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>${esc(d.titulo)} · OBRA PRO</title>
  <style>${ESTILOS_BASE}</style>
  <style>${ESTILOS_OSCURO}</style>
  <!--[if mso]><style>table,td,p,a,h1,h2,span{font-family:'Segoe UI',Arial,sans-serif !important;}</style><![endif]-->
</head>
<body class="op-fondo" style="margin:0;padding:0;background:${FONDO_PAGINA};font-family:${FUENTE};">
  ${htmlPreheader}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="op-fondo" style="background:${FONDO_PAGINA};">
    <tr>
      <td align="center" style="padding:28px 12px;">
        <!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" class="op-contenedor" style="width:100%;max-width:600px;background:#FFFFFF;border:1px solid ${LINEA};border-radius:18px;border-collapse:separate;">
          <tr>
            <td align="center" class="op-pad" style="padding:36px 40px 8px;">
              <table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr><td>${logo(60)}</td></tr></table>
            </td>
          </tr>
          <tr>
            <td class="op-pad" style="padding:28px 40px 32px;font-family:${FUENTE};">
              <table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto 22px;border-collapse:separate;">
                <tr>
                  <td class="op-insignia" style="border:1px solid #DCDCD7;background:#F6F6F3;border-radius:999px;padding:5px 16px 5px 6px;">
                    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
                      <td valign="middle" style="padding-right:8px;">${circuloIcono(origen, iconoInsignia, 24)}</td>
                      <td valign="middle" class="op-texto op-insignia-texto" style="font-size:12px;line-height:1;font-weight:600;letter-spacing:0.18em;text-transform:uppercase;color:${GRIS_TEXTO};">${esc(insignia)}</td>
                    </tr></table>
                  </td>
                </tr>
              </table>
              <h1 class="op-h1 op-texto" style="margin:0 0 12px;font-size:44px;font-weight:800;color:${NEGRO};line-height:1.1;letter-spacing:-0.03em;text-align:center;">${esc(d.titulo)}</h1>
              ${htmlSubtitulo}
              ${htmlFecha}
              <div style="height:8px;line-height:8px;font-size:0;">&nbsp;</div>
              ${htmlSaludo}
              ${htmlParrafos}
              ${bloqueResumen(d.resumen)}
              ${bloqueTabla(d.tabla)}
              ${bloqueFilas(filas, origen, d.tono ? tono.color : null)}
              ${bloquePuntos(puntos, tono.color)}
              ${bloqueBotones(boton, botonSec)}
              ${htmlEnlaces}
              ${bloqueAcciones(tituloAcciones, acciones, origen)}
              ${bloqueEnlaceDestacado(destacado, origen)}
              ${bloqueAlerta(d.alerta, origen)}
              ${htmlNota}
            </td>
          </tr>
          <tr>
            <td class="op-pad" style="padding:0 40px;">
              <div class="op-borde" style="border-top:1px solid ${LINEA};height:1px;line-height:1px;font-size:0;">&nbsp;</div>
            </td>
          </tr>
          <tr>
            <td align="center" class="op-pad" style="padding:26px 40px 30px;font-family:${FUENTE};">
              <table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr><td>${logo(42)}</td></tr></table>
              <p style="margin:16px 0 12px;font-size:14px;line-height:1.5;">${enlacePie("Seguridad", urlSeguridad)}${separadorPie}${enlacePie("Términos", `${origen}/legal/terminos`)}${separadorPie}${enlacePie("Privacidad", `${origen}/legal/privacidad`)}</p>
              <p class="op-suave" style="margin:0;font-size:12px;color:${GRIS_SUAVE};line-height:1.6;">Este correo fue enviado automáticamente por OBRA PRO${htmlPieDestino}.<br/>${esc(notaRespuesta)}</p>
            </td>
          </tr>
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;

  const lineas: string[] = [];
  lineas.push(`OBRA PRO · ${insignia} · ${fecha}`, "");
  if (d.categoria) lineas.push(d.categoria.toUpperCase());
  lineas.push(d.titulo);
  if (d.subtitulo) lineas.push(quitarNegrita(d.subtitulo));
  lineas.push("");
  if (d.saludo) lineas.push(d.saludo);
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
  for (const f of filas) lineas.push(`${f.etiqueta}: ${f.valor}`);
  for (const p of puntos) lineas.push(`- ${quitarNegrita(p)}`);
  if (filas.length + puntos.length > 0) lineas.push("");
  if (boton) lineas.push(`${boton.texto}: ${boton.url}`);
  if (botonSec) lineas.push(`${botonSec.texto}: ${botonSec.url}`);
  if (boton || botonSec) lineas.push("");
  for (const e of enlaces) lineas.push(`${e.texto}: ${e.url}`);
  if (enlaces.length > 0) lineas.push("");
  if (acciones.length > 0) {
    lineas.push(tituloAcciones.toUpperCase());
    for (const a of acciones) lineas.push(`- ${a.texto}${a.descripcion ? ` (${a.descripcion})` : ""}: ${a.url}`);
    lineas.push("");
  }
  if (destacado) lineas.push(`${destacado.texto}: ${destacado.url}`, "");
  if (d.alerta?.texto.trim()) lineas.push(quitarNegrita(d.alerta.texto), "");
  if (d.nota) lineas.push(d.nota, "");
  lineas.push(
    `Este correo fue enviado automáticamente por OBRA PRO${d.destinatario ? ` a ${d.destinatario}` : ""}. ${notaRespuesta}`,
  );
  lineas.push(`Seguridad: ${urlSeguridad} · Términos: ${origen}/legal/terminos · Privacidad: ${origen}/legal/privacidad`);

  return { html, texto: lineas.join("\n") };
}
