/**
 * Licencia del instalador eléctrico: qué clase puede proyectar, ejecutar o
 * dirigir cada tipo de instalación (DS 92/1983 arts. 6° y 7°; DS 8/2019 art. 8°;
 * RIC N°18 numeral 5.2 y RIC N°19 numeral 9.1.4).
 *
 * En Chile solo existen las clases A, B, C y D (verificado en la SEC el 1-nov-2026).
 *
 * Clasificación del art. 6° (tipos de instalación):
 *   A  alta y baja tensión, sin límite de potencia.
 *   B  baja tensión, hasta 500 kW de potencia instalada.
 *   C  con riesgo de explosión o incendio, o para espectáculos públicos o de
 *      diversión: C1 alta y baja tensión sin límite; C2 baja tensión hasta 500 kW.
 *   D  alumbrado en baja tensión, hasta 100 kW totales; alimentadores y
 *      subalimentadores de hasta 10 kW por fase y 100 m.
 *   E  calefacción y fuerza motriz en baja tensión, hasta 50 kW totales; mismos
 *      límites por alimentador que D.
 *   F  alumbrado en baja tensión, hasta 10 kW totales, sin alimentadores.
 *   G  calefacción y fuerza motriz en baja tensión, hasta 5 kW totales, sin
 *      alimentadores.
 *
 * Art. 7° (alcance por clase para proyectar, ejecutar o dirigir):
 *   clase A → todos (A, B, C1, C2, D, E, F, G);
 *   clase B → B, C2, D, E, F, G;
 *   clase C → D, E, F, G;
 *   clase D → F, G.
 */

import { REGISTRO_NORMAS_VIGENTES } from "@/lib/normativa/registroVigencias";

export type ClaseInstalador = "A" | "B" | "C" | "D";
export type TipoInstalacionSEC = "A" | "B" | "C1" | "C2" | "D" | "E" | "F" | "G";
export type RolInstalador = "proyectar" | "ejecutar" | "dirigir";

/** Mayor a menor alcance: D, C, B, A. */
export const CLASES_INSTALADOR: readonly ClaseInstalador[] = [
  "D",
  "C",
  "B",
  "A",
];

export const NORMAS_LICENCIA_IDS = ["ds-92-1983", "ds-8-2019", "ric-01-19"] as const;

export const FUENTE_LICENCIA =
  "Clases A, B, C y D según la SEC (verificado el 1-nov-2026) y DS 92/1983 arts. 6° y 7°; DS 8/2019 art. 8°, RIC N°18 5.2 y RIC N°19 9.1.4 remiten a ellas. Cotejar con el texto consolidado de la BCN.";

export interface DefinicionTipoInstalacion {
  id: TipoInstalacionSEC;
  nombre: string;
  descripcion: string;
}

export const TIPOS_INSTALACION: readonly DefinicionTipoInstalacion[] = [
  {
    id: "A",
    nombre: "Tipo A",
    descripcion: "Alta y baja tensión, sin límite de potencia instalada.",
  },
  {
    id: "B",
    nombre: "Tipo B",
    descripcion: "Baja tensión, hasta 500 kW de potencia instalada.",
  },
  {
    id: "C1",
    nombre: "Tipo C1",
    descripcion:
      "Riesgo de explosión o incendio, o espectáculos públicos o de diversión, en alta y baja tensión sin límite de potencia.",
  },
  {
    id: "C2",
    nombre: "Tipo C2",
    descripcion:
      "Riesgo de explosión o incendio, o espectáculos públicos o de diversión, en baja tensión hasta 500 kW.",
  },
  {
    id: "D",
    nombre: "Tipo D",
    descripcion:
      "Alumbrado en baja tensión, hasta 100 kW totales (alimentadores de hasta 10 kW por fase y 100 m).",
  },
  {
    id: "E",
    nombre: "Tipo E",
    descripcion:
      "Calefacción y fuerza motriz en baja tensión, hasta 50 kW totales (alimentadores de hasta 10 kW por fase y 100 m).",
  },
  {
    id: "F",
    nombre: "Tipo F",
    descripcion:
      "Alumbrado en baja tensión, hasta 10 kW totales, sin alimentadores.",
  },
  {
    id: "G",
    nombre: "Tipo G",
    descripcion:
      "Calefacción y fuerza motriz en baja tensión, hasta 5 kW totales, sin alimentadores.",
  },
];

/** Art. 7°: tipos que cada clase puede proyectar, ejecutar o dirigir. */
const PROYECTA: Record<ClaseInstalador, readonly TipoInstalacionSEC[]> = {
  A: ["A", "B", "C1", "C2", "D", "E", "F", "G"],
  B: ["B", "C2", "D", "E", "F", "G"],
  C: ["D", "E", "F", "G"],
  D: ["F", "G"],
};

const EJECUTA: Record<ClaseInstalador, readonly TipoInstalacionSEC[]> = PROYECTA;

export function tiposPermitidos(
  clase: ClaseInstalador,
  rol: RolInstalador = "proyectar",
): readonly TipoInstalacionSEC[] {
  return rol === "ejecutar" ? EJECUTA[clase] : PROYECTA[clase];
}

export function puedeActuar(
  clase: ClaseInstalador,
  tipo: TipoInstalacionSEC,
  rol: RolInstalador = "proyectar",
): boolean {
  return tiposPermitidos(clase, rol).includes(tipo);
}

/**
 * Normaliza una clase de instalador: solo A, B, C o D.
 * Cualquier otro valor (incluyendo la inexistente clase E) retorna "" (sin declarar).
 */
export function normalizarClaseInstalador(valor: unknown): ClaseInstalador | "" {
  return valor === "A" || valor === "B" || valor === "C" || valor === "D"
    ? valor
    : "";
}

const ALCANCE_CORTO: Record<ClaseInstalador, string> = {
  A: "todas las instalaciones, alta y baja tensión, sin límite de potencia",
  B: "baja tensión hasta 500 kW (incluye riesgo de explosión o incendio y espectáculos en baja tensión)",
  C: "alumbrado hasta 100 kW y calefacción y fuerza motriz hasta 50 kW, en baja tensión",
  D: "alumbrado hasta 10 kW y calefacción y fuerza motriz hasta 5 kW, en baja tensión, sin alimentadores",
};

export function alcanceClase(clase: ClaseInstalador): string {
  return ALCANCE_CORTO[clase];
}

const ETIQUETA_OPCION: Record<ClaseInstalador, string> = {
  A: "Clase A · Proyecta, ejecuta y dirige en alta y baja tensión sin límite de potencia",
  B: "Clase B · Baja tensión hasta 500 kW",
  C: "Clase C · Baja tensión hasta 100 kW alumbrado y 50 kW fuerza/clima",
  D: "Clase D · Alumbrado hasta 10 kW y fuerza/clima hasta 5 kW sin alimentadores",
};

export function etiquetaClaseInstalador(clase: ClaseInstalador): string {
  return ETIQUETA_OPCION[clase];
}

export const REQUISITO_TITULO: Record<ClaseInstalador, string> = {
  A: "Ingeniero Civil Electricista o Ingeniero de Ejecución Electricista (o equivalente)",
  B: "Técnico Electricista (o equivalente)",
  C: "Técnico Electricista (o equivalente)",
  D: "Técnico medio en electricidad o capacitación calificada (DS 92 art. 8°)",
};

// ─── Evaluación del proyecto ─────────────────────────────────────────────────

export type RiesgoDS92 = "si" | "posible" | "no";

export interface EntradaLicencia {
  clase: ClaseInstalador | "";
  potenciaKw: number;
  alumbradoKw?: number;
  fuerzaKw?: number;
  mediaTension: boolean | null;
  riesgo: RiesgoDS92;
  alimentadores: boolean | null;
  rol?: RolInstalador;
}

export type EstadoLicenciaElectrica =
  "dentro" | "excede" | "verificar" | "sin-datos";

export type IncertidumbreLicencia =
  "tension" | "alimentadores" | "riesgo" | "circuitos-sin-clasificar";

export interface EvaluacionLicenciaElectrica {
  estado: EstadoLicenciaElectrica;
  claseMinima: ClaseInstalador | null;
  claseMaxima: ClaseInstalador | null;
  tipos: TipoInstalacionSEC[];
  incertidumbres: IncertidumbreLicencia[];
  detalle: string[];
  supuestos: string[];
  mensaje: string;
  fuente: string;
}

const CLASE_MINIMA_DE_TIPO: Record<TipoInstalacionSEC, ClaseInstalador> = {
  A: "A",
  C1: "A",
  B: "B",
  C2: "B",
  D: "C",
  E: "C",
  F: "D",
  G: "D",
};

const ORDEN_CLASE: Record<ClaseInstalador, number> = {
  D: 0,
  C: 1,
  B: 2,
  A: 3,
};

function claseMinimaDeTipos(
  tipos: readonly TipoInstalacionSEC[],
): ClaseInstalador {
  return tipos.reduce<ClaseInstalador>((acc, t) => {
    const c = CLASE_MINIMA_DE_TIPO[t];
    return ORDEN_CLASE[c] > ORDEN_CLASE[acc] ? c : acc;
  }, "D");
}

const KW_B_MAX = 500;
const KW_D_MAX = 100;
const KW_E_MAX = 50;
const KW_F_MAX = 10;
const KW_G_MAX = 5;

interface Escenario {
  mediaTension: boolean;
  riesgo: boolean;
  alimentadores: boolean;
  residuo: "alumbrado" | "fuerza" | "ninguno";
}

function tiposDeEscenario(
  e: Escenario,
  potenciaKw: number,
  alumbradoKw: number,
  fuerzaKw: number,
  residuoKw: number,
): TipoInstalacionSEC[] {
  const a = alumbradoKw + (e.residuo === "alumbrado" ? residuoKw : 0);
  const f = fuerzaKw + (e.residuo === "fuerza" ? residuoKw : 0);

  if (e.mediaTension || potenciaKw > KW_B_MAX) return e.riesgo ? ["C1"] : ["A"];
  if (e.riesgo) return ["C2"];

  const tipos: TipoInstalacionSEC[] = [];
  const alumbradoFueraDeD = a > KW_D_MAX;
  const fuerzaFueraDeE = f > KW_E_MAX;
  if (alumbradoFueraDeD || fuerzaFueraDeE) {
    return ["B"];
  }
  if (a > 0) tipos.push(a <= KW_F_MAX && !e.alimentadores ? "F" : "D");
  if (f > 0) tipos.push(f <= KW_G_MAX && !e.alimentadores ? "G" : "E");
  if (tipos.length === 0) tipos.push("F");
  return tipos;
}

function combinaciones(
  entrada: EntradaLicencia,
  hayResiduo: boolean,
): Escenario[] {
  const tension =
    entrada.mediaTension === null ? [false, true] : [entrada.mediaTension];
  const riesgo =
    entrada.riesgo === "posible" ? [false, true] : [entrada.riesgo === "si"];
  const alim =
    entrada.alimentadores === null ? [false, true] : [entrada.alimentadores];
  const residuo: Escenario["residuo"][] = hayResiduo
    ? ["alumbrado", "fuerza"]
    : ["ninguno"];
  const out: Escenario[] = [];
  for (const mediaTension of tension)
    for (const r of riesgo)
      for (const alimentadores of alim)
        for (const res of residuo)
          out.push({ mediaTension, riesgo: r, alimentadores, residuo: res });
  return out;
}

const TOLERANCIA_KW = 0.05;

export function evaluarLicenciaElectrica(
  entrada: EntradaLicencia,
): EvaluacionLicenciaElectrica {
  if (!Number.isFinite(entrada.potenciaKw) || entrada.potenciaKw <= 0) {
    return {
      estado: "sin-datos",
      claseMinima: null,
      claseMaxima: null,
      tipos: [],
      incertidumbres: [],
      detalle: [],
      supuestos: [],
      mensaje: "",
      fuente: FUENTE_LICENCIA,
    };
  }

  const potencia = entrada.potenciaKw;
  const sinDesglose =
    entrada.alumbradoKw === undefined || entrada.fuerzaKw === undefined;
  const alumbrado = Math.max(0, entrada.alumbradoKw ?? 0);
  const fuerza = Math.max(0, entrada.fuerzaKw ?? 0);
  const residuo = sinDesglose
    ? potencia
    : Math.max(0, potencia - alumbrado - fuerza);
  const hayResiduo = residuo > TOLERANCIA_KW;

  const escenarios = combinaciones(entrada, hayResiduo);
  const resultados = escenarios.map((e) => {
    const tipos = tiposDeEscenario(e, potencia, alumbrado, fuerza, residuo);
    return { e, tipos, clase: claseMinimaDeTipos(tipos) };
  });
  const clases = resultados.map((r) => r.clase);
  const min = clases.reduce((a, b) => (ORDEN_CLASE[b] < ORDEN_CLASE[a] ? b : a));
  const max = clases.reduce((a, b) => (ORDEN_CLASE[b] > ORDEN_CLASE[a] ? b : a));

  const incertidumbres: IncertidumbreLicencia[] = [];
  if (entrada.mediaTension === null) incertidumbres.push("tension");
  if (entrada.riesgo === "posible") incertidumbres.push("riesgo");
  if (entrada.alimentadores === null) incertidumbres.push("alimentadores");
  if (hayResiduo) incertidumbres.push("circuitos-sin-clasificar");

  const peor = resultados.find((r) => r.clase === max) ?? resultados[0];
  const tipos = peor.tipos;

  const detalle: string[] = [];
  detalle.push(
    `Potencia instalada: ${fmt(potencia)} kW` +
      (sinDesglose
        ? "."
        : ` (alumbrado y enchufes ${fmt(alumbrado)} kW · calefacción y fuerza ${fmt(fuerza)} kW${hayResiduo ? ` · sin clasificar ${fmt(residuo)} kW` : ""}).`),
  );
  detalle.push(
    entrada.mediaTension === true
      ? "Empalme en media tensión: la parte en alta tensión es tipo A."
      : entrada.mediaTension === false
        ? "Empalme en baja tensión."
        : "Tensión del empalme sin declarar.",
  );

  const supuestos: string[] = [
    "Alumbrado y enchufes se cuentan como «alumbrado»; climatización y fuerza como «calefacción y fuerza motriz» (art. 6°). Si la SEC los clasifica distinto, verificar.",
    "Cada categoría se evalúa por separado (tipos D/F y E/G).",
  ];
  if (sinDesglose) {
    supuestos.push(
      "No hay desglose por categoría: toda la potencia puede ser alumbrado o fuerza.",
    );
  } else if (hayResiduo) {
    supuestos.push(
      "Circuitos especiales y de empalme no se clasifican como alumbrado ni fuerza: se evalúan los dos casos.",
    );
  }
  if (entrada.alimentadores !== false) {
    supuestos.push(
      "Los límites por alimentador (10 kW por fase y 100 m) no se verifican: dependen del diseño de cada tablero.",
    );
  }

  if (!entrada.clase) {
    return {
      estado: "sin-datos",
      claseMinima: min,
      claseMaxima: max,
      tipos,
      incertidumbres,
      detalle,
      supuestos,
      mensaje: "Declara la clase de licencia (A, B, C o D).",
      fuente: FUENTE_LICENCIA,
    };
  }

  let estado: EstadoLicenciaElectrica;
  let mensaje = "";

  if (ORDEN_CLASE[entrada.clase] >= ORDEN_CLASE[max]) {
    estado = "dentro";
  } else if (ORDEN_CLASE[entrada.clase] < ORDEN_CLASE[min]) {
    estado = "excede";
    mensaje = `Con ${fmt(potencia)} kW el proyecto requiere como mínimo licencia clase ${min}${max !== min ? ` (hasta ${max} según lo que falta declarar)` : ""}; la clase ${entrada.clase} solo puede proyectar ${listaTipos(PROYECTA[entrada.clase])} (DS 92 arts. 6° y 7°).`;
  } else {
    estado = "verificar";
    mensaje = `La clase ${entrada.clase} alcanza si ${condicionFavorable(entrada, incertidumbres)}; en otro caso se requiere clase ${max}. Falta declararlo.`;
  }

  return {
    estado,
    claseMinima: min,
    claseMaxima: max,
    tipos,
    incertidumbres,
    detalle,
    supuestos,
    mensaje,
    fuente: FUENTE_LICENCIA,
  };
}

function fmt(n: number): string {
  return n.toLocaleString("es-CL", { maximumFractionDigits: 1 });
}

function listaTipos(tipos: readonly TipoInstalacionSEC[]): string {
  if (tipos.length === 0) return "ninguna instalación";
  return `tipos ${tipos.join(", ")}`;
}

function condicionFavorable(
  entrada: EntradaLicencia,
  dudas: readonly IncertidumbreLicencia[],
): string {
  const partes: string[] = [];
  if (dudas.includes("alimentadores"))
    partes.push("la instalación no tiene alimentadores ni subalimentadores");
  if (dudas.includes("tension")) partes.push("el empalme es en baja tensión");
  if (dudas.includes("riesgo"))
    partes.push("el recinto no es de riesgo de explosión/incendio ni de espectáculos");
  if (dudas.includes("circuitos-sin-clasificar"))
    partes.push("la potencia sin clasificar no empuja sobre los topes de la clase");
  return partes.length > 0
    ? partes.join(" y ")
    : `lo declarado se mantiene (clase ${entrada.clase})`;
}

// ─── Matriz de alcance (4 clases: A, B, C, D) ──────────────────────────────

export interface FilaAlcance {
  clase: ClaseInstalador;
  nombre: string;
  tipos: readonly TipoInstalacionSEC[];
  alcance: string;
  requisito: string;
}

export function matrizAlcance(): FilaAlcance[] {
  const clases: ClaseInstalador[] = ["A", "B", "C", "D"];
  return clases.map((clase) => ({
    clase,
    nombre: `Clase ${clase}`,
    tipos: PROYECTA[clase],
    alcance: ALCANCE_CORTO[clase],
    requisito: REQUISITO_TITULO[clase],
  }));
}
