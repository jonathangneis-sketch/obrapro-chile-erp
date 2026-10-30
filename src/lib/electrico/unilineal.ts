/**
 * Esquema unilineal automático del tablero — RIC N°18 6.3.15.
 *
 * RIC N°18 6.3.15: «Todo proyecto debe contener un diagrama unilineal que
 * muestre los detalles desde la acometida hasta la última protección de la
 * instalación» (alimentadores, secciones, canalizaciones, protecciones con su
 * corriente nominal y número de polos, distribución de circuitos y sistema de
 * puesta a tierra con su resistencia — 6.3.15.1 a 6.3.15.6).
 *
 * Funciones puras: `entradaUnilinealDesdeAuditoria` toma lo que el motor del
 * cuadro de cargas ya dimensionó y `dibujarUnilineal` devuelve un SVG (texto)
 * que usa `currentColor`, de modo que hereda el color del tema donde se
 * inserte. Lo que no está declarado se rotula «verificar», nunca se inventa.
 * Marca, modelo, poder de ruptura (Icu) y curva (6.3.15.3) los declara el
 * proyectista (módulo `protecciones`): el diagrama los rotula tal cual y, si no
 * están, escribe «por declarar» y los lista como pendientes; nunca los supone.
 * El largo del alimentador es obligatorio para exportar (`bloqueosExportacion`).
 */

import type { TableroAuditResult } from "@/lib/engines/electric";
import { seccionPEProteccion } from "@/lib/electrico/pliegos/conductores";
import { AVISO_BORRADOR_CORTO } from "@/lib/electrico/avisoBorrador";
import { camposCajetin, type CajetinUnilineal } from "@/lib/electrico/cajetin";
import { FUENTE_PE } from "@/lib/electrico/criterioPE";
import type { EstimacionIcc } from "@/lib/electrico/iccTablero";
import {
  etiquetaCurvaIcu,
  etiquetaCurvaIcuCorta,
  etiquetaMarcaModelo,
  etiquetaMarcaModeloCorta,
  normalizarProteccion,
  pendientesProtecciones,
  proteccionCompleta,
  type ProteccionDeclarada,
  type ProteccionGuardada,
} from "@/lib/electrico/protecciones";

export const FUENTE_UNILINEAL = "RIC N°18 6.3.15";

export interface CircuitoUnilineal {
  id: string;
  nombre: string;
  polos: 1 | 3;
  amperes: number;
  seccionMm2: number;
  peMm2: number;
  /** Diámetro nominal del ducto (mm); null si no se conoce. */
  ductoMm: number | null;
  largoM: number;
  potenciaW: number;
  /** Marca, modelo, Icu y curva declarados; sin declarar = «por declarar». */
  proteccion: ProteccionDeclarada;
}

export interface DiferencialUnilineal {
  id: string;
  amperes: number;
  sensibilidadMa: number;
  circuitos: string[];
}

export interface EntradaUnilineal {
  tablero: string;
  fases: 1 | 3;
  generalAmperes: number | null;
  alimentadorSeccionMm2?: number;
  /** Largo del alimentador (m); obligatorio para exportar. */
  alimentadorLargoM?: number;
  /** Interruptor general: marca, modelo, Icu. */
  proteccionGeneral: ProteccionDeclarada;
  diferenciales: DiferencialUnilineal[];
  circuitos: CircuitoUnilineal[];
  esquemaTierra?: string;
  resistenciaTierraOhm?: number;
  /** Cajetín: proyecto, propietario, profesional, lámina y fecha. */
  cajetin?: CajetinUnilineal;
  /** Icc estimada en el tablero (a partir de la Icc declarada del empalme). */
  icc?: EstimacionIcc;
}

export interface Unilineal {
  svg: string;
  ancho: number;
  alto: number;
  /** Datos que el diagrama no pudo rotular con un valor declarado. */
  pendientes: string[];
}

const ANCHO_COLUMNA = 96;
const MARGEN = 24;
const ALTO = 464;
const Y_CAJETIN = 332;
const ALTO_FILA_CAJETIN = 21;

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const num = (n: number) =>
  n.toLocaleString("es-CL", { maximumFractionDigits: 1 });
const corto = (s: string, n = 14) =>
  s.length > n ? `${s.slice(0, n - 1)}…` : s;

function texto(x: number, y: number, t: string, extra = ""): string {
  return `<text x="${x}" y="${y}" text-anchor="middle" fill="currentColor" ${extra}>${esc(t)}</text>`;
}
function linea(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  ancho = 1.2,
): string {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-width="${ancho}"/>`;
}
function caja(cx: number, y: number, w: number, h: number): string {
  return `<rect x="${cx - w / 2}" y="${y}" width="${w}" height="${h}" fill="none" stroke="currentColor" stroke-width="1.2"/>`;
}

/** Mapea el resultado del motor del cuadro de cargas a la entrada del diagrama. */
export function entradaUnilinealDesdeAuditoria(
  audit: Pick<TableroAuditResult, "computedTablero">,
  extra: Pick<
    EntradaUnilineal,
    | "alimentadorSeccionMm2"
    | "alimentadorLargoM"
    | "esquemaTierra"
    | "resistenciaTierraOhm"
    | "cajetin"
    | "icc"
  > & {
    tablero?: string;
    /** Protecciones declaradas por id de circuito. */
    protecciones?: Record<string, ProteccionGuardada | undefined>;
    proteccionGeneral?: ProteccionGuardada;
  } = {},
): EntradaUnilineal {
  const t = audit.computedTablero;
  return {
    tablero: extra.tablero ?? "T.D.A.",
    fases: t.phases === 3 ? 3 : 1,
    generalAmperes: t.circuits.length > 0 ? t.disyuntorGeneralAmp : null,
    alimentadorSeccionMm2: extra.alimentadorSeccionMm2,
    alimentadorLargoM: extra.alimentadorLargoM,
    proteccionGeneral: normalizarProteccion(extra.proteccionGeneral, false),
    esquemaTierra: extra.esquemaTierra,
    resistenciaTierraOhm: extra.resistenciaTierraOhm,
    cajetin: extra.cajetin,
    icc: extra.icc,
    diferenciales: t.diferenciales.map((d) => ({
      id: d.id,
      amperes: d.capacidadAmp,
      sensibilidadMa: d.sensibilidadMa,
      circuitos: [...d.circuitIds],
    })),
    circuitos: t.circuits.map((c) => {
      const m = /^pvc_(\d+)$/.exec(c.canalizacionId);
      return {
        id: c.id,
        nombre: c.name || c.id,
        polos: c.phases === 3 ? 3 : 1,
        amperes: c.disyuntorAmp,
        seccionMm2: c.sectionMm2,
        peMm2: seccionPEProteccion(c.sectionMm2),
        ductoMm: m ? Number(m[1]) : null,
        largoM: c.lengthMeters,
        potenciaW: c.powerWatts,
        proteccion: normalizarProteccion(
          extra.protecciones?.[c.id],
          c.type === "ALUMBRADO",
        ),
      };
    }),
  };
}

/** Lo que impide exportar el unilineal (SVG/DXF): vacío = se puede exportar. */
export function bloqueosExportacion(e: EntradaUnilineal): string[] {
  const out: string[] = [];
  if (!(typeof e.alimentadorLargoM === "number" && e.alimentadorLargoM > 0)) {
    out.push(
      "Falta el largo del alimentador: declararlo en «Datos» (sin él no se verifica la caída de tensión del alimentador).",
    );
  }
  if (e.circuitos.length === 0) out.push("No hay circuitos completos.");
  return out;
}

/** Pendientes de protecciones declaradas (circuitos + general). */
export function pendientesDeProtecciones(e: EntradaUnilineal): string[] {
  return pendientesProtecciones([
    { nombre: "General", proteccion: e.proteccionGeneral, esGeneral: true },
    ...e.circuitos.map((c) => ({ nombre: c.nombre, proteccion: c.proteccion })),
  ]);
}

/**
 * Dibuja el unilineal: empalme → medidor → alimentador → protección general →
 * barra → diferenciales → disyuntores → circuitos, con el pie de tierra.
 */
export function dibujarUnilineal(e: EntradaUnilineal): Unilineal {
  const pendientes: string[] = [];
  const n = e.circuitos.length;
  const ancho = Math.max(360, MARGEN * 2 + Math.max(n, 1) * ANCHO_COLUMNA);
  const cx = ancho / 2;
  const colX = (i: number) => MARGEN + ANCHO_COLUMNA / 2 + i * ANCHO_COLUMNA;
  const polosGen = e.fases === 3 ? 4 : 2;
  const partes: string[] = [];

  partes.push(
    texto(
      cx,
      16,
      `ESQUEMA UNILINEAL · ${e.tablero} · ${FUENTE_UNILINEAL}`,
      'font-weight="700"',
    ),
  );
  partes.push(
    caja(cx, 26, 150, 20),
    texto(
      cx,
      40,
      `Empalme ${e.fases === 3 ? "trifásico 380 V" : "monofásico 220 V"}`,
    ),
  );
  partes.push(linea(cx, 46, cx, 58));
  partes.push(
    `<circle cx="${cx}" cy="67" r="9" fill="none" stroke="currentColor" stroke-width="1.2"/>`,
    texto(cx, 70, "kWh", 'font-size="8"'),
  );
  partes.push(linea(cx, 76, cx, 96));
  if (e.alimentadorSeccionMm2 === undefined)
    pendientes.push("Sección del alimentador");
  if (!e.alimentadorLargoM) pendientes.push("Largo del alimentador");
  const largoTxt = e.alimentadorLargoM
    ? ` · ${num(e.alimentadorLargoM)} m`
    : "";
  partes.push(
    `<text x="${cx + 8}" y="90" fill="currentColor" font-size="9">${esc(
      e.alimentadorSeccionMm2 === undefined
        ? `Alimentador: sección por verificar${largoTxt}`
        : `Alimentador ${num(e.alimentadorSeccionMm2)} mm²${largoTxt}`,
    )}</text>`,
  );
  if (!e.alimentadorLargoM)
    partes.push(
      `<text x="${cx + 8}" y="80" fill="currentColor" font-size="9" font-weight="700">${esc(
        "Largo del alimentador: por declarar",
      )}</text>`,
    );
  // Protección general declarada (a la izquierda de la bajada).
  partes.push(
    `<text x="${cx - 12}" y="76" text-anchor="end" fill="currentColor" font-size="9">${esc(
      `IG ${corto(etiquetaMarcaModelo(e.proteccionGeneral), 30)}`,
    )}</text>`,
    `<text x="${cx - 12}" y="86" text-anchor="end" fill="currentColor" font-size="9">${esc(
      etiquetaCurvaIcu(e.proteccionGeneral),
    )}</text>`,
  );
  if (e.generalAmperes === null) pendientes.push("Protección general");
  partes.push(
    caja(cx, 96, 170, 22),
    texto(
      cx,
      111,
      e.generalAmperes === null
        ? "General: verificar"
        : `General ${polosGen}×${e.generalAmperes} A · corte omnipolar`,
    ),
  );
  partes.push(linea(cx, 118, cx, 130));
  const xIni = n > 0 ? colX(0) : cx;
  const xFin = n > 0 ? colX(n - 1) : cx;
  partes.push(linea(Math.min(xIni, cx), 130, Math.max(xFin, cx), 130, 2.4));

  const indice = new Map(e.circuitos.map((c, i) => [c.id, i]));
  const conDif = new Set<string>();
  for (const d of e.diferenciales) {
    const cols = d.circuitos
      .map((id) => indice.get(id))
      .filter((i): i is number => i !== undefined);
    if (cols.length === 0) continue;
    cols.forEach((i) => conDif.add(e.circuitos[i].id));
    const a = colX(Math.min(...cols));
    const b = colX(Math.max(...cols));
    const dx = (a + b) / 2;
    partes.push(linea(dx, 130, dx, 142));
    partes.push(
      caja(dx, 142, 88, 20),
      texto(
        dx,
        156,
        `${polosGen}×${d.amperes} A ${d.sensibilidadMa} mA`,
        'font-size="9"',
      ),
    );
    partes.push(linea(dx, 162, dx, 174));
    partes.push(linea(Math.min(a, dx), 174, Math.max(b, dx), 174, 1.6));
  }

  e.circuitos.forEach((c, i) => {
    const x = colX(i);
    const desde = conDif.has(c.id) ? 174 : 130;
    partes.push(linea(x, desde, x, 186));
    partes.push(
      caja(x, 186, 64, 18),
      texto(x, 199, `${c.polos}×${c.amperes} A`, 'font-size="9"'),
    );
    partes.push(linea(x, 204, x, 216));
    partes.push(
      `<circle cx="${x}" cy="226" r="10" fill="none" stroke="currentColor" stroke-width="1.2"/>`,
    );
    partes.push(
      texto(x, 230, String(i + 1), 'font-size="10" font-weight="700"'),
    );
    partes.push(texto(x, 252, corto(c.nombre), 'font-size="9"'));
    partes.push(
      texto(
        x,
        265,
        `${num(c.seccionMm2)} + PE ${num(c.peMm2)} mm²`,
        'font-size="9"',
      ),
    );
    if (c.ductoMm === null) pendientes.push(`Ducto del circuito ${c.nombre}`);
    partes.push(
      texto(
        x,
        278,
        `${c.ductoMm === null ? "Ducto: verificar" : `PVC ${c.ductoMm} mm`} · ${num(c.largoM)} m`,
        'font-size="9"',
      ),
    );
    partes.push(texto(x, 291, `${num(c.potenciaW)} W`, 'font-size="9"'));
    partes.push(
      texto(x, 304, etiquetaMarcaModeloCorta(c.proteccion), 'font-size="9"'),
      texto(x, 317, etiquetaCurvaIcuCorta(c.proteccion), 'font-size="9"'),
    );
  });
  if (!conDif.size && n > 0) pendientes.push("Protección diferencial");

  const tierra =
    e.resistenciaTierraOhm === undefined
      ? "R por verificar"
      : `R ${num(e.resistenciaTierraOhm)} Ω`;
  if (e.resistenciaTierraOhm === undefined)
    pendientes.push("Resistencia de puesta a tierra");
  if (!e.esquemaTierra) pendientes.push("Esquema de conexión a tierra");
  const protPend = pendientesDeProtecciones(e);
  if (protPend.length > 0)
    pendientes.push("Marca, modelo o Icu de las protecciones");
  const iccTxt = e.icc
    ? e.icc.iccTableroKA === null
      ? "Icc: por declarar"
      : `Icc estimada en tablero ${num(e.icc.iccTableroKA)} kA`
    : "Icc: por declarar";
  if (!e.icc || e.icc.iccTableroKA === null)
    pendientes.push("Icc del empalme (la informa la distribuidora)");

  // Cajetín: 3 filas × 2 columnas, ancho completo.
  const xCaj = MARGEN;
  const wCaj = ancho - MARGEN * 2;
  const campos = camposCajetin(e.cajetin);
  partes.push(
    `<rect x="${xCaj}" y="${Y_CAJETIN}" width="${wCaj}" height="${ALTO_FILA_CAJETIN * 3}" fill="none" stroke="currentColor" stroke-width="1.2"/>`,
    linea(xCaj + wCaj / 2, Y_CAJETIN, xCaj + wCaj / 2, Y_CAJETIN + ALTO_FILA_CAJETIN * 3, 0.8),
    linea(xCaj, Y_CAJETIN + ALTO_FILA_CAJETIN, xCaj + wCaj, Y_CAJETIN + ALTO_FILA_CAJETIN, 0.8),
    linea(xCaj, Y_CAJETIN + ALTO_FILA_CAJETIN * 2, xCaj + wCaj, Y_CAJETIN + ALTO_FILA_CAJETIN * 2, 0.8),
  );
  const maxChars = Math.max(10, Math.floor((wCaj / 2 - 8) / 5.4) - 12);
  campos.forEach((c, i) => {
    const col = i % 2;
    const fila = Math.floor(i / 2);
    const x = xCaj + col * (wCaj / 2) + 6;
    const y = Y_CAJETIN + fila * ALTO_FILA_CAJETIN + 14;
    partes.push(
      `<text x="${x}" y="${y}" fill="currentColor" font-size="9"><tspan font-weight="700">${esc(c.etiqueta)}: </tspan>${esc(corto(c.valor, maxChars))}</text>`,
    );
  });

  const pie = (y: number, t: string, extra = 'opacity="0.8"') =>
    `<text x="${MARGEN}" y="${y}" fill="currentColor" font-size="9" ${extra}>${esc(t)}</text>`;
  const protOk =
    protPend.length === 0 &&
    e.circuitos.every((c) => proteccionCompleta(c.proteccion));
  partes.push(
    pie(
      ALTO - 52,
      `Tierra: ${e.esquemaTierra ?? "esquema por verificar"} · ${tierra}`,
    ),
    pie(
      ALTO - 40,
      `PE por circuito: criterio ${FUENTE_PE} (propuesta, verificar RIC N°06)`,
    ),
    pie(
      ALTO - 28,
      `${iccTxt} · ${
        protOk
          ? "Protecciones: marca, modelo, curva e Icu declarados"
          : "Protecciones: marca, modelo o Icu s/d (sin declarar)"
      }`,
    ),
    pie(ALTO - 12, AVISO_BORRADOR_CORTO, 'font-weight="700"'),
  );

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${ALTO}" width="${ancho}" height="${ALTO}" font-family="ui-monospace, Menlo, monospace" font-size="10" role="img" aria-label="${esc(`Esquema unilineal ${e.tablero}`)}">${partes.join("")}</svg>`;
  return { svg, ancho, alto: ALTO, pendientes };
}
