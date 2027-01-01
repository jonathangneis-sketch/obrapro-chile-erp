/**
 * OBRAPRO CHILE — Motor de importación de presupuesto (puro, testeable).
 *
 * ── Por qué se extrajo del hook (fix de datos, oct-2026) ──────────────────────
 *
 * El importador anterior, dentro de `useImportadorPresupuesto`, hacía:
 *
 *   1. `delete` de TODAS las partidas existentes, en lotes de 400.
 *   2. `set` de las nuevas, en lotes de 400, con `avancePct: 0`,
 *      `costoIncurridoTotal: 0` y un **docId aleatorio nuevo**.
 *
 * Consecuencias, todas irreversibles desde la interfaz:
 *
 *   · Si fallaba el lote 3 de 10, quedaban el 100 % del presupuesto viejo
 *     borrado y el 30 % del nuevo. No había rollback ni snapshot.
 *   · Reimportar en una obra a medio andar **ponía el avance físico y los
 *     costos reales en cero**: los m² ejecutados y los millones de pesos
 *     incurridos desaparecían del presupuesto maestro.
 *   · Al crear docIds nuevos, todos los partes diarios, EDPs y filas de
 *     valorización que apuntaban a la partida vieja quedaban huérfanos: el
 *     avance seguía existiendo pero sin partida a la que atribuírselo.
 *   · `parseFloat(valor) || 0` convertía en cero silencioso cualquier typo
 *     ("45,5 m2" → 0), sin avisar.
 *   · El parseo de números estaba roto: `.replace(/,/g, '.')` convierte
 *     "1.234,56" (formato chileno) en "1.234.56", que `parseFloat` lee 1.234.
 *
 * Este módulo no hace E/S: recibe filas y partidas existentes, y devuelve un
 * plan. El hook lo aplica. Así el comportamiento se puede testear sin
 * Firestore y el usuario ve un diff ANTES de escribir nada.
 */

import { calcularSubtotal } from "@/lib/domain/financial/money";
import { claveCapitulo } from "@/lib/domain/presupuesto/capitulos";

/** Una partida del presupuesto maestro tal como vive hoy en Firestore. */
export interface PartidaExistente {
  id: string;
  codigo: string;
  descripcion: string;
  unidad?: string;
  cantidad: number;
  precioUnitario: number;
  subtotal?: number;
  itemId?: string;
  /** Título del capítulo tal como venía en el archivo importado. */
  capituloNombre?: string;
  /** Porcentaje de avance físico ya registrado. NO debe perderse al reimportar. */
  avancePct?: number;
  costoIncurridoTotal?: number;
  costoIncurridoMateriales?: number;
  costoIncurridoManoObra?: number;
  costoIncurridoEquipos?: number;
}

/** Columnas del CSV que el usuario mapeó. */
export interface MapeoColumnas {
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: string;
  precioUnitario: string;
}

export type FilaCruda = Record<string, unknown>;

/**
 * Palabras clave con que se reconoce cada columna del archivo (se compara en
 * minúsculas y por inclusión). La plantilla descargable
 * (`plantillaPresupuesto.ts`) usa encabezados que calzan con estas claves.
 */
export const CLAVES_COLUMNAS: Record<keyof MapeoColumnas, string[]> = {
  codigo: ["codigo", "item", "código"],
  descripcion: ["descrip", "nombre", "partida", "actividad"],
  unidad: ["und", "unidad", "uni"],
  cantidad: ["cant", "metrado"],
  precioUnitario: ["precio", "p.u", "pu", "costo"],
};

/**
 * Propone qué columna del archivo alimenta cada campo. Devuelve `""` cuando
 * no encuentra una; la pantalla deja que el usuario lo corrija antes de
 * importar. (Misma regla que antes vivía dentro del hook.)
 */
export function detectarMapeoPresupuesto(encabezados: string[]): MapeoColumnas {
  const buscar = (claves: string[]) =>
    encabezados.find((campo) =>
      claves.some((k) => campo.toLowerCase().includes(k)),
    ) ?? "";
  return {
    codigo: buscar(CLAVES_COLUMNAS.codigo),
    descripcion: buscar(CLAVES_COLUMNAS.descripcion),
    unidad: buscar(CLAVES_COLUMNAS.unidad),
    cantidad: buscar(CLAVES_COLUMNAS.cantidad),
    precioUnitario: buscar(CLAVES_COLUMNAS.precioUnitario),
  };
}

export interface ErrorFila {
  /** Índice en el CSV (base 1, como lo ve el usuario en Excel). */
  fila: number;
  codigo: string;
  campo: "cantidad" | "precioUnitario" | "descripcion";
  mensaje: string;
  valorOriginal: string;
}

export interface PartidaValidada {
  fila: number;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  capituloNombre?: string;
}

export type AccionPartida = "crear" | "actualizar" | "sinCambios";

export interface PlanImportacion {
  /** Partidas que no existen todavía → se crean. */
  aCrear: PartidaValidada[];
  /**
   * Partidas que ya existen y cambian precio/metrado → se actualizan SOLO esos
   * campos. `avancePct` y los costos incurridos se conservan intactos.
   */
  aActualizar: Array<{
    existente: PartidaExistente;
    cambios: {
      cantidad?: number;
      precioUnitario?: number;
      descripcion?: string;
      capituloNombre?: string;
    };
    subtotalNuevo: number;
  }>;
  /** Partidas del CSV idénticas a las actuales → no se tocan. */
  sinCambios: PartidaValidada[];
  /** Partidas que existen en Firestore y NO aparecen en el CSV. */
  aRetirar: PartidaExistente[];
  /** Filas que no se pudieron leer. No se ignoran en silencio. */
  errores: ErrorFila[];
  /** Filas que solo titulan un capítulo o subcapítulo (no son partidas). */
  titulos: number;
  totalFilas: number;
}

/**
 * Parsea un número aceptando los formatos que de verdad se usan en un
 * presupuesto chileno.
 *
 * Acepta:
 *   "1.234,56"  → 1234.56   (formato CL es-1: punto miles, coma decimal)
 *   "1,234.56"  → 1234.56   (formato anglosajón)
 *   "1234,56"   → 1234.56
 *   "1234.56"   → 1234.56
 *   "$ 1.234"   → 1234
 *   "12"        → 12
 *
 * La heurística es la estándar y la que usan las hojas de cálculo: si hay
 * ambos separadores, el ÚLTIMO es el decimal; si hay uno solo, se decide por la
 * cantidad de dígitos que siguen (3 dígitos = separador de miles).
 *
 * Devuelve `null` si no hay ningún número interpretable, para que el llamador
 * pueda reportar el error en vez de guardar un 0 silencioso.
 */
/**
 * Decide si el separador es de MILES o si es el separador DECIMAL.
 *
 * La regla ingenua ("3 dígitos detrás ⇒ miles") es la que usan las hojas de
 * cálculo, y es la que convierte "50000,000" en 50.000.000: un precio unitario
 * de $50.000 con decimales de relleno se convertía en cincuenta millones. En
 * un presupuesto importado a ciegas, eso es un daño silencioso de stature.
 *
 * La regla correcta es validar que los grupos **parezcan** agrupación de
 * miles: el primer grupo tiene 1–3 dígitos y todos los siguientes
 * exactamente 3. "50000,000" no cumple (primer grupo de 5 dígitos) → decimal.
 * "12.345.678" sí cumple → miles. "850,5" no cumple → decimal.
 *
 * Dos reglas más (30-dic-2026), porque el archivo típico es un CSV de Excel en
 * español, donde la coma ES el decimal:
 *  - Una sola coma nunca es miles: "0,125" m³ o "1,250" kg son decimales.
 *    Antes "0,125" se leía como 125 y la partida pasaba la validación con una
 *    cantidad mil veces mayor. Solo dos o más comas ("1,234,567") se toman
 *    como agrupación anglosajona.
 *  - Una parte entera 0 nunca es miles: "0.125" es 0,125.
 */
function pareceMiles(texto: string, sep: string): boolean {
  if (texto.indexOf(sep) === -1) return false;
  const grupos = texto.split(sep);
  if (grupos.length < 2) return false;
  if (sep === "," && grupos.length < 3) return false;
  if (!/^[1-9]\d{0,2}$/.test(grupos[0])) return false;
  return grupos.slice(1).every((g) => /^\d{3}$/.test(g));
}

export function parseNumeroChileno(bruto: unknown): number | null {
  if (typeof bruto === "number") return Number.isFinite(bruto) ? bruto : null;
  if (bruto === null || bruto === undefined) return null;

  const crudo = String(bruto);

  /**
   * Si hay letras, NO es un número: es texto que alguien pegó por error.
   *
   * No se puede simplemente "limpiar" y quedarse con los dígitos: en
   * "45,5 m2" el 2 de la unidad se comería como decimal y la fila pasaría por
   * válida con un metrado equivocado. Un presupuesto que dice 45,52 m² donde
   * el ingeniero escribió 45,5 m2 es un error de cientos de miles. Se rechaza
   * y se reporta la fila.
   */
  if (/[a-zA-Z]/.test(crudo)) return null;

  const limpio = crudo.replace(/\s/g, "").replace(/[^\d.,\-]/g, "");
  if (limpio === "" || limpio === "-") return null;

  const negativo = limpio.startsWith("-");
  const sinSigno = negativo ? limpio.slice(1) : limpio;

  const ultimaComa = sinSigno.lastIndexOf(",");
  const ultimoPunto = sinSigno.lastIndexOf(".");
  let normalizado: string;

  if (ultimaComa !== -1 && ultimoPunto !== -1) {
    // Ambos separadores: gana el de la derecha como decimal.
    normalizado =
      ultimaComa > ultimoPunto
        ? sinSigno.replace(/\./g, "").replace(",", ".")
        : sinSigno.replace(/,/g, "");
  } else if (ultimaComa !== -1) {
    normalizado = pareceMiles(sinSigno, ",")
      ? sinSigno.replace(/,/g, "")
      : sinSigno.replace(",", ".");
  } else if (ultimoPunto !== -1) {
    normalizado = pareceMiles(sinSigno, ".")
      ? sinSigno.replace(/\./g, "")
      : sinSigno;
  } else {
    normalizado = sinSigno;
  }

  const n = Number(normalizado);
  if (!Number.isFinite(n)) return null;
  return negativo ? -n : n;
}

/** Redondeo a 2 decimales evitando el ruido de coma flotante. */
function redondear2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Tolerancia para considerar dos cantidades iguales (evita escrituras inútiles). */
const EPS = 0.005;

function casiIgual(a: number, b: number): boolean {
  return Math.abs(a - b) < EPS;
}

/** Normaliza un código de partida para comparar: sin espacios ni mayúsculas. */
function claveCodigo(codigo: string): string {
  return codigo.trim().toUpperCase().replace(/\s+/g, "");
}

/** «2.1.» y « 2.1 » son el mismo tramo al buscar hijos. */
function codigoSinPunto(codigo: string): string {
  return claveCodigo(codigo).replace(/\.+$/, "");
}

/**
 * Filas de título: tienen código y descripción, no traen unidad, cantidad ni
 * precio, y otras filas cuelgan de su código. Sin hijos no es un título, es una
 * partida incompleta y se reporta como error.
 */
function detectarTitulos(filas: FilaCruda[], mapeo: MapeoColumnas) {
  const vacia = (fila: FilaCruda, columna: string) =>
    !columna || String(fila[columna] ?? "").trim() === "";
  const codigos = filas.map((f) => codigoSinPunto(String(f[mapeo.codigo] ?? "")));
  const conHijos = new Set<string>();
  for (const c of codigos) {
    const tramos = c.split(".");
    for (let i = 1; i < tramos.length; i++) conHijos.add(tramos.slice(0, i).join("."));
  }
  const indices = new Set<number>();
  const capitulos = new Map<string, string>();
  filas.forEach((fila, i) => {
    const codigo = codigos[i];
    const descripcion = String(fila[mapeo.descripcion] ?? "").trim();
    if (!codigo || !descripcion || !conHijos.has(codigo)) return;
    if (!vacia(fila, mapeo.unidad) || !vacia(fila, mapeo.cantidad) || !vacia(fila, mapeo.precioUnitario)) return;
    indices.add(i);
    if (!codigo.includes(".")) capitulos.set(claveCapitulo(codigo), descripcion);
  });
  return { indices, capitulos };
}

/**
 * Construye el plan de importación: valida cada fila, la compara contra lo que
 * ya está en Firestore y clasifica qué se crea, qué se actualiza, qué no se
 * toca y qué se retira.
 *
 * NO escribe nada. El hook lo usa tanto para el dry-run (lo que se le muestra
 * al usuario) como para la ejecución real, de modo que lo que se revisó es
 * exactamente lo que se escribe.
 */
export function planearImportacion(
  filas: FilaCruda[],
  mapeo: MapeoColumnas,
  existentes: PartidaExistente[],
): PlanImportacion {
  const porCodigo = new Map<string, PartidaExistente>();
  for (const p of existentes) {
    const k = claveCodigo(p.codigo ?? "");
    if (k) porCodigo.set(k, p);
  }

  const errores: ErrorFila[] = [];
  const aCrear: PartidaValidada[] = [];
  const aActualizar: PlanImportacion["aActualizar"] = [];
  const sinCambios: PartidaValidada[] = [];
  const vistos = new Set<string>();
  const titulos = detectarTitulos(filas, mapeo);

  filas.forEach((fila, idx) => {
    const numeroFila = idx + 2; // +1 por el encabezado, +1 porque es base 1
    const codigo = String(fila[mapeo.codigo] ?? "").trim();
    const descripcion = String(fila[mapeo.descripcion] ?? "").trim();

    if (!codigo) {
      errores.push({
        fila: numeroFila,
        codigo: "(vacío)",
        campo: "descripcion",
        mensaje: "La fila no tiene código de partida.",
        valorOriginal: "",
      });
      return;
    }

    if (titulos.indices.has(idx)) {
      // Cuenta como visto: no se propone retirar una partida con ese código.
      vistos.add(claveCodigo(codigo));
      return;
    }

    // Código repetido dentro del mismo archivo: el último gana, pero se avisa.
    const clave = claveCodigo(codigo);
    if (vistos.has(clave)) {
      errores.push({
        fila: numeroFila,
        codigo,
        campo: "descripcion",
        mensaje:
          "Código duplicado dentro del archivo; se usará la última fila.",
        valorOriginal: codigo,
      });
    }
    vistos.add(clave);

    if (!descripcion) {
      errores.push({
        fila: numeroFila,
        codigo,
        campo: "descripcion",
        mensaje: "La partida no tiene descripción.",
        valorOriginal: "",
      });
      return;
    }

    const cantidad = parseNumeroChileno(fila[mapeo.cantidad]);
    if (cantidad === null) {
      errores.push({
        fila: numeroFila,
        codigo,
        campo: "cantidad",
        mensaje:
          "No se pudo leer el metrado. Revisa que no traiga unidades pegadas.",
        valorOriginal: String(fila[mapeo.cantidad] ?? ""),
      });
      return;
    }

    const precioUnitario = parseNumeroChileno(fila[mapeo.precioUnitario]);
    if (precioUnitario === null) {
      errores.push({
        fila: numeroFila,
        codigo,
        campo: "precioUnitario",
        mensaje: "No se pudo leer el precio unitario.",
        valorOriginal: String(fila[mapeo.precioUnitario] ?? ""),
      });
      return;
    }

    if (cantidad < 0 || precioUnitario < 0) {
      errores.push({
        fila: numeroFila,
        codigo,
        campo: cantidad < 0 ? "cantidad" : "precioUnitario",
        mensaje: "No se admiten valores negativos en un presupuesto.",
        valorOriginal: String(cantidad < 0 ? cantidad : precioUnitario),
      });
      return;
    }

    const unidad = mapeo.unidad
      ? String(fila[mapeo.unidad] ?? "UN").trim() || "UN"
      : "UN";
    const validada: PartidaValidada = {
      fila: numeroFila,
      codigo,
      descripcion,
      unidad,
      cantidad,
      precioUnitario,
      subtotal: calcularSubtotal(cantidad, precioUnitario),
    };
    const capituloNombre = titulos.capitulos.get(claveCapitulo(codigo));
    if (capituloNombre) validada.capituloNombre = capituloNombre;

    const actual = porCodigo.get(clave);
    if (!actual) {
      aCrear.push(validada);
      return;
    }

    const cambios: {
      cantidad?: number;
      precioUnitario?: number;
      descripcion?: string;
      capituloNombre?: string;
    } = {};
    // Un archivo sin títulos no borra el nombre que ya tenía la partida.
    if (capituloNombre && actual.capituloNombre !== capituloNombre)
      cambios.capituloNombre = capituloNombre;
    if (!casiIgual(actual.cantidad, cantidad)) cambios.cantidad = cantidad;
    if (!casiIgual(actual.precioUnitario, precioUnitario))
      cambios.precioUnitario = precioUnitario;
    if ((actual.descripcion ?? "") !== descripcion)
      cambios.descripcion = descripcion;

    if (Object.keys(cambios).length === 0) {
      sinCambios.push(validada);
    } else {
      aActualizar.push({
        existente: actual,
        cambios,
        subtotalNuevo: redondear2(
          (cambios.cantidad ?? actual.cantidad) *
            (cambios.precioUnitario ?? actual.precioUnitario),
        ),
      });
    }
  });

  // Lo que ya estaba en Firestore y no vino en el archivo.
  const aRetirar = existentes.filter((p) => {
    const k = claveCodigo(p.codigo ?? "");
    return k !== "" && !vistos.has(k);
  });

  return {
    aCrear,
    aActualizar,
    sinCambios,
    aRetirar,
    errores,
    titulos: titulos.indices.size,
    totalFilas: filas.length,
  };
}

/**
 * Arma el objeto a escribir para una partida existente.
 *
 * Explícitamente NO toca `avancePct` ni los costos incurridos: son el registro
 * de lo que realmente se ejecutó en obra, y un reimporte del presupuesto NO
 * puede borrarlos. Ese era el daño más grave del importador anterior.
 */
export function camposActualizacionPartida(
  plan: PlanImportacion["aActualizar"][number],
): Record<string, unknown> {
  return {
    descripcion: plan.cambios.descripcion ?? plan.existente.descripcion,
    unidad: plan.existente.unidad ?? "UN",
    cantidad: plan.cambios.cantidad ?? plan.existente.cantidad,
    precioUnitario:
      plan.cambios.precioUnitario ?? plan.existente.precioUnitario,
    subtotal: plan.subtotalNuevo,
    itemId: plan.existente.itemId ?? "",
    ...(plan.cambios.capituloNombre ? { capituloNombre: plan.cambios.capituloNombre } : {}),
  };
}

/** Resumen para mostrarle al usuario antes de confirmar. */
export function resumirPlan(plan: PlanImportacion): string {
  const partes: string[] = [];
  if (plan.aCrear.length) partes.push(`${plan.aCrear.length} nuevas`);
  if (plan.aActualizar.length)
    partes.push(`${plan.aActualizar.length} actualizadas`);
  if (plan.sinCambios.length)
    partes.push(`${plan.sinCambios.length} sin cambios`);
  if (plan.aRetirar.length) partes.push(`${plan.aRetirar.length} retiradas`);
  const cuerpo = partes.length ? partes.join(", ") : "sin cambios";
  return `${cuerpo}${plan.errores.length ? ` · ${plan.errores.length} filas con error` : ""}`;
}
