/**
 * Unilineal del T.D.A. (RIC N°18 6.3.15) como DXF R12 ASCII, para abrirlo en
 * AutoCAD, LibreCAD o DraftSight y completarlo en el plano DWG del proyectista.
 *
 * Función pura y determinista: mismo `EntradaUnilineal` → mismo texto. Los
 * rótulos salen de los valores ya calculados o declarados; lo que falta se
 * rotula «por declarar» / «por medir» y se devuelve en `pendientes`, nunca
 * se inventa. DXF R12 es ASCII: se quitan tildes y «²» → «2».
 */

import {
  bloqueosExportacion,
  pendientesDeProtecciones,
  type EntradaUnilineal,
} from "@/lib/electrico/unilineal";
import { AVISO_BORRADOR_ASCII } from "@/lib/electrico/avisoBorrador";
import { camposCajetin } from "@/lib/electrico/cajetin";
import { FUENTE_PE } from "@/lib/electrico/criterioPE";
import {
  etiquetaCurvaIcu,
  etiquetaMarcaModelo,
} from "@/lib/electrico/protecciones";

export interface UnilinealDxf {
  dxf: string;
  nombreArchivo: string;
  /** Datos sin declarar que el CAD deja como «por declarar». */
  pendientes: string[];
  /**
   * Lo que impide exportar (p. ej. falta el largo del alimentador). Con
   * bloqueos, la pantalla no ofrece la descarga; el texto se arma igual para
   * poder probarlo.
   */
  bloqueos: string[];
}

const PASO = 70;
const X0 = 40;

function ascii(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/²/g, "2")
    .replace(/Ω/g, "Ohm")
    .replace(/°/g, "")
    .replace(/[^\x20-\x7e]/g, "?")
    .replace(/\s+/g, " ")
    .trim();
}

const n3 = (n: number) => (Math.round(n * 1000) / 1000).toString();
const val = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1, useGrouping: false });

export function unilinealADxf(e: EntradaUnilineal): UnilinealDxf {
  const pendientes: string[] = [];
  const n = Math.max(e.circuitos.length, 1);
  const mono = e.fases === 1;
  const lineas: number[][] = [];
  const circulos: number[][] = [];
  const textos: Array<[number, number, number, string]> = [];
  const L = (x1: number, y1: number, x2: number, y2: number) => lineas.push([x1, y1, x2, y2]);
  const C = (x: number, y: number, r: number) => circulos.push([x, y, r]);
  const T = (x: number, y: number, h: number, s: string) => textos.push([x, y, h, ascii(s)]);

  const mx = X0 + (n * PASO) / 2;
  T(mx, 280, 3.5, "ESQUEMA UNILINEAL");
  L(mx - 50, 275, mx + 50, 275);

  // Alimentador
  L(mx, 268, mx, 220);
  if (e.alimentadorSeccionMm2 === undefined) pendientes.push("sección del alimentador");
  T(
    mx + 6,
    255,
    2.2,
    `Cu ${e.alimentadorSeccionMm2 === undefined ? "por declarar" : `${val(e.alimentadorSeccionMm2)} mm2`} ${mono ? "F+N" : "3F+N"} - L ${e.alimentadorLargoM ? `${val(e.alimentadorLargoM)} m` : "por declarar"}`,
  );
  if (!e.alimentadorLargoM) pendientes.push("largo del alimentador");

  // Protección general
  if (e.generalAmperes === null) pendientes.push("interruptor general");
  C(mx, 210, 3);
  L(mx - 8, 200, mx, 210);
  L(mx, 210, mx + 8, 200);
  L(mx, 200, mx, 185);
  T(mx + 10, 205, 2.2, e.generalAmperes === null ? "IG por declarar" : `${mono ? 2 : 3}x${val(e.generalAmperes)}A`);
  T(mx + 10, 198, 1.8, etiquetaMarcaModelo(e.proteccionGeneral));
  T(mx + 10, 191, 1.8, etiquetaCurvaIcu(e.proteccionGeneral));

  // Caja del tablero y barra
  const bl = X0 - 15;
  const br = X0 + n * PASO + 15;
  L(bl, 180, br, 180);
  L(br, 180, br, 40);
  L(br, 40, bl, 40);
  L(bl, 40, bl, 180);
  T(bl + 4, 172, 2.8, e.tablero);
  const busY = 155;
  L(bl + 20, busY, br - 20, busY);

  const difDe = new Map<string, string>();
  for (const d of e.diferenciales) {
    for (const c of d.circuitos) difDe.set(c, `${val(d.amperes)}A/${val(d.sensibilidadMa)}mA`);
  }
  e.circuitos.forEach((c, i) => {
    const cx = X0 + i * PASO + PASO / 2;
    L(cx, busY, cx, 130);
    L(cx - 12, 130, cx + 12, 130);
    L(cx - 12, 118, cx + 12, 118);
    L(cx - 12, 130, cx - 12, 118);
    L(cx + 12, 130, cx + 12, 118);
    const dif = difDe.get(c.id);
    if (!dif) pendientes.push(`diferencial del circuito ${i + 1}`);
    T(cx, 124, 1.8, dif ? `DIF ${dif}` : "DIF por declarar");
    L(cx, 118, cx, 100);
    C(cx, 100, 2.5);
    L(cx - 7, 90, cx, 100);
    L(cx, 100, cx + 7, 90);
    T(cx, 82, 2, `${c.polos}x${val(c.amperes)}A`);
    L(cx, 90, cx, 70);
    C(cx, 58, 10);
    T(cx, 56, 2.5, String(i + 1));
    T(cx, 42, 2, c.nombre.slice(0, 16));
    T(cx, 34, 1.8, `${val(c.seccionMm2)} mm2${c.ductoMm ? ` D${c.ductoMm}` : ""}`);
    T(cx, 26, 1.8, etiquetaMarcaModelo(c.proteccion).slice(0, 30));
    T(cx, 19, 1.8, etiquetaCurvaIcu(c.proteccion));
  });

  // Puesta a tierra
  const gx = bl - 35;
  L(bl, 55, gx, 55);
  C(gx, 55, 4);
  L(gx, 55, gx, 30);
  L(gx - 10, 30, gx + 10, 30);
  L(gx - 7, 25, gx + 7, 25);
  L(gx - 4, 20, gx + 4, 20);
  T(gx, 12, 2, "T.P.");
  if (e.esquemaTierra === undefined) pendientes.push("esquema de tierra");
  if (e.resistenciaTierraOhm === undefined) pendientes.push("resistencia de puesta a tierra");
  T(
    X0,
    8,
    1.8,
    `Rpt=${e.resistenciaTierraOhm === undefined ? "por medir" : `${val(e.resistenciaTierraOhm)} Ohm`} - ${e.esquemaTierra ?? "esquema por declarar"} - RIC N18 6.3.15`,
  );

  T(X0, 1, 1.8, AVISO_BORRADOR_ASCII);

  // Criterio del PE e Icc
  T(X0, -4, 1.8, `PE por circuito: criterio ${FUENTE_PE} (propuesta, verificar RIC N06)`);
  const iccKa = e.icc?.iccTableroKA ?? null;
  T(X0, -9, 1.8, iccKa === null ? "Icc: por declarar (la informa la distribuidora)" : `Icc estimada en tablero ${val(iccKa)} kA (estimacion, verificar con la distribuidora)`);
  if (iccKa === null) pendientes.push("Icc del empalme");

  // Cajetin: 3 filas x 2 columnas bajo el tablero
  const cx0 = bl;
  const cw = br - bl;
  const fh = 9;
  const cy0 = -30;
  L(cx0, cy0, cx0 + cw, cy0);
  L(cx0, cy0 - fh, cx0 + cw, cy0 - fh);
  L(cx0, cy0 - fh * 2, cx0 + cw, cy0 - fh * 2);
  L(cx0, cy0 - fh * 3, cx0 + cw, cy0 - fh * 3);
  L(cx0, cy0, cx0, cy0 - fh * 3);
  L(cx0 + cw, cy0, cx0 + cw, cy0 - fh * 3);
  L(cx0 + cw / 2, cy0, cx0 + cw / 2, cy0 - fh * 3);
  camposCajetin(e.cajetin).forEach((c, i) => {
    const fila = Math.floor(i / 2);
    const col = i % 2;
    T(cx0 + cw / 4 + col * (cw / 2), cy0 - fila * fh - 6, 1.8, `${c.etiqueta}: ${c.valor}`.slice(0, 48));
  });
  const protPend = pendientesDeProtecciones(e);
  if (protPend.length > 0) pendientes.push("marca, modelo o Icu de las protecciones");

  let d = "0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n";
  d += "0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n70\n2\n0\nLAYER\n2\n0\n70\n0\n62\n7\n6\nCONTINUOUS\n0\nLAYER\n2\nUNILINEAL\n70\n0\n62\n7\n6\nCONTINUOUS\n0\nENDTAB\n0\nENDSEC\n";
  d += "0\nSECTION\n2\nENTITIES\n";
  for (const [x1, y1, x2, y2] of lineas) {
    d += `0\nLINE\n8\nUNILINEAL\n10\n${n3(x1)}\n20\n${n3(y1)}\n30\n0\n11\n${n3(x2)}\n21\n${n3(y2)}\n31\n0\n`;
  }
  for (const [x, y, r] of circulos) {
    d += `0\nCIRCLE\n8\nUNILINEAL\n10\n${n3(x)}\n20\n${n3(y)}\n30\n0\n40\n${n3(r)}\n`;
  }
  for (const [x, y, h, s] of textos) {
    d += `0\nTEXT\n8\nUNILINEAL\n10\n${n3(x)}\n20\n${n3(y)}\n30\n0\n40\n${n3(h)}\n1\n${s}\n50\n0\n72\n1\n11\n${n3(x)}\n21\n${n3(y)}\n31\n0\n`;
  }
  d += "0\nENDSEC\n0\nEOF\n";

  return { dxf: d, nombreArchivo: "Esquema_Unilineal_RIC18.dxf", pendientes: [...new Set(pendientes)], bloqueos: bloqueosExportacion(e) };
}
