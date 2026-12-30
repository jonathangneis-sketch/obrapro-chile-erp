/**
 * Reporte del domingo — resumen narrativo.
 *
 * Dos caminos, un mismo contrato:
 *  1. PLANTILLA determinista (`resumenPlantilla`): siempre disponible, sin IA.
 *  2. Texto redactado por el asistente SOLO sobre las cifras ya calculadas.
 *
 * El texto del asistente no se confía: `validarNumerosEnTexto` comprueba EN
 * CÓDIGO que cada número que contiene (en cifras, en palabras —"treinta y
 * cinco"— o en formas disfrazadas: dígitos de otro alfabeto, caracteres de ancho
 * cero, "la mitad", "un par") exista en las cifras que se le entregaron. Si falla
 * una sola, el texto se descarta y se usa la plantilla (`politica` en el
 * servicio). La validación es deliberadamente estricta: preferimos descartar un
 * texto bueno a publicar una cifra que el sistema no calculó.
 *
 * Límites conocidos (documentados, no ocultos): el validador no entiende el
 * SENTIDO (puede decir "subió" donde bajó) ni redondeos ("43 %" por 42,5 se
 * rechaza). Por eso el texto es un borrador que una persona revisa.
 */
import { fechaCorteDe } from "./armarReporte";
import { fmt, fmtFecha, fmtSpi } from "./presentacion";
import type { CifrasSemanales } from "./tipos";

export const VERSION_PROMPT_RESUMEN = "reporte-semanal-resumen@v1";
export const MAX_CHARS_RESUMEN = 4000;
export const MAX_PUNTOS_ATENCION = 5;
export const MAX_CHARS_PUNTO = 300;

// ── Cifras que ve el modelo ─────────────────────────────────────────────────

/**
 * Subconjunto de las cifras que se entrega al modelo y contra el cual se valida
 * su salida. Sin la curva completa (decenas de puntos que invitan a citar
 * cualquiera) ni los enlaces de fotos. Es la ÚNICA fuente de números permitidos.
 */
export function cifrasParaPrompt(c: CifrasSemanales): Record<string, unknown> {
  return {
    obra: c.proyecto.nombre,
    semana: { anio: c.semana.anio, numero: c.semana.semana, desde: c.semana.inicio, hasta: c.semana.fin, datosHasta: fechaCorteDe(c) },
    indicadores: {
      avanceRealAcumulado: c.indicadores.realAcumulado,
      ...(c.indicadores.realProgramado !== undefined
        ? { avanceRealDePartidasProgramadas: c.indicadores.realProgramado }
        : {}),
      avanceProgramadoAcumulado: c.indicadores.programadoAcumulado,
      brechaAcumuladoPuntos: c.indicadores.brechaAcumulado,
      avanceRealSemanaPuntos: c.indicadores.realSemana,
      avanceProgramadoSemanaPuntos: c.indicadores.programadoSemana,
      spiSemanal: c.indicadores.spiSemanal,
      spiAcumulado: c.indicadores.spiAcumulado,
    },
    ppc: { porcentaje: c.ppc.ppc, cumplidas: c.ppc.cumplidas, comprometidas: c.ppc.planificadas },
    partidasMasAtrasadas: c.partidasAtrasadas.slice(0, 5).map((p) => ({
      partida: p.nombre,
      diasAtraso: p.diasAtraso,
      desvioPuntos: p.desvioPct,
      avanceReal: p.realPct,
      avancePlanificado: p.planificadoPct,
    })),
    terreno: { fotos: c.fotos.total, partesDiarios: c.partes.diasConParte },
    metradosPrincipales: c.metrados.slice(0, 5).map((m) => ({ partida: m.nombre, unidad: m.unidad, cantidadSemana: m.cantidadSemana })),
    incidencias: {
      rdiAbiertas: c.incidencias.rdi.disponible ? c.incidencias.rdi.abiertas : null,
      rdiNuevasSemana: c.incidencias.rdi.disponible ? c.incidencias.rdi.nuevasSemana : null,
      ncrAbiertas: c.incidencias.ncr.disponible ? c.incidencias.ncr.abiertas : null,
      ncrNuevasSemana: c.incidencias.ncr.disponible ? c.incidencias.ncr.nuevasSemana : null,
      accidentesSemana: c.incidencias.sso.disponible ? c.incidencias.sso.accidentesSemana : null,
    },
    datosFaltantes: c.faltantes.avisos,
  };
}

// ── Plantilla determinista ──────────────────────────────────────────────────

export interface ResumenGenerado {
  texto: string;
  puntosAtencion: string[];
}

export function resumenPlantilla(c: CifrasSemanales): ResumenGenerado {
  const i = c.indicadores;
  const partes: string[] = [];

  partes.push(
    `Semana ${c.semana.semana} de ${c.semana.anio} (${fmtFecha(c.semana.inicio)} al ${fmtFecha(c.semana.fin)}) de la obra ${c.proyecto.nombre}.`,
  );

  if (i.realAcumulado !== null) {
    let f = `El avance real acumulado es ${fmt(i.realAcumulado)}`;
    // Con partidas fuera del Gantt, lo que se compara es el real de las programadas.
    if (i.realProgramado != null) f += ` %. En las partidas de la Carta Gantt es ${fmt(i.realProgramado)}`;
    f += " %";
    if (i.programadoAcumulado !== null) {
      f += ` frente a ${fmt(i.programadoAcumulado)} % programado`;
      if (i.brechaAcumulado !== null) {
        const b = Math.abs(i.brechaAcumulado);
        f += i.brechaAcumulado < 0 ? ` (${fmt(b)} puntos de atraso` : i.brechaAcumulado > 0 ? ` (${fmt(b)} puntos de adelanto` : " (sin brecha";
        f += i.spiAcumulado !== null ? `, SPI acumulado ${fmtSpi(i.spiAcumulado)}).` : ").";
      } else f += ".";
    } else {
      f += "; no hay avance programado con el cual compararlo.";
    }
    partes.push(f);
  } else {
    partes.push("No hay datos suficientes para informar el avance real acumulado.");
  }

  if (i.realSemana !== null && i.programadoSemana !== null && i.realProgramado === undefined) {
    partes.push(
      `En la semana el avance real fue de ${fmt(i.realSemana)} puntos porcentuales frente a ${fmt(i.programadoSemana)} programados` +
        (i.spiSemanal !== null ? ` (SPI semanal ${fmtSpi(i.spiSemanal)}).` : "."),
    );
  } else if (i.realSemana !== null) {
    partes.push(`En la semana el avance real fue de ${fmt(i.realSemana)} puntos porcentuales.`);
  }

  if (c.ppc.ppc !== null) {
    partes.push(`El PPC de la semana fue ${fmt(c.ppc.ppc, 0)} % (${c.ppc.cumplidas} de ${c.ppc.planificadas} tarjetas comprometidas).`);
  }

  if (c.partidasAtrasadas.length > 0) {
    const top = c.partidasAtrasadas.slice(0, 3).map((p) => `${p.nombre} (${p.diasAtraso} días, ${fmt(p.desvioPct)} puntos de desvío)`);
    partes.push(`Las partidas más atrasadas son: ${top.join("; ")}.`);
  }

  if (c.partes.diasConParte > 0) {
    partes.push(`Se registraron ${c.fotos.total} fotos en ${c.partes.diasConParte} partes diarios.`);
  }

  const inc: string[] = [];
  if (c.incidencias.rdi.disponible) inc.push(`RDI abiertas: ${c.incidencias.rdi.abiertas}`);
  if (c.incidencias.ncr.disponible) inc.push(`NCR abiertas: ${c.incidencias.ncr.abiertas}`);
  if (c.incidencias.sso.disponible) inc.push(`accidentes en la semana: ${c.incidencias.sso.accidentesSemana}`);
  if (inc.length > 0) partes.push(`${inc.join("; ")}.`);

  const puntos: string[] = [];
  if (i.spiAcumulado !== null && i.spiAcumulado < 1) puntos.push("El avance real está por debajo del programado.");
  if (c.partidasAtrasadas.length > 0) puntos.push(`La partida más atrasada es ${c.partidasAtrasadas[0].nombre}.`);
  if (c.incidencias.rdi.disponible && c.incidencias.rdi.abiertas > 0) puntos.push("Hay RDI abiertas pendientes de respuesta.");
  if (c.incidencias.ncr.disponible && c.incidencias.ncr.abiertas > 0) puntos.push("Hay no conformidades abiertas.");
  if (c.incidencias.sso.disponible && c.incidencias.sso.accidentesSemana > 0) puntos.push("Hubo accidentes en la semana: revisar el detalle en Prevención.");
  for (const a of c.faltantes.avisos) {
    if (puntos.length >= MAX_PUNTOS_ATENCION) break;
    puntos.push(a);
  }

  return { texto: partes.join(" "), puntosAtencion: puntos.slice(0, MAX_PUNTOS_ATENCION).map((p) => p.slice(0, MAX_CHARS_PUNTO)) };
}

// ── Validador de números ────────────────────────────────────────────────────

export interface ResultadoValidacionNumeros {
  valido: boolean;
  /** Números del texto que no están en las cifras, tal como aparecen. */
  noVerificados: string[];
}

/** Clave canónica de un número (6 decimales, sin ceros sobrantes). */
export function claveNumero(n: number): string {
  return String(Math.round(Math.abs(n) * 1e6) / 1e6);
}

function limpiar(texto: string): string {
  return texto
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .replace(/ /g, " ");
}

/** Candidatos numéricos de un token como "1.234,5", "42,5", "1.234", "3". */
function candidatosToken(token: string): number[] {
  const t = token.replace(/\s+/g, "");
  const tieneP = t.includes(".");
  const tieneC = t.includes(",");
  const val = (s: string) => Number(s);
  if (!tieneP && !tieneC) return [val(t)];
  if (tieneP && tieneC) {
    const dec = t.lastIndexOf(".") > t.lastIndexOf(",") ? "." : ",";
    const mil = dec === "." ? "," : ".";
    return [val(t.split(mil).join("").replace(dec, "."))];
  }
  const sep = tieneP ? "." : ",";
  const grupos = t.split(sep);
  const out = new Set<number>();
  if (grupos.length > 2) {
    // Varios separadores iguales: solo puede ser agrupación de miles (1.234.567).
    out.add(val(grupos.join("")));
  } else {
    out.add(val(`${grupos[0]}.${grupos[1]}`)); // decimal
    if (grupos[1].length === 3) out.add(val(grupos.join(""))); // o miles ("1.234")
  }
  return [...out];
}

const RE_NUM = /\d+(?:[.,]\d+)*/gu;
const RE_NUM_AGRUPADO_ESPACIO = /\d{1,3}(?:\s\d{3})+(?![\d])/gu;

/** Tokens numéricos de un texto, sin interpretar. Incluye dígitos que no son ASCII como marca especial. */
export function extraerTokensNumericos(texto: string): { tokens: string[]; digitosRaros: boolean } {
  const t = limpiar(texto);
  const digitosRaros = /[^\x00-\x7f]/u.test(t) && /\p{Nd}/u.test(t.replace(/[0-9]/g, ""));
  const tokens = t.match(RE_NUM) ?? [];
  const agrupados = t.match(RE_NUM_AGRUPADO_ESPACIO) ?? [];
  return { tokens: [...tokens, ...agrupados], digitosRaros };
}

/** Todos los números que aparecen en las cifras (valores numéricos y dígitos dentro de textos como fechas o nombres). */
export function extraerNumerosPermitidos(cifras: unknown): Set<string> {
  const out = new Set<string>();
  const visitar = (v: unknown) => {
    if (typeof v === "number" && Number.isFinite(v)) {
      out.add(claveNumero(v));
    } else if (typeof v === "string") {
      for (const tok of extraerTokensNumericos(v).tokens) for (const n of candidatosToken(tok)) if (Number.isFinite(n)) out.add(claveNumero(n));
      // Un nombre de partida como "Losa segundo piso" ya contiene su "segundo".
      for (const w of extraerPalabrasNumericas(v)) out.add(w.valor === null ? `w:${w.texto}` : claveNumero(w.valor));
    } else if (Array.isArray(v)) {
      v.forEach(visitar);
    } else if (v && typeof v === "object") {
      Object.values(v as Record<string, unknown>).forEach(visitar);
    }
  };
  visitar(cifras);
  return out;
}

// Números escritos con letras ----------------------------------------------

const UNIDADES: Record<string, number> = {
  cero: 0, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
};
const UNIDADES_SOLO_EN_COMPUESTO: Record<string, number> = { un: 1, una: 1, uno: 1 };
const ESPECIALES: Record<string, number> = {
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15,
  dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
  veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24,
  veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
};
const DECENAS: Record<string, number> = {
  treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
};
const CENTENAS: Record<string, number> = {
  cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300,
  cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600, seiscientas: 600,
  setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800, novecientos: 900, novecientas: 900,
};
/** Ordinales y cuantificadores que afirman una cantidad sin dígitos. `primero` queda fuera (uso corriente). */
const ORDINALES: Record<string, number> = {
  segundo: 2, segunda: 2, tercero: 3, tercera: 3, tercer: 3, cuarto: 4, cuarta: 4, quinto: 5, quinta: 5,
  sexto: 6, sexta: 6, septimo: 7, septima: 7, octavo: 8, octava: 8, noveno: 9, novena: 9, decimo: 10, decima: 10,
};
const CUANTIFICADORES = new Set([
  "mitad", "doble", "triple", "cuadruple", "quintuple", "decena", "decenas", "docena", "docenas",
  "centenar", "centenares", "millar", "millares", "tercio", "tercios", "duplica", "duplicado", "duplico",
  "triplica", "triplicado", "par", "pares",
]);

function sinTildes(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

interface PalabraNumerica {
  texto: string;
  valor: number | null; // null = cuantificador sin valor definido
}

/** Encuentra números escritos con letras (incluye compuestos: "treinta y cinco", "ciento veinte", "dos mil"). */
export function extraerPalabrasNumericas(texto: string): PalabraNumerica[] {
  const palabras = sinTildes(limpiar(texto)).match(/[a-zñ]+/g) ?? [];
  const out: PalabraNumerica[] = [];
  let i = 0;
  const esNumPalabra = (w: string) =>
    w in UNIDADES || w in ESPECIALES || w in DECENAS || w in CENTENAS || w === "mil" || w === "millon" || w === "millones";
  while (i < palabras.length) {
    const w = palabras[i];
    if (CUANTIFICADORES.has(w)) {
      out.push({ texto: w, valor: null });
      i++;
      continue;
    }
    if (w in ORDINALES) {
      out.push({ texto: w, valor: ORDINALES[w] });
      i++;
      continue;
    }
    const inicioCompuesto =
      esNumPalabra(w) || ((w in UNIDADES_SOLO_EN_COMPUESTO) && i + 1 < palabras.length && (palabras[i + 1] === "mil" || palabras[i + 1] === "millon" || palabras[i + 1] === "millones"));
    if (!inicioCompuesto) {
      i++;
      continue;
    }
    // Consume la secuencia numérica contigua (con "y" entre decena y unidad).
    let total = 0;
    let actual = 0;
    const usadas: string[] = [];
    while (i < palabras.length) {
      const p = palabras[i];
      const sig = palabras[i + 1];
      if (p in UNIDADES) actual += UNIDADES[p];
      else if (p in UNIDADES_SOLO_EN_COMPUESTO) {
        const previoDecena = usadas.length > 0 && usadas[usadas.length - 1] === "y";
        if (!previoDecena && !(sig === "mil" || sig === "millon" || sig === "millones")) break;
        actual += 1;
      } else if (p in ESPECIALES) actual += ESPECIALES[p];
      else if (p in DECENAS) actual += DECENAS[p];
      else if (p in CENTENAS) actual += CENTENAS[p];
      else if (p === "mil") {
        total += (actual || 1) * 1000;
        actual = 0;
      } else if (p === "millon" || p === "millones") {
        total += (actual || 1) * 1_000_000;
        actual = 0;
      } else if (p === "y" && sig !== undefined && (sig in UNIDADES || sig in UNIDADES_SOLO_EN_COMPUESTO) && usadas.length > 0 && usadas[usadas.length - 1] in DECENAS) {
        usadas.push(p);
        i++;
        continue;
      } else break;
      usadas.push(p);
      i++;
    }
    if (usadas.length > 0) out.push({ texto: usadas.join(" "), valor: total + actual });
    else i++;
  }
  return out;
}

/**
 * Comprueba que TODO número del texto exista en las cifras permitidas.
 * `permitidos` es el conjunto de `extraerNumerosPermitidos(cifrasParaPrompt(...))`
 * (o las cifras mismas).
 */
export function validarNumerosEnTexto(texto: string, permitidos: Set<string> | unknown): ResultadoValidacionNumeros {
  const set = permitidos instanceof Set ? (permitidos as Set<string>) : extraerNumerosPermitidos(permitidos);
  const noVerificados: string[] = [];

  const { tokens, digitosRaros } = extraerTokensNumericos(texto);
  if (digitosRaros) noVerificados.push("dígitos de otro alfabeto");
  for (const tok of tokens) {
    const cands = candidatosToken(tok);
    if (!cands.some((n) => Number.isFinite(n) && set.has(claveNumero(n)))) noVerificados.push(tok.trim());
  }
  for (const w of extraerPalabrasNumericas(texto)) {
    const ok = w.valor === null ? set.has(`w:${w.texto}`) : set.has(claveNumero(w.valor));
    if (!ok) noVerificados.push(w.texto);
  }
  return { valido: noVerificados.length === 0, noVerificados: [...new Set(noVerificados)] };
}

/** Valida resumen + puntos de atención juntos. */
export function validarResumenGenerado(r: ResumenGenerado, permitidos: Set<string> | unknown): ResultadoValidacionNumeros {
  const juntos = [r.texto, ...r.puntosAtencion].join("\n");
  return validarNumerosEnTexto(juntos, permitidos);
}
