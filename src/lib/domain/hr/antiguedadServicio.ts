/**
 * OBRAPRO CHILE — Antigüedad del trabajador y regla de cesantía a los 11 años
 *
 * Ley 19.728 (seguro de cesantía): las cotizaciones a la cuenta individual
 * (0,6 % del trabajador y 1,6 % del empleador en contrato indefinido) "deberán
 * enterarse durante un período máximo de once años en cada relación laboral"
 * (art. 9). Cumplidos los 11 años el trabajador deja de cotizar y el empleador
 * sigue pagando SOLO el 0,8 % al Fondo de Cesantía Solidario "mientras se
 * mantenga vigente la relación laboral" (art. 9; Compendio AFC de la
 * Superintendencia de Pensiones, Libro II, tít. I, cap. I, n.º 2 y 3: la
 * obligación "se extingue de pleno derecho cumplidos los once años de relación
 * laboral").
 *
 * Fuentes (consultadas el 2026-12-11):
 *  - Texto de la Ley 19.728 actualizado a junio de 2026:
 *    https://www.spensiones.cl/portal/institucional/594/articles-3847_recurso_1.pdf
 *  - Compendio AFC, Libro II:
 *    https://www.spensiones.cl/compendio-afc/data/pdf/LibroII.pdf
 *  - Previred, indicadores previsionales (rem. noviembre 2026): "Indefinido de
 *    11 años o más: empleador 0,8 %, trabajador no cotiza"
 *    https://www.previred.com/indicadores-previsionales/
 *
 * ── Cómo se cuenta la antigüedad (decisión única y consistente) ───────────
 * La antigüedad es la de la RELACIÓN LABORAL con este empleador: se mide desde
 * la fecha de ingreso del trabajador (`Trabajador.fechaIngreso`), no desde la
 * fecha del último contrato (renovar o pasar de plazo fijo a indefinido no
 * reinicia la relación) y no se suman empleos anteriores en otras empresas.
 *
 * Se mide contra el PRIMER DÍA DEL PERÍODO DE REMUNERACIÓN que se liquida, no
 * contra la fecha en que se emite la liquidación: el mismo período da siempre
 * el mismo resultado, se emita hoy o dentro de tres meses. Quien cumple los 11
 * años a mitad de mes cotiza completo ese mes y deja de cotizar desde el mes
 * siguiente.
 *
 * ⚠ VERIFICAR: los textos oficiales leídos dicen "cumplidos los once años" pero
 * NO precisan desde qué remuneración mensual se deja de cotizar cuando el
 * aniversario cae a mitad de mes. El criterio "desde el mes siguiente al
 * aniversario" es una convención conservadora (no deja deuda con la AFC) que
 * el contador debe confirmar con la AFC / Superintendencia de Pensiones. Ver
 * `VERIFICAR_CESANTIA_11_ANIOS_MES_DEL_ANIVERSARIO`.
 */
import { fechaISOChile } from "@/lib/utils/fechaChile";

/** true mientras el criterio del mes del aniversario no esté confirmado por escrito con la AFC. */
export const VERIFICAR_CESANTIA_11_ANIOS_MES_DEL_ANIVERSARIO = true;

/** Años de relación laboral tras los cuales se extingue la cotización a la cuenta individual (Ley 19.728 art. 9). */
export const ANIOS_MAX_COTIZACION_CUENTA_CESANTIA = 11;

interface FechaYMD {
  anio: number;
  mes: number;
  dia: number;
}

/** "YYYY-MM-DD" (o ISO con hora) → partes. `null` si no es una fecha real. */
function parsearFecha(iso: string | undefined | null): FechaYMD | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const anio = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  const d = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    d.getUTCFullYear() !== anio ||
    d.getUTCMonth() !== mes - 1 ||
    d.getUTCDate() !== dia
  ) {
    return null;
  }
  return { anio, mes, dia };
}

function ultimoDiaDelMes(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

/**
 * Años COMPLETOS entre dos fechas "YYYY-MM-DD". El aniversario de quien
 * ingresó un 29 de febrero se cumple el 28 de febrero en los años no
 * bisiestos (criterio del art. 48 del Código Civil para plazos de años; no
 * verificado en fuente oficial en esta pasada, caso marginal). `null` si
 * alguna fecha no es válida; 0 si `hasta` es anterior a `desde`.
 */
export function aniosCompletosEntre(
  desdeISO: string | undefined | null,
  hastaISO: string | undefined | null,
): number | null {
  const d = parsearFecha(desdeISO);
  const h = parsearFecha(hastaISO);
  if (!d || !h) return null;
  let anios = h.anio - d.anio;
  // Día de aniversario en el año de `hasta`, acotado al último día del mes.
  const diaAniversario = Math.min(d.dia, ultimoDiaDelMes(h.anio, d.mes));
  const aunNoCumple =
    h.mes < d.mes || (h.mes === d.mes && h.dia < diaAniversario);
  if (aunNoCumple) anios -= 1;
  return Math.max(0, anios);
}

/** Primer día de un período "YYYY-MM" como "YYYY-MM-01"; `null` si el período es inválido. */
export function primerDiaDelPeriodo(periodo: string | undefined | null): string | null {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(periodo ?? "");
  return m ? `${m[1]}-${m[2]}-01` : null;
}

/** Último día de un período "YYYY-MM" como "YYYY-MM-DD"; `null` si el período es inválido. */
export function ultimoDiaDelPeriodo(periodo: string | undefined | null): string | null {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(periodo ?? "");
  if (!m) return null;
  const dia = String(ultimoDiaDelMes(Number(m[1]), Number(m[2]))).padStart(2, "0");
  return `${m[1]}-${m[2]}-${dia}`;
}

/**
 * Antigüedad en años completos de la relación laboral al PRIMER DÍA del
 * período de remuneración. `null` si falta la fecha de ingreso o el período.
 */
export function antiguedadAniosAlPeriodo(
  fechaIngresoISO: string | undefined | null,
  periodo: string | undefined | null,
): number | null {
  const inicio = primerDiaDelPeriodo(periodo);
  if (!inicio) return null;
  return aniosCompletosEntre(fechaIngresoISO, inicio);
}

export type EstadoCesantiaOnceAnios = "aplica" | "no_aplica" | "sin_fecha";

export interface ResultadoCesantiaOnceAnios {
  estado: EstadoCesantiaOnceAnios;
  /** Años completos al primer día del período; `null` si no se pudo calcular. */
  anios: number | null;
}

/**
 * ¿Rige en este período la regla de los 11 años (trabajador no cotiza; el
 * empleador solo 0,8 %)? `sin_fecha` = no hay fecha de ingreso utilizable:
 * se trata como "no aplica" (se descuenta como hasta ahora) pero el llamador
 * debe avisarlo, nunca decidirlo en silencio.
 */
export function evaluarCesantiaOnceAnios(
  fechaIngresoISO: string | undefined | null,
  periodo: string | undefined | null,
): ResultadoCesantiaOnceAnios {
  const anios = antiguedadAniosAlPeriodo(fechaIngresoISO, periodo);
  if (anios === null) return { estado: "sin_fecha", anios: null };
  return {
    estado: anios >= ANIOS_MAX_COTIZACION_CUENTA_CESANTIA ? "aplica" : "no_aplica",
    anios,
  };
}

/**
 * Fecha de ingreso "YYYY-MM-DD" desde un Timestamp de Firestore (cliente o
 * Admin) o un Date, leída en hora de CHILE en todas partes (servidor en UTC y
 * navegador). Antes Previred y la proyección de previred-mutual la leían en UTC
 * y la página de liquidaciones en hora local: un ingreso guardado a las 23:30
 * hora de Chile del día 31 salía como día 1 del mes siguiente en UTC y podía
 * cambiar el resultado de la regla de 11 años en el mes del aniversario.
 */
export function fechaIngresoISODeTimestamp(valor: unknown): string | undefined {
  // Fichas editadas antes de ene-2027 guardaron la fecha como texto
  // ("2024-03-01T00:00:00"): se toma la fecha calendario tal cual.
  if (typeof valor === "string") {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor.trim());
    if (!m) return undefined;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3])
      ? `${m[1]}-${m[2]}-${m[3]}`
      : undefined;
  }
  const t = valor as { toDate?: () => Date } | Date | null | undefined;
  const fecha = t instanceof Date ? t : typeof t?.toDate === "function" ? t.toDate() : undefined;
  return fecha && !Number.isNaN(fecha.getTime()) ? fechaISOChile(fecha) : undefined;
}
