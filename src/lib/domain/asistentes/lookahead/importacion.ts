/**
 * Importación de cronograma (Excel de P6 / MS Project) — parseo, mapeo de
 * columnas, validación y vista previa. PURO: recibe las filas ya leídas de la
 * hoja (`unknown[][]`, primera fila útil = encabezados) y no sabe nada de
 * exceljs ni de Firestore. La lectura del archivo está en `importacionExcel.ts`
 * y la escritura en `lookaheadClient.ts` (vía `estadoHerramientaService`).
 *
 * Alcance: los cuatro tipos de dependencia (FS/SS/FF/SF) y los desfases en días
 * se conservan. Los desfases en otra unidad (horas, semanas, %) no se pueden
 * representar: se ignoran y la vista previa lo advierte fila por fila. La
 * duración son los días hábiles de Chile entre el inicio y el término del
 * archivo, para que Programación muestre esas mismas fechas.
 */

import type { TipoVinculo, VinculoPredecesora } from "@/lib/domain/programacion/timelineEngine";
import {
  diasHabilesIncluidos,
  esDiaHabil,
  sumarDiasHabiles,
  type SemanaLaboral,
} from "@/lib/domain/programacion/calendarioChile";

import {
  compararFechas,
  desdeNumeroDeDia,
  esFechaISO,
  numeroDeDia,
} from "./fechas";

export type CampoImportacion = "id" | "nombre" | "inicio" | "fin" | "predecesoras" | "duracion" | "avance";

export const CAMPOS_OBLIGATORIOS: readonly CampoImportacion[] = ["id", "nombre", "inicio"];
export const MAX_FILAS_IMPORTACION = 5000;

const SINONIMOS: Record<CampoImportacion, string[]> = {
  id: ["id", "id tarea", "id de tarea", "id actividad", "id de actividad", "activity id", "task id", "unique id", "wbs", "codigo", "cod", "n", "nº", "n°", "numero", "no"],
  nombre: ["nombre", "nombre de tarea", "nombre tarea", "nombre de la tarea", "nombre de actividad", "nombre actividad", "actividad", "tarea", "task name", "activity name", "name", "descripcion", "description"],
  inicio: ["inicio", "fecha inicio", "fecha de inicio", "comienzo", "start", "start date", "early start", "planned start", "inicio planificado", "inicio previsto"],
  fin: ["fin", "termino", "fecha fin", "fecha termino", "fecha de termino", "finish", "end", "end date", "finish date", "early finish", "planned finish", "fin planificado", "fin previsto"],
  predecesoras: ["predecesoras", "predecesora", "predecessors", "predecessor", "preds", "dependencias", "antecesoras"],
  duracion: ["duracion", "duration", "dur", "duracion original", "original duration"],
  avance: ["% completado", "% completo", "% complete", "porcentaje completado", "avance", "% avance", "progress", "percent complete", "% terminado"],
};

export type Mapeo = Partial<Record<CampoImportacion, number>>;

export function normalizarEncabezado(h: unknown): string {
  return String(h ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9%°º ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Mapea cada campo al índice de la primera columna cuyo encabezado coincide con un sinónimo. */
export function detectarMapeo(encabezados: readonly unknown[]): Mapeo {
  const mapeo: Mapeo = {};
  const usadas = new Set<number>();
  const norm = encabezados.map(normalizarEncabezado);
  // Prioridad por orden de campos: id primero evita que «nombre» se lleve la columna del código.
  for (const campo of Object.keys(SINONIMOS) as CampoImportacion[]) {
    for (const sin of SINONIMOS[campo]) {
      const idx = norm.findIndex((h, i) => h === sin && !usadas.has(i));
      if (idx >= 0) {
        mapeo[campo] = idx;
        usadas.add(idx);
        break;
      }
    }
  }
  return mapeo;
}

/** Busca la fila de encabezados entre las primeras 15 (los exportes suelen traer títulos arriba). */
export function localizarEncabezados(filas: readonly (readonly unknown[])[]): number {
  let mejor = -1;
  let mejorPuntaje = 1; // exige al menos 2 campos reconocidos
  for (let i = 0; i < Math.min(15, filas.length); i++) {
    const puntaje = Object.keys(detectarMapeo(filas[i])).length;
    if (puntaje > mejorPuntaje) {
      mejor = i;
      mejorPuntaje = puntaje;
    }
  }
  return mejor;
}

// ── Fechas ───────────────────────────────────────────────────────────────────

const MESES: Record<string, number> = {
  ene: 1, jan: 1, feb: 2, mar: 3, abr: 4, apr: 4, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12, dec: 12,
};

export type FormatoFecha = "dmy" | "mdy";

/**
 * Cualquier fecha de una celda → "YYYY-MM-DD", o null si no se entiende.
 *  · Date (exceljs entrega las fechas como medianoche UTC): se lee en UTC.
 *  · Número: serie de Excel (días desde 1899-12-30).
 *  · Texto: "2026-10-12", "12-10-2026", "12/10/26", "12-Oct-26", "lun 12-10-26",
 *    "12-oct-26 A" (P6 marca las reales con A), "12-10-26 8:00".
 * Con dos números ≤ 12 se asume día/mes (formato chileno) salvo `formato: "mdy"`.
 */
export function parsearFechaCelda(valor: unknown, formato: FormatoFecha = "dmy"): string | null {
  if (valor === null || valor === undefined || valor === "") return null;
  if (valor instanceof Date) {
    if (Number.isNaN(valor.getTime())) return null;
    const f = `${String(valor.getUTCFullYear()).padStart(4, "0")}-${String(valor.getUTCMonth() + 1).padStart(2, "0")}-${String(valor.getUTCDate()).padStart(2, "0")}`;
    return esFechaISO(f) ? f : null;
  }
  if (typeof valor === "number") {
    if (!Number.isFinite(valor) || valor < 20000 || valor > 80000) return null; // 1954–2119
    return desdeNumeroDeDia(Math.floor(valor) + numeroDeDia("1899-12-30"));
  }
  if (typeof valor !== "string") return null;
  let t = valor.trim().toLowerCase();
  t = t.replace(/^(lun|mar|mie|mié|jue|vie|sab|sáb|dom|mon|tue|wed|thu|fri|sat|sun)[a-zé]*\.?,?\s+/, "");
  t = t.replace(/\s+\d{1,2}:\d{2}(:\d{2})?\s*(am|pm)?$/, "").replace(/\s*[a*]$/, "").trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(t);
  if (m) return normalizarYMD(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[-/. ]([a-zé]{3,})\.?[-/. ](\d{2,4})$/.exec(t);
  if (m) {
    const mes = MESES[m[2].slice(0, 3)];
    if (!mes) return null;
    return normalizarYMD(anio(m[3]), mes, Number(m[1]));
  }
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(t);
  if (m) {
    let d = Number(m[1]);
    let mes = Number(m[2]);
    if (d <= 12 && mes <= 12 && formato === "mdy") [d, mes] = [mes, d];
    else if (mes > 12 && d <= 12) [d, mes] = [mes, d]; // evidente mes/día
    return normalizarYMD(anio(m[3]), mes, d);
  }
  return null;
}

function anio(s: string): number {
  const n = Number(s);
  return s.length <= 2 ? 2000 + n : n;
}

function normalizarYMD(a: number, m: number, d: number): string | null {
  const f = `${String(a).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return esFechaISO(f) ? f : null;
}

// ── Predecesoras ─────────────────────────────────────────────────────────────

export interface PredecesoraParseada {
  id: string;
  tipo: string;
  desfase: string | null;
}

/**
 * "A100 FS+2d, A110", "3FS+2 días;5", "3SS", "12" → ids con tipo y desfase.
 * Tipos en español (FC/CC/CF/FF…) se normalizan a FS/SS/FF/SF.
 */
export function parsearPredecesoras(valor: unknown): PredecesoraParseada[] {
  if (valor === null || valor === undefined) return [];
  const crudo = typeof valor === "number" ? String(valor) : typeof valor === "string" ? valor : "";
  const salida: PredecesoraParseada[] = [];
  for (const parte of crudo.split(/[;,\n]/)) {
    const t = parte.trim();
    if (!t) continue;
    // id (puede traer puntos/guiones: 2.1.3, A-100) + tipo opcional + desfase opcional
    let id = t;
    let tipoCrudo = "FS";
    let desfase: string | null = null;
    const conTipo = /^(.*?)\s*(?<=[\d\s])(FS|SS|FF|SF|FC|CC|CF)\s*([+-]\s*\d+(?:[.,]\d+)?\s*[a-zA-Záéíóú%]*)?$/i.exec(t);
    const soDesfase = /^(.*?)\s*([+-]\s*\d+(?:[.,]\d+)?\s*[a-zA-Záéíóú%]+)$/.exec(t);
    if (conTipo && conTipo[1].trim()) {
      id = conTipo[1].trim();
      tipoCrudo = conTipo[2].toUpperCase();
      desfase = conTipo[3] ? conTipo[3].replace(/\s+/g, "") : null;
    } else if (soDesfase && soDesfase[1].trim()) {
      id = soDesfase[1].trim();
      desfase = soDesfase[2].replace(/\s+/g, "");
    }
    if (!id) continue;
    const tipo = ({ FC: "FS", CC: "SS", CF: "SF" } as Record<string, string>)[tipoCrudo] ?? tipoCrudo;
    salida.push({ id, tipo, desfase });
  }
  return salida;
}

// ── Vista previa y validación ────────────────────────────────────────────────

export interface FilaImportada {
  /** Número de fila en la hoja (1-based, como la ve el usuario). */
  fila: number;
  id: string;
  nombre: string;
  inicio: string;
  fin: string | null;
  duracionDias: number;
  avance: number;
  predecesoras: string[];
  /** Solo las que no son fin→inicio sin desfase. */
  vinculos?: VinculoPredecesora[];
}

export interface MensajeImportacion {
  fila: number | null;
  campo?: CampoImportacion | "general";
  texto: string;
}

export interface PreviaImportacion {
  mapeo: Mapeo;
  /** Campos obligatorios sin columna. Si hay alguno, no se puede importar. */
  camposFaltantes: CampoImportacion[];
  filaEncabezados: number;
  validas: FilaImportada[];
  errores: MensajeImportacion[];
  advertencias: MensajeImportacion[];
  filasLeidas: number;
  filasDescartadas: number;
  puedeImportar: boolean;
  /** 6 si alguna actividad parte o termina en sábado; si no, 5. */
  semanaLaboral: SemanaLaboral;
}

const TIPO_VINCULO: Record<string, TipoVinculo> = { FS: "FC", SS: "CC", FF: "FF", SF: "CF" };

/** "+2d", "-1 día", "+3" → días enteros; null si viene en otra unidad. */
function desfaseEnDias(desfase: string | null): number | null {
  if (!desfase) return 0;
  const m = /^([+-]\d+)(?:[.,]0+)?(d|dia|dias|día|días|day|days)?$/i.exec(desfase);
  return m ? Number(m[1]) : null;
}

const esSabado = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay() === 6;

function celda(fila: readonly unknown[], idx: number | undefined): unknown {
  return idx === undefined ? undefined : fila[idx];
}

function textoCelda(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return "";
  if (typeof v === "object") {
    const o = v as { text?: unknown; result?: unknown; richText?: { text: string }[] };
    if (Array.isArray(o.richText)) return o.richText.map((r) => r.text).join("").trim();
    if (typeof o.text === "string") return o.text.trim();
    if (o.result !== undefined) return textoCelda(o.result);
    return "";
  }
  return String(v).trim();
}

/** Resuelve el valor de una celda de exceljs (fórmula / texto enriquecido) a un valor simple. */
function valorSimple(v: unknown): unknown {
  if (v && typeof v === "object" && !(v instanceof Date)) {
    const o = v as { result?: unknown; richText?: { text: string }[]; text?: unknown };
    if (o.result !== undefined) return valorSimple(o.result);
    if (Array.isArray(o.richText)) return o.richText.map((r) => r.text).join("");
    if (typeof o.text === "string") return o.text;
  }
  return v;
}

function parsearDuracion(v: unknown): number | null {
  const s = valorSimple(v);
  if (typeof s === "number") return Number.isFinite(s) && s >= 0 ? Math.ceil(s) : null;
  if (typeof s !== "string") return null;
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*(d|dia|dias|día|días|day|days)?\s*\??\s*$/i.exec(s);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.ceil(n) : null;
}

function parsearAvance(v: unknown): number | null {
  const s = valorSimple(v);
  if (typeof s === "number") {
    if (!Number.isFinite(s)) return null;
    // Excel guarda 45 % como 0,45
    const pct = s > 0 && s <= 1 ? s * 100 : s;
    return pct >= 0 && pct <= 100 ? Math.round(pct * 100) / 100 : null;
  }
  if (typeof s !== "string" || !s.trim()) return null;
  const n = Number(s.replace("%", "").replace(",", ".").trim());
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
}

export interface OpcionesPrevia {
  /** Mapeo elegido por el usuario; si falta se detecta solo. */
  mapeo?: Mapeo;
  formatoFecha?: FormatoFecha;
  /** Índice (0-based) de la fila de encabezados; si falta se localiza solo. */
  filaEncabezados?: number;
}

/** ¿Hay un ciclo entre las filas válidas? Devuelve los ids involucrados (Kahn). */
function idsEnCiclo(filas: readonly FilaImportada[]): string[] {
  const ids = new Set(filas.map((f) => f.id));
  const grado = new Map<string, number>();
  const suc = new Map<string, string[]>();
  for (const f of filas) {
    grado.set(f.id, f.predecesoras.filter((p) => ids.has(p)).length);
    suc.set(f.id, []);
  }
  for (const f of filas) for (const p of f.predecesoras) if (ids.has(p)) suc.get(p)!.push(f.id);
  const cola = filas.filter((f) => grado.get(f.id) === 0).map((f) => f.id);
  let procesados = 0;
  for (let i = 0; i < cola.length; i++) {
    procesados++;
    for (const s of suc.get(cola[i])!) {
      const g = grado.get(s)! - 1;
      grado.set(s, g);
      if (g === 0) cola.push(s);
    }
  }
  if (procesados === filas.length) return [];
  const resueltos = new Set(cola);
  return filas.filter((f) => !resueltos.has(f.id)).map((f) => f.id);
}

export function construirPrevia(filas: readonly (readonly unknown[])[], opciones: OpcionesPrevia = {}): PreviaImportacion {
  const errores: MensajeImportacion[] = [];
  const advertencias: MensajeImportacion[] = [];
  const idxEnc = opciones.filaEncabezados ?? localizarEncabezados(filas);
  const vacia = (mapeo: Mapeo, faltantes: CampoImportacion[], texto: string): PreviaImportacion => ({
    mapeo,
    camposFaltantes: faltantes,
    filaEncabezados: idxEnc,
    validas: [],
    errores: [{ fila: null, campo: "general", texto }],
    advertencias,
    filasLeidas: 0,
    filasDescartadas: 0,
    puedeImportar: false,
    semanaLaboral: 5,
  });
  if (idxEnc < 0 || idxEnc >= filas.length) {
    return vacia({}, [...CAMPOS_OBLIGATORIOS], "No se encontró la fila de encabezados. El archivo debe tener columnas como Id, Nombre, Inicio, Fin y Predecesoras.");
  }
  const mapeo = opciones.mapeo ?? detectarMapeo(filas[idxEnc]);
  const camposFaltantes = CAMPOS_OBLIGATORIOS.filter((c) => mapeo[c] === undefined);
  const sinFinNiDuracion = mapeo.fin === undefined && mapeo.duracion === undefined;
  if (sinFinNiDuracion) camposFaltantes.push("fin");
  if (camposFaltantes.length > 0) {
    return vacia(mapeo, camposFaltantes, `Faltan columnas obligatorias: ${camposFaltantes.join(", ")}. Asígnalas en el mapeo de columnas.`);
  }

  const datos = filas.slice(idxEnc + 1);
  if (datos.length > MAX_FILAS_IMPORTACION) {
    return vacia(mapeo, [], `El archivo tiene ${datos.length} filas; el máximo es ${MAX_FILAS_IMPORTACION}.`);
  }
  const validas: FilaImportada[] = [];
  const idsVistos = new Set<string>();
  let leidas = 0;
  let descartadas = 0;

  datos.forEach((f, i) => {
    const nFila = idxEnc + 2 + i;
    const celdas = f.map(valorSimple);
    if (celdas.every((c) => c === null || c === undefined || String(c).trim() === "")) return; // fila vacía
    leidas++;
    const msgs: MensajeImportacion[] = [];
    const id = textoCelda(celda(celdas, mapeo.id));
    const nombre = textoCelda(celda(celdas, mapeo.nombre));
    if (!id) msgs.push({ fila: nFila, campo: "id", texto: "Falta el Id de la actividad." });
    else if (idsVistos.has(id)) msgs.push({ fila: nFila, campo: "id", texto: `El Id «${id}» está repetido.` });
    if (!nombre) msgs.push({ fila: nFila, campo: "nombre", texto: "Falta el nombre de la actividad." });

    const formato = opciones.formatoFecha ?? "dmy";
    const crudoInicio = celda(celdas, mapeo.inicio);
    const inicio = parsearFechaCelda(crudoInicio, formato);
    if (!inicio) {
      msgs.push({
        fila: nFila,
        campo: "inicio",
        texto: crudoInicio === undefined || crudoInicio === null || crudoInicio === "" ? "Falta la fecha de inicio." : `La fecha de inicio «${textoCelda(crudoInicio) || String(crudoInicio)}» no se entiende.`,
      });
    }
    let fin: string | null = null;
    let finIlegible = false;
    let duracionDias: number | null = null;
    if (mapeo.fin !== undefined) {
      const crudoFin = celda(celdas, mapeo.fin);
      if (crudoFin !== undefined && crudoFin !== null && crudoFin !== "") {
        fin = parsearFechaCelda(crudoFin, formato);
        if (!fin) {
          finIlegible = true;
          msgs.push({ fila: nFila, campo: "fin", texto: `La fecha de término «${textoCelda(crudoFin) || String(crudoFin)}» no se entiende.` });
        }
      }
    }
    if (inicio && fin) {
      if (compararFechas(fin, inicio) < 0) msgs.push({ fila: nFila, campo: "fin", texto: "El término es anterior al inicio." });
      // Los días hábiles se cuentan al final, cuando se sabe si la obra trabaja sábados.
      else duracionDias = inicio === fin && parsearDuracion(celda(celdas, mapeo.duracion)) === 0 ? 0 : 1;
    } else if (inicio && !fin && mapeo.duracion !== undefined) {
      const d = parsearDuracion(celda(celdas, mapeo.duracion));
      if (d === null) msgs.push({ fila: nFila, campo: "duracion", texto: "Sin fecha de término y la duración no se entiende (se esperan días)." });
      else {
        duracionDias = d;
        advertencias.push({ fila: nFila, campo: "duracion", texto: "Sin fecha de término: se usó la duración como días hábiles." });
      }
    } else if (inicio && !fin && !finIlegible && mapeo.fin !== undefined) {
      msgs.push({ fila: nFila, campo: "fin", texto: "Falta la fecha de término." });
    }

    const preds = parsearPredecesoras(celda(celdas, mapeo.predecesoras));
    for (const p of preds) {
      if (desfaseEnDias(p.desfase) === null) advertencias.push({ fila: nFila, campo: "predecesoras", texto: `El desfase ${p.desfase} con «${p.id}» no está en días enteros y se ignoró.` });
      if (p.id === id) msgs.push({ fila: nFila, campo: "predecesoras", texto: "La actividad se tiene a sí misma como predecesora." });
    }
    let avance = 0;
    if (mapeo.avance !== undefined) {
      const crudoAv = celda(celdas, mapeo.avance);
      if (crudoAv !== undefined && crudoAv !== null && crudoAv !== "") {
        const a = parsearAvance(crudoAv);
        if (a === null) advertencias.push({ fila: nFila, campo: "avance", texto: `El avance «${String(crudoAv)}» no se entiende; se dejó en 0 %.` });
        else avance = a;
      }
    }

    if (msgs.length > 0 || !inicio || duracionDias === null) {
      errores.push(...msgs);
      descartadas++;
      return;
    }
    idsVistos.add(id);
    validas.push({
      fila: nFila,
      id,
      nombre,
      inicio,
      fin,
      duracionDias,
      avance,
      predecesoras: [...new Set(preds.map((p) => p.id))],
      vinculos: preds.flatMap((p) => {
        const tipo = TIPO_VINCULO[p.tipo] ?? "FC";
        const desfase = desfaseEnDias(p.desfase) ?? 0;
        return tipo === "FC" && desfase === 0 ? [] : [{ predecesora: p.id, tipo, desfase }];
      }),
    });
  });

  // Duración en días hábiles y término: así Programación reproduce las fechas del archivo.
  const semanaLaboral: SemanaLaboral = validas.some((v) => esSabado(v.inicio) || (v.fin !== null && esSabado(v.fin))) ? 6 : 5;
  if (semanaLaboral === 6) {
    advertencias.push({ fila: null, campo: "general", texto: "Hay actividades que parten o terminan en sábado: se cargará con semana de lunes a sábado. Puedes cambiarlo en Programación." });
  }
  for (const v of validas) {
    if (v.fin === null) {
      v.fin = v.duracionDias > 0 ? sumarDiasHabiles(sumarDiasHabiles(v.inicio, 0, semanaLaboral), v.duracionDias - 1, semanaLaboral) : v.inicio;
    } else if (v.duracionDias > 0) {
      v.duracionDias = Math.max(1, diasHabilesIncluidos(v.inicio, v.fin, semanaLaboral));
    }
    if (!esDiaHabil(v.inicio, semanaLaboral)) {
      advertencias.push({ fila: v.fila, campo: "inicio", texto: "El inicio cae en domingo o feriado de Chile: partirá el siguiente día hábil." });
    }
  }

  // Predecesoras que no existen entre las filas válidas
  const ids = new Set(validas.map((v) => v.id));
  for (const v of validas) {
    const faltan = v.predecesoras.filter((p) => !ids.has(p));
    if (faltan.length > 0) {
      advertencias.push({ fila: v.fila, campo: "predecesoras", texto: `Predecesoras que no están en el archivo (se quitaron): ${faltan.join(", ")}.` });
      v.predecesoras = v.predecesoras.filter((p) => ids.has(p));
      v.vinculos = v.vinculos?.filter((x) => ids.has(x.predecesora));
    }
    if (v.vinculos?.length === 0) delete v.vinculos;
  }
  const ciclo = idsEnCiclo(validas);
  if (ciclo.length > 0) {
    errores.push({
      fila: null,
      campo: "predecesoras",
      texto: `Hay dependencias circulares entre: ${ciclo.slice(0, 8).join(", ")}${ciclo.length > 8 ? "…" : ""}. Corrígelas en el archivo antes de importar.`,
    });
  }
  if (leidas === 0) errores.push({ fila: null, campo: "general", texto: "El archivo no tiene filas de datos bajo los encabezados." });

  return {
    mapeo,
    camposFaltantes: [],
    filaEncabezados: idxEnc,
    validas,
    errores,
    advertencias,
    filasLeidas: leidas,
    filasDescartadas: descartadas,
    puedeImportar: validas.length > 0 && ciclo.length === 0,
    semanaLaboral,
  };
}

// ── Salida hacia el Gantt ────────────────────────────────────────────────────

/** Forma de `NodoGantt` (timelineEngine) con la fecha como "YYYY-MM-DD". */
export interface NodoImportado {
  tareaId: string;
  /**
   * La pantalla Programación muestra `partidaId` como nombre de la tarea
   * (el modelo no tiene campo de nombre), así que se guarda el nombre del
   * archivo. No es una referencia a una partida del presupuesto.
   */
  partidaId: string;
  duracionDias: number;
  predecesoras: string[];
  vinculos?: VinculoPredecesora[];
  recursos: [];
  avanceReal: number;
  holgura: number;
  inicioISO: string;
}

export function aNodosGantt(filas: readonly FilaImportada[]): NodoImportado[] {
  return filas.map((f) => ({
    tareaId: f.id,
    partidaId: f.nombre,
    duracionDias: f.duracionDias,
    predecesoras: f.predecesoras,
    ...(f.vinculos ? { vinculos: f.vinculos } : {}),
    recursos: [],
    avanceReal: f.avance,
    holgura: 0,
    inicioISO: f.inicio,
  }));
}
