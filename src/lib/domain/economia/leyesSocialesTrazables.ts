/**
 * Leyes sociales de la mano de obra, calculadas desde la ley.
 *
 * No existe un porcentaje oficial para APU. Las bases del MINVU solo exigen que
 * el precio las incluya (p. ej. Res. Ex. 371, 13-mar-2025, LP 02/2025, 5.3) y
 * lo publicado va de 28 % a 65 % según el autor (consultado el 29-dic-2026).
 * Hasta esa fecha ObraPro atribuía sus porcentajes a "CChC / ONDAC / MINVU
 * 2024" sin tener esos documentos: esas citas se retiraron.
 *
 * Aquí cada línea sale de un artículo y de las tasas verificadas de
 * `previredIndicadores.ts`. Lo que NO es ley (clima, colación, aguinaldos,
 * ropa de trabajo) no se estima: lo decide la empresa.
 */
import {
  GRATIFICACION_TOPE_IMM_MULTIPLICADOR,
  TASA_CESANTIA_EMPLEADOR_INDEFINIDO,
  TASA_CESANTIA_EMPLEADOR_PLAZO_FIJO,
  TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL,
  TASA_MUTUAL_ADICIONAL_TOPE,
  TASA_MUTUAL_BASICA,
  getTramoReformaPrevisional,
  periodoActualYYYYMM,
} from "@/lib/domain/hr/previredIndicadores";
import { resolverIMMPeriodo } from "@/lib/domain/hr/parametrosLiquidacion";
import { ESCALA_LEY_21122 } from "@/lib/domain/hr/finiquitoCalculos";

export type ContratoLS = "obra" | "indefinido";

export interface EntradaLeyesSociales {
  /** Sueldo base mensual promedio de la cuadrilla (CLP). */
  sueldoBase: number;
  contrato: ContratoLS;
  /** Cotización adicional de la mutual (decimal). La informa la mutual a cada empresa. */
  mutualAdicional?: number;
  /** Período "YYYY-MM"; por defecto, el actual. */
  periodo?: string;
  imm?: number;
}

export interface LineaLeyesSociales {
  id: "gratificacion" | "seguroSocial" | "cesantia" | "mutual" | "feriado" | "termino";
  concepto: string;
  /** Fracción del sueldo base (0,25 = 25 %). */
  pct: number;
  fuente: string;
}

export interface LeyesSocialesLegales {
  lineas: LineaLeyesSociales[];
  total: number;
}

/** 15 días hábiles (art. 67) equivalen a 21 corridos contando los fines de semana. */
const DIAS_CORRIDOS_FERIADO = 21;

export { TASA_MUTUAL_ADICIONAL_TOPE };
export const MUTUAL_ADICIONAL_REFERENCIAL = TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL;

/** Mínimo legal como fracción del sueldo base. `null` si el sueldo no sirve para calcular. */
export function calcularLeyesSocialesLegales(e: EntradaLeyesSociales): LeyesSocialesLegales | null {
  if (!Number.isFinite(e.sueldoBase) || e.sueldoBase <= 0) return null;
  const periodo = e.periodo ?? periodoActualYYYYMM();
  const imm = e.imm ?? resolverIMMPeriodo(periodo);
  const topeMensual = (GRATIFICACION_TOPE_IMM_MULTIPLICADOR * imm) / 12;
  const gratificacion = Math.min(0.25, topeMensual / e.sueldoBase);
  // Las cotizaciones, el feriado y el término se calculan sobre sueldo + gratificación.
  const base = 1 + gratificacion;

  const tramo = getTramoReformaPrevisional(periodo);
  const seguroSocial = tramo
    ? tramo.capitalizacionIndividual + tramo.rentabilidadProtegida + tramo.seguroSocial
    : 0;
  const cesantia =
    e.contrato === "obra" ? TASA_CESANTIA_EMPLEADOR_PLAZO_FIJO : TASA_CESANTIA_EMPLEADOR_INDEFINIDO;
  const adicional = Math.min(e.mutualAdicional ?? MUTUAL_ADICIONAL_REFERENCIAL, TASA_MUTUAL_ADICIONAL_TOPE);
  const mutual = TASA_MUTUAL_BASICA + adicional;

  const lineas: LineaLeyesSociales[] = [
    {
      id: "gratificacion",
      concepto: "Gratificación legal",
      pct: gratificacion,
      fuente: "Código del Trabajo, art. 50: 25 % con tope de 4,75 ingresos mínimos al año",
    },
    {
      id: "seguroSocial",
      concepto: "Cotización previsional del empleador (incluye SIS)",
      pct: base * seguroSocial,
      fuente: "Ley 21.735",
    },
    {
      id: "cesantia",
      concepto: "Seguro de cesantía",
      pct: base * cesantia,
      fuente: `Ley 19.728: ${e.contrato === "obra" ? "3 % en contrato por obra o plazo fijo" : "2,4 % en contrato indefinido"}`,
    },
    {
      id: "mutual",
      concepto: "Accidentes del trabajo (mutual)",
      pct: base * mutual,
      fuente: "Ley 16.744: 0,93 % más la cotización adicional que la mutual fija a tu empresa",
    },
    {
      id: "feriado",
      concepto: "Feriado anual",
      pct: (base * DIAS_CORRIDOS_FERIADO) / 360,
      fuente: "Código del Trabajo, art. 67: 15 días hábiles al año",
    },
  ];
  // En contrato indefinido la indemnización por años depende de la causal de
  // despido: es una contingencia, no un costo seguro, y no entra al mínimo.
  if (e.contrato === "obra") {
    lineas.push({
      id: "termino",
      concepto: "Indemnización por término de la obra",
      pct: (base * ESCALA_LEY_21122[0].diasPorMes) / 30,
      fuente: "Código del Trabajo, art. 163 inc. 3 (Ley 21.122): 2,5 días por mes trabajado",
    });
  }
  return { lineas, total: lineas.reduce((s, l) => s + l.pct, 0) };
}
