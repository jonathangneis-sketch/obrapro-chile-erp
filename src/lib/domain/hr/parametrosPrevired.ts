/**
 * Parámetros legales vivos — lectura y validación de los indicadores de Previred.
 *
 * ── Por qué existe ──────────────────────────────────────────────────────────
 * La renta mínima imponible, los topes imponibles y las tasas de cada AFP
 * cambian todos los meses o todos los años y vivían quemados en
 * `previredIndicadores.ts`: alguien tenía que acordarse de corregirlos y
 * desplegar. Previred publica cada mes la tabla oficial de «Indicadores
 * Previsionales» (https://www.previred.com/indicadores-previsionales/). Este
 * módulo, PURO, lee esa tabla ya convertida a texto, la valida y la deja lista
 * para guardarse como una versión con vigencia, sin tocar el código.
 *
 * ── Regla de seguridad: fallar cerrado ──────────────────────────────────────
 * Si falta un dato, si un valor sale de un rango razonable o si salta más de lo
 * posible respecto de la versión anterior, NO se acepta ninguna parte de la
 * lectura: `validarParametrosPrevired` devuelve los motivos y el llamador
 * (el cron) deja una alerta en vez de escribir. Un número leído mal en una
 * liquidación es peor que un número de ayer.
 *
 * Esto NO cambia leyes: automatiza valores publicados (montos, topes, tasas).
 * Un cambio de regla (otra fórmula, otro concepto) sigue pidiendo revisión
 * humana; para eso existe la vigilancia normativa (`vigilanciaNormativa.ts`).
 */

import { filaTopesDelPeriodo } from "./previredIndicadores";
import { resolverIMMPeriodo } from "./parametrosLiquidacion";

export interface TasaAfpLeida {
  /** Misma clave que `TASAS_AFP_VIGENTES` (minúsculas, sin tildes). */
  clave: string;
  /** Cargo del trabajador (lo que se descuenta de la liquidación). */
  tasaTrabajador: number;
  /** Cargo del empleador informado en la tabla. */
  tasaEmpleador: number;
  /** Total a pagar informado en la tabla. */
  tasaTotal: number;
}

export interface ParametrosPreviredPeriodo {
  /** Período de las REMUNERACIONES, "YYYY-MM". */
  periodo: string;
  /** Renta mínima imponible, trabajadores dependientes e independientes. */
  rentaMinima: number;
  topeAfpUF: number;
  topeAfpPesos: number;
  topeIpsUF: number;
  topeCesantiaUF: number;
  tasasAfp: TasaAfpLeida[];
  fuente: string;
  /** ISO de cuándo se leyó la fuente. */
  leidoEl: string;
}

export const FUENTE_PREVIRED = "https://www.previred.com/indicadores-previsionales/";

/** Las AFP vigentes. Una ausente o una nueva rechaza la lectura (hay que revisar). */
export const CLAVES_AFP_ESPERADAS = [
  "capital",
  "cuprum",
  "habitat",
  "modelo",
  "planvital",
  "provida",
  "uno",
] as const;

export const NOMBRES_AFP: Record<(typeof CLAVES_AFP_ESPERADAS)[number], string> = {
  capital: "Capital",
  cuprum: "Cuprum",
  habitat: "Habitat",
  modelo: "Modelo",
  planvital: "PlanVital",
  provida: "ProVida",
  uno: "Uno",
};

const MESES: Record<string, string> = {
  enero: "01",
  febrero: "02",
  marzo: "03",
  abril: "04",
  mayo: "05",
  junio: "06",
  julio: "07",
  agosto: "08",
  septiembre: "09",
  setiembre: "09",
  octubre: "10",
  noviembre: "11",
  diciembre: "12",
};

/** Entidades con nombre que pueden aparecer en la página (el resto se deja tal cual). */
const ENTIDADES_NOMBRADAS: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  aacute: "á",
  eacute: "é",
  iacute: "í",
  oacute: "ó",
  uacute: "ú",
  Aacute: "Á",
  Eacute: "É",
  Iacute: "Í",
  Oacute: "Ó",
  Uacute: "Ú",
  ntilde: "ñ",
  Ntilde: "Ñ",
  uuml: "ü",
  Uuml: "Ü",
  ordm: "º",
  ordf: "ª",
  ndash: "–",
  mdash: "—",
};

/**
 * Decodifica entidades HTML (`&#160;`, `&#x24;`, `&iacute;`…). Sin esto, una
 * página que escribe el espacio o la tilde como entidad deja «Cesant&iacute;a»
 * o «$&#160;553.553» en el texto y ningún patrón matchea.
 */
function decodificarEntidades(texto: string): string {
  return texto.replace(
    /&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z][a-z0-9]{1,8}));/gi,
    (original, decimal?: string, hex?: string, nombre?: string) => {
      if (decimal !== undefined || hex !== undefined) {
        const codigo = decimal !== undefined ? Number(decimal) : parseInt(hex as string, 16);
        const valido = codigo >= 1 && codigo <= 0x10ffff && !(codigo >= 0xd800 && codigo <= 0xdfff);
        return valido ? String.fromCodePoint(codigo) : " ";
      }
      const clave = nombre as string;
      return ENTIDADES_NOMBRADAS[clave] ?? ENTIDADES_NOMBRADAS[clave.toLowerCase()] ?? original;
    },
  );
}

/** HTML → texto plano con una sola línea por bloque. */
export function htmlATexto(html: string): string {
  return (
    decodificarEntidades(
      html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<\/(p|div|tr|li|h[1-6]|table|section)>/gi, "\n")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(td|th)>/gi, " | ")
        .replace(/<[^>]+>/g, " "),
    )
      // Espacios de ancho cero y guiones blandos que algunos editores insertan
      // en medio de una palabra: partirían «Independientes» para el patrón.
      .replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, "")
      .replace(/[ \t\u00a0\u202f]+/g, " ")
      .replace(/\s*\n\s*/g, "\n")
      .trim()
  );
}

const sinAcentos = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "");

/** "$3.712.287" → 3712287. */
function pesos(s: string): number {
  return Number(s.replace(/\./g, "").replace(/[^\d]/g, ""));
}

/** "11,44" → 0.1144 (porcentaje en base 100 → fracción). */
function porcentaje(s: string): number {
  return Math.round(Number(s.replace(",", ".")) * 100) / 10_000;
}

/** "135,2" → 135.2. */
function decimal(s: string): number {
  return Number(s.replace(",", "."));
}

/**
 * «remuneraciones noviembre 2026» / «remuneraciones de octubre de 2026» → "2026-11".
 * El texto ya viene sin tildes. Toma la primera mención cuya palabra sea un mes.
 */
function periodoDeTexto(textoSinAcentos: string): string | null {
  for (const pm of textoSinAcentos.matchAll(
    /remuneraciones\s+(?:de\s+)?([a-z]+)\s+(?:de\s+)?(\d{4})/gi,
  )) {
    const mes = MESES[pm[1].toLowerCase()];
    if (mes) return `${pm[2]}-${mes}`;
  }
  return null;
}

/** Período de las remuneraciones que indica la página ("YYYY-MM"), o null si no se lee. */
export function leerPeriodoDeRemuneraciones(fuenteHtmlOTexto: string): string | null {
  return periodoDeTexto(sinAcentos(htmlATexto(fuenteHtmlOTexto)));
}

/**
 * Qué se ve en la página cuando la lectura falla, en pocas líneas para la
 * alerta: cuántos caracteres y líneas quedaron y un extracto junto a cada
 * dato buscado. Los saltos de línea se marcan con «⏎» porque la causa más
 * frecuente de que el patrón no matchee es que la etiqueta y el valor queden
 * en líneas distintas. Así el aviso permite corregir sin abrir la página.
 */
export function diagnosticoDeLectura(fuenteHtmlOTexto: string): string[] {
  const texto = sinAcentos(htmlATexto(fuenteHtmlOTexto));
  const lineas = texto ? texto.split("\n").length : 0;
  const salida = [
    `diagnóstico: la página dejó ${texto.length} caracteres de texto en ${lineas} líneas (⏎ marca un salto de línea)`,
  ];
  const extracto = (rotulo: string, patron: RegExp, antes: number, despues: number) => {
    const m = patron.exec(texto);
    if (!m) {
      salida.push(`diagnóstico «${rotulo}»: no aparece en el texto`);
      return;
    }
    const desde = Math.max(0, m.index - antes);
    salida.push(
      `diagnóstico «${rotulo}»: …${texto.slice(desde, m.index + despues).replace(/\n/g, "⏎")}…`,
    );
  };
  extracto("período", /remuneraciones/i, 40, 100);
  extracto("renta mínima", /dependientes\s+e\s+independientes/i, 60, 140);
  extracto("tope AFP", /afiliados\s+a\s+una\s+afp/i, 40, 140);
  extracto("tasas AFP", /\bcuprum\b/i, 80, 160);
  return salida;
}

/**
 * Comprueba que cada cifra de una lectura aparezca TAL CUAL en el texto de la
 * página. Es la red del respaldo por IA: un modelo puede inventar o confundir
 * un número, y `validarParametrosPrevired` solo mira rangos y variaciones.
 * Devuelve los problemas (vacío si todo calza). No valida rangos.
 */
export function verificarParametrosContraTexto(
  p: ParametrosPreviredPeriodo,
  fuenteHtmlOTexto: string,
): string[] {
  const texto = sinAcentos(htmlATexto(fuenteHtmlOTexto));
  const clave = (n: number) => Math.round(n * 1e6);
  // Montos con puntos de miles («553.553») o, por si la página los escribe sin
  // separador, enteros de 5 o más cifras.
  const montos = new Set(
    [...texto.matchAll(/\d{1,3}(?:\.\d{3})+|\d{5,}/g)].map((m) => clave(pesos(m[0]))),
  );
  const unidades = new Set(
    [...texto.matchAll(/(\d+(?:,\d+)?)\s*uf\b/gi)].map((m) => clave(decimal(m[1]))),
  );
  const porcentajes = new Set(
    [...texto.matchAll(/(\d+,\d+)\s*%/g)].map((m) => clave(porcentaje(m[1]))),
  );

  const problemas: string[] = [];
  const exigir = (conjunto: Set<number>, valor: number, rotulo: string, formato: string) => {
    if (!conjunto.has(clave(valor))) {
      problemas.push(`${rotulo}: el valor leído (${formato}) no aparece en la página`);
    }
  };
  const enPesos = (n: number) => `$${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
  const enPorcentaje = (n: number) => `${String(Math.round(n * 10_000) / 100).replace(".", ",")}%`;

  exigir(montos, p.rentaMinima, "renta mínima imponible", enPesos(p.rentaMinima));
  exigir(montos, p.topeAfpPesos, "tope imponible AFP en pesos", enPesos(p.topeAfpPesos));
  exigir(unidades, p.topeAfpUF, "tope imponible AFP en UF", `${p.topeAfpUF} UF`);
  exigir(unidades, p.topeIpsUF, "tope imponible IPS en UF", `${p.topeIpsUF} UF`);
  exigir(unidades, p.topeCesantiaUF, "tope imponible seguro de cesantía en UF", `${p.topeCesantiaUF} UF`);
  for (const t of p.tasasAfp) {
    const nombre = NOMBRES_AFP[t.clave as keyof typeof NOMBRES_AFP] ?? t.clave;
    exigir(porcentajes, t.tasaTrabajador, `tasa de ${nombre} (cargo del trabajador)`, enPorcentaje(t.tasaTrabajador));
    exigir(porcentajes, t.tasaEmpleador, `tasa de ${nombre} (cargo del empleador)`, enPorcentaje(t.tasaEmpleador));
    exigir(porcentajes, t.tasaTotal, `tasa de ${nombre} (total)`, enPorcentaje(t.tasaTotal));
  }

  // Período: si el encabezado se lee, tiene que coincidir; si no se lee (que es
  // justo cuando entra el respaldo por IA), al menos el año y el mes deben estar.
  const [anio, mm] = p.periodo.split("-");
  const delEncabezado = periodoDeTexto(texto);
  if (delEncabezado) {
    if (delEncabezado !== p.periodo) {
      problemas.push(
        `período de las remuneraciones: se leyó ${p.periodo} pero el encabezado dice ${delEncabezado}`,
      );
    }
  } else {
    const nombresDelMes = Object.entries(MESES)
      .filter(([, n]) => n === mm)
      .map(([nombre]) => nombre);
    const hayMes = nombresDelMes.some((nombre) => new RegExp(`\\b${nombre}\\b`, "i").test(texto));
    if (!anio || !texto.includes(anio) || !hayMes) {
      problemas.push(`período de las remuneraciones: ${p.periodo} no se ve en la página`);
    }
  }
  return problemas;
}

export interface LecturaPrevired {
  parametros: ParametrosPreviredPeriodo | null;
  /** Qué no se pudo leer. Vacío si la lectura está completa. */
  faltantes: string[];
}

/**
 * Lee la página de indicadores (HTML o texto). No valida rangos: eso lo hace
 * `validarParametrosPrevired`. Si algo no se encuentra, lo informa en `faltantes`.
 */
export function leerParametrosPrevired(
  fuenteHtmlOTexto: string,
  leidoEl: string,
): LecturaPrevired {
  const texto = sinAcentos(htmlATexto(fuenteHtmlOTexto));
  const faltantes: string[] = [];

  // Período de las remuneraciones: «con remuneraciones de octubre de 2026».
  const periodo = periodoDeTexto(texto) ?? "";
  if (!periodo) faltantes.push("período de las remuneraciones");

  const buscarPesos = (etiqueta: RegExp, rotulo: string): number => {
    const m = new RegExp(etiqueta.source + "[^$\\n]{0,80}\\$\\s*([\\d.]+)", "i").exec(texto);
    if (!m) {
      faltantes.push(rotulo);
      return NaN;
    }
    return pesos(m[1]);
  };

  const rentaMinima = buscarPesos(
    /dependientes\s+e\s+independientes/,
    "renta mínima imponible (dependientes e independientes)",
  );

  const buscarTope = (etiqueta: RegExp, rotulo: string) => {
    // «Afiliados a una AFP (90 UF) | $3.712.287»
    const m = new RegExp(
      etiqueta.source + "[^\\n]{0,40}?\\(\\s*([\\d.,]+)\\s*UF\\s*\\)[^$\\n]{0,40}\\$\\s*([\\d.]+)",
      "i",
    ).exec(texto);
    if (!m) {
      faltantes.push(rotulo);
      return { uf: NaN, pesos: NaN };
    }
    return { uf: decimal(m[1]), pesos: pesos(m[2]) };
  };

  const afp = buscarTope(/afiliados\s+a\s+una\s+afp/, "tope imponible AFP");
  const ips = buscarTope(/afiliados\s+al\s+ips/, "tope imponible IPS");
  const ces = buscarTope(/seguro\s+de\s+cesantia/, "tope imponible seguro de cesantía");

  const tasasAfp: TasaAfpLeida[] = [];
  for (const clave of CLAVES_AFP_ESPERADAS) {
    const nombre = sinAcentos(NOMBRES_AFP[clave]);
    const m = new RegExp(
      `\\b${nombre}\\b[^\\d\\n]{0,12}(\\d+,\\d+)\\s*%[^\\d\\n]{0,12}(\\d+,\\d+)\\s*%[^\\d\\n]{0,12}(\\d+,\\d+)\\s*%`,
      "i",
    ).exec(texto);
    if (!m) {
      faltantes.push(`tasa de ${NOMBRES_AFP[clave]}`);
      continue;
    }
    tasasAfp.push({
      clave,
      tasaTrabajador: porcentaje(m[1]),
      tasaEmpleador: porcentaje(m[2]),
      tasaTotal: porcentaje(m[3]),
    });
  }

  if (faltantes.length > 0) return { parametros: null, faltantes };

  return {
    parametros: {
      periodo,
      rentaMinima,
      topeAfpUF: afp.uf,
      topeAfpPesos: afp.pesos,
      topeIpsUF: ips.uf,
      topeCesantiaUF: ces.uf,
      tasasAfp,
      fuente: FUENTE_PREVIRED,
      leidoEl,
    },
    faltantes: [],
  };
}

export interface ReferenciaValidacion {
  /** Versión anterior aceptada (o los valores del código si no hay ninguna). */
  anterior?: Pick<
    ParametrosPreviredPeriodo,
    "rentaMinima" | "topeAfpUF" | "topeCesantiaUF" | "tasasAfp"
  > | null;
  /** UF del cierre del período, para cruzar el tope en pesos. */
  ufReferencia?: number;
}

export interface ResultadoValidacion {
  ok: boolean;
  motivos: string[];
}

/** Variación máxima aceptada de la renta mínima entre dos versiones (reajuste legal típico < 10 %). */
const VARIACION_MAX_RENTA_MINIMA = 0.15;
/** Variación máxima aceptada de una tasa AFP entre dos versiones, en fracción (1 punto). */
const VARIACION_MAX_TASA_AFP = 0.01;

export function validarParametrosPrevired(
  p: ParametrosPreviredPeriodo,
  ref: ReferenciaValidacion = {},
): ResultadoValidacion {
  const motivos: string[] = [];
  const dentro = (v: number, min: number, max: number) =>
    Number.isFinite(v) && v >= min && v <= max;

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(p.periodo)) {
    motivos.push(`período inválido «${p.periodo}»`);
  }
  if (!dentro(p.rentaMinima, 300_000, 2_000_000)) {
    motivos.push(`renta mínima fuera de rango (${p.rentaMinima})`);
  }
  if (!dentro(p.topeAfpUF, 60, 150)) motivos.push(`tope AFP fuera de rango (${p.topeAfpUF} UF)`);
  if (!dentro(p.topeIpsUF, 40, 120)) motivos.push(`tope IPS fuera de rango (${p.topeIpsUF} UF)`);
  if (!dentro(p.topeCesantiaUF, 90, 220)) {
    motivos.push(`tope seguro de cesantía fuera de rango (${p.topeCesantiaUF} UF)`);
  }
  if (p.topeIpsUF > p.topeAfpUF) motivos.push("el tope IPS no puede superar al de AFP");

  // El tope en pesos debe cuadrar con UF × valor de la UF (tolerancia 1,5 %).
  if (ref.ufReferencia && ref.ufReferencia > 0 && Number.isFinite(p.topeAfpPesos)) {
    const esperado = p.topeAfpUF * ref.ufReferencia;
    if (Math.abs(p.topeAfpPesos - esperado) / esperado > 0.015) {
      motivos.push(
        `el tope AFP en pesos (${p.topeAfpPesos}) no cuadra con ${p.topeAfpUF} UF × UF (${Math.round(esperado)})`,
      );
    }
  }

  const claves = new Set(p.tasasAfp.map((t) => t.clave));
  for (const c of CLAVES_AFP_ESPERADAS) {
    if (!claves.has(c)) motivos.push(`falta la AFP ${NOMBRES_AFP[c]}`);
  }
  if (p.tasasAfp.length !== CLAVES_AFP_ESPERADAS.length) {
    motivos.push(`se esperaban ${CLAVES_AFP_ESPERADAS.length} AFP y llegaron ${p.tasasAfp.length}`);
  }
  for (const t of p.tasasAfp) {
    if (!dentro(t.tasaTrabajador, 0.09, 0.13)) {
      motivos.push(`tasa de ${t.clave} fuera de rango (${t.tasaTrabajador})`);
    }
    // total = trabajador + empleador (tolerancia de redondeo de 0,01 pp)
    if (Math.abs(t.tasaTrabajador + t.tasaEmpleador - t.tasaTotal) > 0.00011) {
      motivos.push(`en ${t.clave}, trabajador + empleador no suma el total`);
    }
  }

  const ant = ref.anterior;
  if (ant) {
    if (
      ant.rentaMinima > 0 &&
      Math.abs(p.rentaMinima - ant.rentaMinima) / ant.rentaMinima > VARIACION_MAX_RENTA_MINIMA
    ) {
      motivos.push(`la renta mínima cambió más de lo posible (${ant.rentaMinima} → ${p.rentaMinima})`);
    }
    if (Math.abs(p.topeAfpUF - ant.topeAfpUF) > 8) {
      motivos.push(`el tope AFP saltó ${ant.topeAfpUF} → ${p.topeAfpUF} UF`);
    }
    if (Math.abs(p.topeCesantiaUF - ant.topeCesantiaUF) > 12) {
      motivos.push(`el tope de cesantía saltó ${ant.topeCesantiaUF} → ${p.topeCesantiaUF} UF`);
    }
    for (const t of p.tasasAfp) {
      const antes = ant.tasasAfp.find((x) => x.clave === t.clave);
      if (antes && Math.abs(t.tasaTrabajador - antes.tasaTrabajador) > VARIACION_MAX_TASA_AFP) {
        motivos.push(`la tasa de ${t.clave} saltó ${antes.tasaTrabajador} → ${t.tasaTrabajador}`);
      }
    }
  }

  return { ok: motivos.length === 0, motivos };
}

/** ¿Cambió algo respecto de la versión anterior? Evita escribir (y notificar) sin novedad. */
export function parametrosIguales(
  a: ParametrosPreviredPeriodo,
  b: ParametrosPreviredPeriodo,
): boolean {
  const orden = (t: TasaAfpLeida[]) =>
    [...t]
      .sort((x, y) => x.clave.localeCompare(y.clave))
      .map((x) => [x.clave, x.tasaTrabajador, x.tasaEmpleador, x.tasaTotal]);
  return (
    a.periodo === b.periodo &&
    a.rentaMinima === b.rentaMinima &&
    a.topeAfpUF === b.topeAfpUF &&
    a.topeAfpPesos === b.topeAfpPesos &&
    a.topeIpsUF === b.topeIpsUF &&
    a.topeCesantiaUF === b.topeCesantiaUF &&
    JSON.stringify(orden(a.tasasAfp)) === JSON.stringify(orden(b.tasasAfp))
  );
}

export type EstadoVersionParametros = "exacto" | "arrastrado" | "sin_dato";

export interface VersionResuelta {
  version: ParametrosPreviredPeriodo | null;
  estado: EstadoVersionParametros;
}

/** Cuántos meses hacia atrás se acepta arrastrar una versión antes de pedir revisión. */
export const MESES_MAX_ARRASTRE = 2;

function mesesEntre(desde: string, hasta: string): number {
  const [a1, m1] = desde.split("-").map(Number);
  const [a2, m2] = hasta.split("-").map(Number);
  return (a2 - a1) * 12 + (m2 - m1);
}

/**
 * Versión que corresponde al período: la exacta, o la más reciente anterior
 * (`arrastrado`, hasta `MESES_MAX_ARRASTRE` meses). Más allá de eso o sin
 * ninguna: `sin_dato`, y el llamador cae a los valores del código con aviso.
 */
export function resolverVersionParametros(
  periodo: string,
  versiones: readonly ParametrosPreviredPeriodo[],
): VersionResuelta {
  const exacta = versiones.find((v) => v.periodo === periodo);
  if (exacta) return { version: exacta, estado: "exacto" };
  const anteriores = versiones
    .filter((v) => v.periodo < periodo)
    .sort((x, y) => (x.periodo < y.periodo ? 1 : -1));
  const ultima = anteriores[0];
  if (ultima && mesesEntre(ultima.periodo, periodo) <= MESES_MAX_ARRASTRE) {
    return { version: ultima, estado: "arrastrado" };
  }
  return { version: null, estado: "sin_dato" };
}

// ── Uso en la liquidación ────────────────────────────────────────────────────

/** Ids de documento a consultar para un período: el mismo mes y los dos anteriores. */
export function periodosCandidatos(periodo: string): string[] {
  const m = /^(\d{4})-(\d{2})$/.exec(periodo);
  if (!m) return [];
  const base = Number(m[1]) * 12 + (Number(m[2]) - 1);
  return Array.from({ length: MESES_MAX_ARRASTRE + 1 }, (_, atras) => {
    const n = base - atras;
    return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;
  });
}

export interface ParametrosLiquidacionVivos {
  /** Renta mínima imponible (base del tope de gratificación). */
  immMensual: number;
  topeImponibleUF: number;
  topeCesantiaUF: number;
  /** Tasa del trabajador por clave de AFP. */
  tasaTrabajadorPorAfp: Record<string, number>;
  /** Período de la versión usada, "YYYY-MM". */
  periodoFuente: string;
  estado: Exclude<EstadoVersionParametros, "sin_dato">;
  fuente: string;
}

/** Valores listos para pasar al motor, o `null` si no hay versión utilizable (se usan los del código). */
export function parametrosParaLiquidacion(
  periodo: string,
  versiones: readonly ParametrosPreviredPeriodo[],
): ParametrosLiquidacionVivos | null {
  const { version, estado } = resolverVersionParametros(periodo, versiones);
  if (!version || estado === "sin_dato") return null;
  // Una versión ARRASTRADA de otro mes no puede tapar un valor más nuevo ya
  // cargado en el código (p. ej. el ingreso mínimo de enero, cargado al salir el
  // decreto, contra la versión de diciembre: ganaba diciembre, en silencio).
  // El ingreso mínimo nunca baja, así que manda el mayor de los dos.
  const filaTopes = estado === "arrastrado" ? filaTopesDelPeriodo(periodo) : null;
  const topesDelCodigo =
    filaTopes && filaTopes.desdePeriodo > version.periodo ? filaTopes : null;
  return {
    immMensual: Math.max(version.rentaMinima, resolverIMMPeriodo(periodo)),
    topeImponibleUF: topesDelCodigo?.topeImponibleUF ?? version.topeAfpUF,
    topeCesantiaUF: topesDelCodigo?.topeCesantiaUF ?? version.topeCesantiaUF,
    tasaTrabajadorPorAfp: Object.fromEntries(
      version.tasasAfp.map((t) => [t.clave, t.tasaTrabajador]),
    ),
    periodoFuente: version.periodo,
    estado,
    fuente: version.fuente,
  };
}

/**
 * Tasa AFP con la cifra vigente: conserva nombre y código Previred de la tabla
 * del código y sustituye solo la tasa del trabajador si hay versión viva.
 */
export function conTasaVigente<T extends { clave: string; tasaTotal: number }>(
  tasa: T | null,
  vivos: ParametrosLiquidacionVivos | null,
): T | null {
  if (!tasa || !vivos) return tasa;
  const viva = vivos.tasaTrabajadorPorAfp[tasa.clave];
  return typeof viva === "number" ? { ...tasa, tasaTotal: viva } : tasa;
}
