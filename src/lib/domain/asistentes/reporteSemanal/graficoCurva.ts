/**
 * Reporte del domingo — geometría de la curva S.
 *
 * Una sola función calcula dónde va cada punto para que la pantalla (SVG) y el
 * PDF (react-pdf `Svg`) dibujen EXACTAMENTE lo mismo. No decide colores ni
 * tipografías: devuelve coordenadas, marcas de los ejes y tramos continuos.
 *
 * Reglas honestas:
 *  - Un valor `null` corta la línea (no se une con el punto siguiente): no hay
 *    dato, no se interpola ni se supone 0.
 *  - Sin ningún punto con valor no hay gráfico (`vacia`): el llamador muestra el
 *    aviso de datos faltantes en vez de un eje en blanco.
 *  - El eje Y es siempre 0–100 %: una curva S comparable semana a semana.
 *  - El eje X es proporcional a los días calendario (la fecha de corte de un
 *    reporte a mitad de semana queda donde corresponde).
 */
import { diasEntre, esFechaISO } from "./semana";
import type { PuntoCurva } from "./tipos";

export interface Margenes {
  izq: number;
  der: number;
  sup: number;
  inf: number;
}

export interface PuntoXY {
  x: number;
  y: number;
}

export interface PuntoDibujado extends PuntoXY {
  fecha: string;
  valor: number;
}

export interface MarcaEje {
  /** Valor en el eje (Y: porcentaje; X: se usa `fecha`). */
  valor: number;
  fecha?: string;
  posicion: number;
  etiqueta: string;
}

export interface GeometriaCurva {
  ancho: number;
  alto: number;
  margen: Margenes;
  /** Área de trazado (dentro de los márgenes). */
  area: { x0: number; x1: number; y0: number; y1: number };
  marcasY: MarcaEje[];
  marcasX: MarcaEje[];
  /** Tramos continuos de la curva programada. */
  programado: PuntoXY[][];
  /** Tramos continuos del avance real. */
  real: PuntoXY[][];
  /** Puntos con valor del real (para marcarlos). */
  puntosReales: PuntoDibujado[];
  /** Posición X de la línea vertical de la semana reportada, o `null` si cae fuera. */
  xSemana: number | null;
  vacia: boolean;
}

export const MARGEN_CURVA: Margenes = { izq: 40, der: 14, sup: 12, inf: 26 };
const MAX_MARCAS_X = 6;

function fmtDM(iso: string): string {
  return `${iso.slice(8, 10)}-${iso.slice(5, 7)}`;
}

/** Parte la serie en tramos sin huecos (`null`). */
function tramos(puntos: { fecha: string; v: number | null }[], px: (f: string) => number, py: (v: number) => number): PuntoXY[][] {
  const out: PuntoXY[][] = [];
  let actual: PuntoXY[] = [];
  for (const p of puntos) {
    if (p.v === null || !Number.isFinite(p.v)) {
      if (actual.length > 0) out.push(actual);
      actual = [];
      continue;
    }
    actual.push({ x: px(p.fecha), y: py(p.v) });
  }
  if (actual.length > 0) out.push(actual);
  return out;
}

export function geometriaCurva(
  curva: PuntoCurva[],
  opciones: { ancho: number; alto: number; finSemana?: string | null; margen?: Margenes },
): GeometriaCurva {
  const margen = opciones.margen ?? MARGEN_CURVA;
  const ancho = Math.max(opciones.ancho, margen.izq + margen.der + 40);
  const alto = Math.max(opciones.alto, margen.sup + margen.inf + 40);
  const area = { x0: margen.izq, x1: ancho - margen.der, y0: margen.sup, y1: alto - margen.inf };

  const serie = curva
    .filter((p) => esFechaISO(p.fecha))
    .slice()
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const hayDatos = serie.some((p) => p.programado !== null || p.real !== null);

  const py = (v: number) => area.y1 - (Math.min(100, Math.max(0, v)) / 100) * (area.y1 - area.y0);
  const marcasY: MarcaEje[] = [0, 25, 50, 75, 100].map((v) => ({ valor: v, posicion: py(v), etiqueta: `${v} %` }));

  if (!hayDatos) {
    return { ancho, alto, margen, area, marcasY, marcasX: [], programado: [], real: [], puntosReales: [], xSemana: null, vacia: true };
  }

  const primera = serie[0].fecha;
  const ultima = serie[serie.length - 1].fecha;
  const total = diasEntre(primera, ultima);
  const px = (f: string) => (total <= 0 ? (area.x0 + area.x1) / 2 : area.x0 + (diasEntre(primera, f) / total) * (area.x1 - area.x0));

  // Marcas del eje X: hasta MAX_MARCAS_X fechas repartidas entre los puntos (siempre la primera y la última).
  const paso = Math.max(1, Math.ceil((serie.length - 1) / (MAX_MARCAS_X - 1)));
  const indices = new Set<number>();
  for (let i = 0; i < serie.length; i += paso) indices.add(i);
  indices.add(serie.length - 1);
  // Evita dos etiquetas pegadas al final.
  const ordenados = [...indices].sort((a, b) => a - b);
  if (ordenados.length >= 2 && ordenados[ordenados.length - 1] - ordenados[ordenados.length - 2] < paso / 2 && ordenados.length > 2) {
    ordenados.splice(ordenados.length - 2, 1);
  }
  const marcasX: MarcaEje[] = ordenados.map((i) => ({ valor: i, fecha: serie[i].fecha, posicion: px(serie[i].fecha), etiqueta: fmtDM(serie[i].fecha) }));

  const programado = tramos(serie.map((p) => ({ fecha: p.fecha, v: p.programado })), px, py);
  const real = tramos(serie.map((p) => ({ fecha: p.fecha, v: p.real })), px, py);
  const puntosReales: PuntoDibujado[] = serie
    .filter((p): p is PuntoCurva & { real: number } => p.real !== null && Number.isFinite(p.real))
    .map((p) => ({ fecha: p.fecha, valor: p.real, x: px(p.fecha), y: py(p.real) }));

  const fs = opciones.finSemana;
  const xSemana = fs && esFechaISO(fs) && fs >= primera && fs <= ultima ? px(fs) : null;

  return { ancho, alto, margen, area, marcasY, marcasX, programado, real, puntosReales, xSemana, vacia: false };
}

/** Atributo `points` de un `<polyline>` (2 decimales). */
export function puntosSvg(tramo: PuntoXY[]): string {
  return tramo.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
}

/**
 * Texto alternativo del gráfico (lector de pantalla y tabla de respaldo): solo
 * repite cifras del snapshot, no calcula nada nuevo.
 */
export function descripcionCurva(curva: PuntoCurva[]): string {
  const conReal = curva.filter((p) => p.real !== null);
  const conProg = curva.filter((p) => p.programado !== null);
  if (conReal.length === 0 && conProg.length === 0) return "Sin datos para dibujar la curva S.";
  const ult = conReal[conReal.length - 1];
  const progUlt = ult ? curva.find((p) => p.fecha === ult.fecha)?.programado ?? null : null;
  const partes = [`Curva S con ${curva.length} puntos semanales.`];
  if (ult && ult.real !== null) {
    partes.push(`Último avance real: ${String(ult.real).replace(".", ",")} % al ${ult.fecha.split("-").reverse().join("-")}.`);
    if (progUlt !== null) partes.push(`Programado a esa fecha: ${String(progUlt).replace(".", ",")} %.`);
  }
  if (conProg.length === 0) partes.push("No hay curva programada.");
  return partes.join(" ");
}
