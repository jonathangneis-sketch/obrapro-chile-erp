/**
 * Registro de producción por trabajador (trato / destajo).
 *
 * Es el dato que faltaba para que la remuneración variable llegue a la
 * liquidación: una línea por trabajador, fecha y concepto, con cantidad y
 * precio unitario. El MONTO lo calcula el código (cantidad × precio, entero en
 * pesos); nadie lo digita. Mientras no lo valide el jefe de obra, no entra a la
 * liquidación; una vez liquidado (`liquidacionId`) no se edita ni se paga de nuevo.
 *
 * Función PURA: la fecha de hoy se recibe como parámetro.
 */
import type { RegistroProduccionTrabajador } from "./variablesLiquidacion";

export interface InputRegistroProduccion {
  trabajadorId: string;
  /** Texto de la línea, p. ej. «Trato — 03.02 Hormigón de losa». */
  concepto: string;
  /** Fecha de la producción, YYYY-MM-DD. */
  fecha: string;
  unidad: string;
  cantidad: number;
  /** Precio unitario pactado, en pesos por unidad. */
  precioUnitario: number;
  proyectoId?: string;
  partidaId?: string;
}

export interface RegistroProduccion {
  id: string;
  trabajadorId: string;
  concepto: string;
  fecha: string;
  /** "YYYY-MM", derivado de la fecha. */
  periodo: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
  montoGanado: number;
  proyectoId?: string;
  partidaId?: string;
  validado: boolean;
  liquidacionId?: string;
}

export type ResultadoRegistroProduccion =
  | { ok: true; registro: Omit<RegistroProduccion, "validado" | "liquidacionId"> }
  | { ok: false; errores: string[] };

const FECHA_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function fechaValida(f: string): boolean {
  const m = FECHA_RE.exec(f);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** Clave natural: un trabajador, un día y una partida/concepto = un registro (reintentos no duplican). */
export function idRegistroProduccion(trabajadorId: string, fecha: string, clave: string): string {
  const k = clave
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `${trabajadorId}_${fecha}_${k || "sin-clave"}`;
}

export function crearRegistroProduccion(
  input: InputRegistroProduccion,
  hoy: string,
): ResultadoRegistroProduccion {
  const errores: string[] = [];
  const concepto = input.concepto.trim();
  if (!input.trabajadorId.trim()) errores.push("Falta el trabajador.");
  if (concepto.length < 3) errores.push("Indica el concepto del trato.");
  if (!fechaValida(input.fecha)) errores.push("La fecha no es válida.");
  else if (input.fecha > hoy) errores.push("La fecha no puede ser futura.");
  if (!(Number.isFinite(input.cantidad) && input.cantidad > 0)) errores.push("La cantidad debe ser mayor que cero.");
  if (!(Number.isFinite(input.precioUnitario) && input.precioUnitario > 0))
    errores.push("El precio unitario debe ser mayor que cero.");
  if (!input.unidad.trim()) errores.push("Indica la unidad (m2, ml, un…).");
  if (errores.length) return { ok: false, errores };

  const montoGanado = Math.round(input.cantidad * input.precioUnitario);
  return {
    ok: true,
    registro: {
      id: idRegistroProduccion(input.trabajadorId, input.fecha, input.partidaId || concepto),
      trabajadorId: input.trabajadorId,
      concepto,
      fecha: input.fecha,
      periodo: input.fecha.slice(0, 7),
      unidad: input.unidad.trim(),
      cantidad: input.cantidad,
      precioUnitario: input.precioUnitario,
      montoGanado,
      ...(input.proyectoId ? { proyectoId: input.proyectoId } : {}),
      ...(input.partidaId ? { partidaId: input.partidaId } : {}),
    },
  };
}

/** Adapta el registro al formato que consume `prepararVariablesLiquidacion`. */
export function aRegistroVariable(r: RegistroProduccion): RegistroProduccionTrabajador {
  return {
    id: r.id,
    trabajadorId: r.trabajadorId,
    periodo: r.periodo,
    concepto: r.concepto,
    montoGanado: r.montoGanado,
    validado: r.validado,
    ...(r.liquidacionId ? { liquidacionId: r.liquidacionId } : {}),
  };
}
