/**
 * OBRAPRO CHILE — Motor de carga masiva de trabajadores (puro, testeable).
 *
 * ── Por qué existe (oct-2026) ────────────────────────────────────────────────
 *
 * El alta de una constructora era el cuello de botella del producto: la nómina
 * se cargaba **de a uno**, con un formulario de 21 KB por trabajador. Sin
 * nómina no hay asistencia, ni liquidaciones, ni costos de mano de obra, ni
 * EDP defendible — es decir, sin nómina el producto no sirve para nada.
 *
 * Este módulo valida y normaliza filas antes de escribir. Es puro: no toca
 * Firestore, para que las reglas se puedan testear y el usuario vea los
 * errores ANTES de que se guarde nada.
 *
 * Reglas que importan en un payload de nómina chileno:
 *   · El RUT es la identidad. Se valida el dígito verificador y se usa como
 *     clave idempotente: reimportar no puede duplicar personas.
 *   · Un RUT que no valida NO se "arregla": se rechaza y se reporta la fila.
 *     Adivinar un dígito verificador es fabricar identidad.
 *   · La fecha de ingreso debe ser una fecha real y no futura.
 *   · Los riesgos con enumaración libre se rechazan: un "mutual: casualty"
 *     se cuela hasta la planilla de cotizaciones y falla meses después.
 */
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { validarRut } from "@/lib/utils";
import { limpiarRut } from "@/lib/rut";
import { parseNumeroChileno } from "@/lib/import/planPresupuesto";

export const MUTUALES_VALIDAS = ["achs", "ist", "museg", "isl"] as const;
export const PREVISIONES_VALIDAS = ["isapre", "fonasa"] as const;
export const TIPOS_CONTRATO_VALIDOS = [
  "indefinido",
  "plazo_fijo",
  "por_faena",
  "subcontrato",
] as const;

export type Mutual = (typeof MUTUALES_VALIDAS)[number];
export type Prevision = (typeof PREVISIONES_VALIDAS)[number];
export type TipoContrato = (typeof TIPOS_CONTRATO_VALIDOS)[number];

export interface MapeoNómina {
  rut: string;
  nombres: string;
  apellidos: string;
  cargo: string;
  tipoContrato: string;
  fechaIngreso: string;
  sueldoBase: string;
  afp: string;
  prevision: string;
  mutual: string;
}

export interface TrabajadorValidado {
  fila: number;
  rut: string;
  nombres: string;
  apellidos: string;
  cargoId: string;
  tipoContrato: TipoContrato;
  fechaIngreso: string;
  sueldoBase: number;
  afp: string;
  prevision: Prevision;
  mutual: Mutual;
}

export type CampoInvalido =
  | "rut"
  | "nombres"
  | "apellidos"
  | "tipoContrato"
  | "fechaIngreso"
  | "sueldoBase"
  | "prevision"
  | "mutual";

export interface ErrorNómina {
  fila: number;
  campo: CampoInvalido | "duplicado";
  mensaje: string;
  valorOriginal: string;
}

export interface PlanNómina {
  aCrear: TrabajadorValidado[];
  /** RUTs que ya existen en la organización: se omiten sin error. */
  yaExistentes: string[];
  /** Filas inválidas, con el número de línea del archivo. */
  errores: ErrorNómina[];
  totalFilas: number;
}

/**
 * Normaliza un RUT a `12345678-9`. Acepta "12.345.678-9" y "123456789".
 *
 * NO valida el dígito verificador: es un normalizador que se usa para detectar
 * duplicados en un archivo de nómina antes de validar cada fila con
 * `validarRut`. Delega en `@/lib/rut` para que el formateo sea el mismo en todo
 * el sistema (antes era una cuarta implementación).
 */
export function normalizarRut(bruto: string): string {
  const limpio = limpiarRut(bruto);
  if (limpio.length < 2) return limpio;

  const cuerpo = limpio.slice(0, -1);
  const dv = limpio.slice(-1);
  return `${cuerpo}-${dv}`;
}

/**
 * Fecha de la planilla en `AAAA-MM-DD`, o null si no es una fecha real.
 *
 * Acepta también `DD-MM-AAAA`, `DD/MM/AAAA` y `DD.MM.AAAA`: es como Excel en
 * español guarda las fechas al exportar a CSV, y antes todas las filas de ese
 * archivo fallaban con «formato inválido».
 */
function esFechaIsoOpcional(valor: string): string | null {
  const v = String(valor ?? "").trim();
  if (!v) return null;
  let a: string, mes: string, dia: string;
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const chilena = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (iso) {
    [, a, mes, dia] = iso;
  } else if (chilena) {
    a = chilena[3];
    mes = chilena[2].padStart(2, "0");
    dia = chilena[1].padStart(2, "0");
  } else {
    return null;
  }
  const fecha = new Date(Date.UTC(Number(a), Number(mes) - 1, Number(dia)));
  // Rechaza 2026-02-31 y similares: `Date` normaliza en silencio y nadie se
  // entera del error hasta que la liquidación sale mal.
  if (
    fecha.getUTCFullYear() !== Number(a) ||
    fecha.getUTCMonth() !== Number(mes) - 1 ||
    fecha.getUTCDate() !== Number(dia)
  ) {
    return null;
  }
  return `${a}-${mes}-${dia}`;
}

function normalizarEnum<T extends string>(
  bruto: string,
  validos: readonly T[],
  porDefecto: T,
): T | null {
  const v = String(bruto ?? "")
    .trim()
    .toLowerCase();
  if (!v) return porDefecto;
  if ((validos as readonly string[]).includes(v)) return v as T;
  // Acepta variantes escritas ("indefinido", "plazo fijo", "fonasa") sin
  // romper la validación estricta de los enums.
  if (v.includes("indefinido")) return "indefinido" as T;
  if (v.includes("plazo")) return "plazo_fijo" as T;
  if (v.includes("faena")) return "por_faena" as T;
  if (v.includes("sub")) return "subcontrato" as T;
  if (v.includes("fonasa")) return "fonasa" as T;
  if (v.includes("isapre")) return "isapre" as T;
  for (const m of validos) {
    if (v.includes(String(m))) return m;
  }
  return null;
}

/**
 * Valida y normaliza todas las filas.
 *
 * @param filas    filas crudas del archivo
 * @param mapeo    columnas chosen por el usuario
 * @param rutsExistentes RUTs ya en la organización (para no duplicar)
 * @param hoy      fecha de referencia; permite testear sin depender del reloj
 */
export function planearCargaNómina(
  filas: Array<Record<string, unknown>>,
  mapeo: MapeoNómina,
  rutsExistentes: Set<string>,
  hoy = new Date(),
): PlanNómina {
  const errores: ErrorNómina[] = [];
  const aCrear: TrabajadorValidado[] = [];
  const yaExistentes: string[] = [];
  const vistosEnArchivo = new Set<string>();

  filas.forEach((fila, idx) => {
    const numeroFila = idx + 2; // encabezado + base 1
    const leer = (campo: string) =>
      String(fila[mapeo[campo as keyof MapeoNómina]] ?? "");

    const rutBruto = leer("rut");
    const rut = normalizarRut(rutBruto);

    if (!rut || !rut.includes("-")) {
      errores.push({
        fila: numeroFila,
        campo: "rut",
        mensaje: "Falta el RUT.",
        valorOriginal: rutBruto,
      });
      return;
    }
    if (!validarRut(rut)) {
      // No se "corrige": un dígito verificador inventado es una identidad falsa.
      errores.push({
        fila: numeroFila,
        campo: "rut",
        mensaje: "El RUT no es válido (dígito verificador incorrecto).",
        valorOriginal: rutBruto,
      });
      return;
    }

    // Idempotencia: misma persona no se carga dos veces, ni contra la base ni
    // dentro del mismo archivo.
    if (rutsExistentes.has(rut) || vistosEnArchivo.has(rut)) {
      yaExistentes.push(rut);
      return;
    }
    vistosEnArchivo.add(rut);

    const nombres = leer("nombres").trim();
    const apellidos = leer("apellidos").trim();
    if (!nombres) {
      errores.push({
        fila: numeroFila,
        campo: "nombres",
        mensaje: "Falta el nombre.",
        valorOriginal: "",
      });
      return;
    }
    if (!apellidos) {
      errores.push({
        fila: numeroFila,
        campo: "apellidos",
        mensaje: "Falta el apellido.",
        valorOriginal: "",
      });
      return;
    }

    const tipoContrato = normalizarEnum<TipoContrato>(
      leer("tipoContrato"),
      TIPOS_CONTRATO_VALIDOS,
      "indefinido",
    );
    if (!tipoContrato) {
      errores.push({
        fila: numeroFila,
        campo: "tipoContrato",
        mensaje: `Tipo de contrato desconocido. Usa uno de: ${TIPOS_CONTRATO_VALIDOS.join(", ")}.`,
        valorOriginal: leer("tipoContrato"),
      });
      return;
    }

    const fechaIngreso = esFechaIsoOpcional(leer("fechaIngreso"));
    if (!fechaIngreso) {
      errores.push({
        fila: numeroFila,
        campo: "fechaIngreso",
        mensaje: "Fecha de ingreso inválida. Usa el formato DD-MM-AAAA (ej. 15-01-2024) o AAAA-MM-DD.",
        valorOriginal: leer("fechaIngreso"),
      });
      return;
    }
    // «Hoy» en hora de Chile: con la fecha UTC, después de las ~21:00 se aceptaba la de mañana.
    if (fechaIngreso > fechaISOChile(hoy)) {
      errores.push({
        fila: numeroFila,
        campo: "fechaIngreso",
        mensaje: "La fecha de ingreso no puede ser futura.",
        valorOriginal: fechaIngreso,
      });
      return;
    }

    const sueldoBase = parseNumeroChileno(leer("sueldoBase"));
    if (sueldoBase === null) {
      errores.push({
        fila: numeroFila,
        campo: "sueldoBase",
        mensaje: "No se pudo leer el sueldo base.",
        valorOriginal: leer("sueldoBase"),
      });
      return;
    }
    if (sueldoBase < 0) {
      errores.push({
        fila: numeroFila,
        campo: "sueldoBase",
        mensaje: "El sueldo no puede ser negativo.",
        valorOriginal: String(sueldoBase),
      });
      return;
    }

    const prevision = normalizarEnum<Prevision>(
      leer("prevision"),
      PREVISIONES_VALIDAS,
      "fonasa",
    );
    if (!prevision) {
      errores.push({
        fila: numeroFila,
        campo: "prevision",
        mensaje: `Previsión desconocida. Usa fonasa o isapre.`,
        valorOriginal: leer("prevision"),
      });
      return;
    }

    const mutual = normalizarEnum<Mutual>(
      leer("mutual"),
      MUTUALES_VALIDAS,
      "achs",
    );
    if (!mutual) {
      errores.push({
        fila: numeroFila,
        campo: "mutual",
        mensaje: `Mutual desconocida. Usa una de: ${MUTUALES_VALIDAS.join(", ")}.`,
        valorOriginal: leer("mutual"),
      });
      return;
    }

    aCrear.push({
      fila: numeroFila,
      rut,
      nombres,
      apellidos,
      cargoId: leer("cargo").trim() || "Sin Cargo",
      tipoContrato,
      fechaIngreso,
      sueldoBase,
      afp: leer("afp").trim() || "No informada",
      prevision,
      mutual,
    });
  });

  return { aCrear, yaExistentes, errores, totalFilas: filas.length };
}
