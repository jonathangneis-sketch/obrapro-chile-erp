/**
 * Licencia del instalador eléctrico: qué clase puede proyectar, ejecutar o
 * dirigir cada tipo de instalación (DS 92/1983, Reglamento de Instaladores
 * Eléctricos y de Electricistas de Recintos de Espectáculos Públicos).
 *
 * Lógica pura y única fuente para la pantalla, los avisos de las memorias y los
 * pendientes del flujo.
 *
 * FUENTE (arts. 6° y 7°): texto del decreto publicado por la SEC
 * (sec.cl, transparencia activa). Está transcrito aquí tal cual lo entrega esa
 * publicación; falta cotejarlo con el texto consolidado vigente (BCN / Diario
 * Oficial). Por eso toda salida lleva `FUENTE_LICENCIA` y, cuando algo depende
 * de un dato que la app no tiene, el resultado es «verificar», nunca «dentro».
 *
 * Clasificación del art. 6° (instalaciones):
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
 * Art. 7° (quién puede proyectar, ejecutar o dirigir):
 *   clase A → todos; B → B, C2, D, E, F, G; C → D, E, F, G; D → F, G;
 *   clase E → solo ejecutar F y G (no proyecta ni dirige).
 */

export type ClaseInstalador = "A" | "B" | "C" | "D" | "E";
export type TipoInstalacionSEC = "A" | "B" | "C1" | "C2" | "D" | "E" | "F" | "G";
export type RolInstalador = "proyectar" | "ejecutar" | "dirigir";

/** Mayor a menor alcance; la E queda al final: solo ejecuta F y G. */
export const CLASES_INSTALADOR: readonly ClaseInstalador[] = [
  "E",
  "D",
  "C",
  "B",
  "A",
];

export const FUENTE_LICENCIA =
  "DS 92/1983, arts. 6° y 7° (texto publicado por la SEC; cotejar con la versión consolidada vigente)";

export interface DefinicionTipoInstalacion {
  id: TipoInstalacionSEC;
  /** Nombre corto para tablas. */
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
  E: [],
};

/** La clase E solo ejecuta; el resto ejecuta lo mismo que proyecta. */
const EJECUTA: Record<ClaseInstalador, readonly TipoInstalacionSEC[]> = {
  ...PROYECTA,
  E: ["F", "G"],
};

export function tiposPermitidos(
  clase: ClaseInstalador,
  rol: RolInstalador,
): readonly TipoInstalacionSEC[] {
  return rol === "ejecutar" ? EJECUTA[clase] : PROYECTA[clase];
}

export function puedeActuar(
  clase: ClaseInstalador,
  tipo: TipoInstalacionSEC,
  rol: RolInstalador,
): boolean {
  return tiposPermitidos(clase, rol).includes(tipo);
}

/** Lee una clase guardada; cualquier otro valor cae en la más restrictiva que firma proyectos (D). */
export function normalizarClaseInstalador(valor: unknown): ClaseInstalador {
  return valor === "A" ||
    valor === "B" ||
    valor === "C" ||
    valor === "D" ||
    valor === "E"
    ? valor
    : "D";
}

const ALCANCE_CORTO: Record<ClaseInstalador, string> = {
  A: "todas las instalaciones, alta y baja tensión, sin límite de potencia",
  B: "baja tensión hasta 500 kW (incluye riesgo de explosión o incendio y espectáculos en baja tensión)",
  C: "alumbrado hasta 100 kW y calefacción y fuerza motriz hasta 50 kW, en baja tensión",
  D: "alumbrado hasta 10 kW y calefacción y fuerza motriz hasta 5 kW, en baja tensión, sin alimentadores",
  E: "solo ejecutar alumbrado hasta 10 kW y calefacción y fuerza hasta 5 kW, sin alimentadores; no proyecta ni dirige",
};

export function alcanceClase(clase: ClaseInstalador): string {
  return ALCANCE_CORTO[clase];
}

export function etiquetaClaseInstalador(clase: ClaseInstalador): string {
  return `Clase ${clase} · ${ALCANCE_CORTO[clase]}`;
}

// ─── Evaluación del proyecto ─────────────────────────────────────────────────

/** ¿Hay riesgo de explosión o incendio / espectáculos públicos (tipo C)? */
export type RiesgoDS92 = "si" | "posible" | "no";

export interface EntradaLicencia {
  clase: ClaseInstalador;
  /** Potencia instalada total (kW). */
  potenciaKw: number;
  /** Alumbrado y enchufes (kW); `undefined` = sin desglose. */
  alumbradoKw?: number;
  /** Calefacción y fuerza motriz (kW); `undefined` = sin desglose. */
  fuerzaKw?: number;
  /** Empalme en media tensión; `null` = sin declarar. */
  mediaTension: boolean | null;
  /** Desde el tipo de proyecto. */
  riesgo: RiesgoDS92;
  /** ¿La instalación tiene alimentadores o subalimentadores? `null` = sin declarar. */
  alimentadores: boolean | null;
  /** Por defecto, el proyecto lo firma quien proyecta o dirige. */
  rol?: RolInstalador;
}

export type EstadoLicenciaElectrica =
  "dentro" | "excede" | "verificar" | "sin-datos";

export type IncertidumbreLicencia =
  "tension" | "alimentadores" | "riesgo" | "circuitos-sin-clasificar";

export interface EvaluacionLicenciaElectrica {
  estado: EstadoLicenciaElectrica;
  /** Clase mínima que firma el proyecto en el mejor de los casos posibles (null sin datos). */
  claseMinima: ClaseInstalador | null;
  /** Clase mínima si los datos por confirmar resultan en contra (igual a `claseMinima` si no hay dudas). */
  claseMaxima: ClaseInstalador | null;
  /** Tipos de instalación (art. 6°) que resultan con lo declarado. */
  tipos: TipoInstalacionSEC[];
  incertidumbres: IncertidumbreLicencia[];
  /** Hechos de la evaluación, uno por línea, para mostrar el razonamiento. */
  detalle: string[];
  /** Supuestos que la app hizo porque el dato no existe. */
  supuestos: string[];
  /** Texto corto para junto al resultado; vacío si no hay nada que avisar. */
  mensaje: string;
  fuente: string;
}

/** Clase mínima (entre A–D) que proyecta un tipo. */
const CLASE_MINIMA_DE_TIPO: Record<TipoInstalacionSEC, "A" | "B" | "C" | "D"> =
  {
    A: "A",
    C1: "A",
    B: "B",
    C2: "B",
    D: "C",
    E: "C",
    F: "D",
    G: "D",
  };

const ORDEN_CLASE: Record<"A" | "B" | "C" | "D", number> = {
  D: 0,
  C: 1,
  B: 2,
  A: 3,
};

function claseMinimaDeTipos(
  tipos: readonly TipoInstalacionSEC[],
): "A" | "B" | "C" | "D" {
  return tipos.reduce<"A" | "B" | "C" | "D">((acc, t) => {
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
  /** Dónde se cuenta la potencia sin clasificar (`ninguno` = no hay). */
  residuo: "alumbrado" | "fuerza" | "ninguno";
}

/** Tipos de instalación que resultan en un escenario concreto (sin dudas). */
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
    // Pasa de los topes de D o E: es una instalación de baja tensión tipo B.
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
  // La potencia sin clasificar siempre pertenece a alguna de las dos categorías.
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

/**
 * Evalúa si la clase elegida puede proyectar (o ejecutar) el proyecto.
 *
 * Calcula todos los casos compatibles con lo declarado y toma el mínimo y el
 * máximo de clase exigida: si la clase elegida cubre el peor caso es «dentro»;
 * si no cubre ni el mejor, «excede»; en medio, «verificar». Nunca da «dentro»
 * apoyándose en un supuesto.
 */
export function evaluarLicenciaElectrica(
  entrada: EntradaLicencia,
): EvaluacionLicenciaElectrica {
  const rol = entrada.rol ?? "proyectar";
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

  // Tipos "representativos": los del caso más exigente (el que fija `max`).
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

  let estado: EstadoLicenciaElectrica;
  let mensaje = "";
  const claseOrden = (c: ClaseInstalador): number =>
    c === "E" ? -1 : ORDEN_CLASE[c];

  if (entrada.clase === "E" && rol !== "ejecutar") {
    estado = "excede";
    mensaje = `La clase E solo puede ejecutar instalaciones tipo F y G; no puede proyectarlas ni dirigirlas (DS 92 art. 7°). Este proyecto requiere como mínimo clase ${min}${max !== min ? ` y hasta clase ${max}` : ""}.`;
  } else if (rol === "ejecutar" && entrada.clase === "E") {
    // La E ejecuta F y G: vale si todos los casos posibles son F/G.
    const todosFG = resultados.every((r) => r.tipos.every((t) => t === "F" || t === "G"));
    const algunoFG = resultados.some((r) => r.tipos.every((t) => t === "F" || t === "G"));
    estado = todosFG ? "dentro" : algunoFG ? "verificar" : "excede";
    if (estado === "excede") {
      mensaje = `La clase E solo ejecuta tipos F y G; este proyecto requiere clase ${min} o superior.`;
    }
  } else if (claseOrden(entrada.clase) >= ORDEN_CLASE[max]) {
    estado = "dentro";
  } else if (claseOrden(entrada.clase) < ORDEN_CLASE[min]) {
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

// ─── Matriz de alcance, para mostrar el cuadro completo ──────────────────────

export interface FilaAlcance {
  tipo: DefinicionTipoInstalacion;
  proyecta: Record<ClaseInstalador, boolean>;
  ejecuta: Record<ClaseInstalador, boolean>;
}

export function matrizAlcance(): FilaAlcance[] {
  return TIPOS_INSTALACION.map((tipo) => ({
    tipo,
    proyecta: Object.fromEntries(
      CLASES_INSTALADOR.map((c) => [c, PROYECTA[c].includes(tipo.id)]),
    ) as Record<ClaseInstalador, boolean>,
    ejecuta: Object.fromEntries(
      CLASES_INSTALADOR.map((c) => [c, EJECUTA[c].includes(tipo.id)]),
    ) as Record<ClaseInstalador, boolean>,
  }));
}
