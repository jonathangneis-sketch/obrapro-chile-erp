/**
 * RIC N°05 y N°06 — puesta a tierra y protección contra contactos indirectos.
 */

/** RIC N°05, 5.8 — tensión de seguridad (CA) en volts. */
export function tensionSeguridadV(lugar: "SECO" | "HUMEDO_O_MOJADO"): number {
  return lugar === "SECO" ? 50 : 24;
}

/** RIC N°05, Tabla 5.1 — tiempo máximo de interrupción (s) en CA. */
export function tiempoMaxInterrupcionS(u0V: number): number {
  if (u0V <= 220) return 0.4;
  if (u0V <= 380) return 0.2;
  return 0.1;
}

/** RIC N°06, 7.3: R_TP ≤ V_S / I_0 (I_0: corriente de operación de la protección). */
export function resistenciaProteccionMaxOhm(vSeguridadV: number, i0A: number): number {
  return i0A > 0 ? vSeguridadV / i0A : 0;
}

/** Resistencia máxima de tierra de protección con diferencial de sensibilidad IΔn (A). */
export function resistenciaMaxConDiferencialOhm(lugar: "SECO" | "HUMEDO_O_MOJADO", sensibilidadA: number): number {
  return resistenciaProteccionMaxOhm(tensionSeguridadV(lugar), sensibilidadA);
}

export interface CondicionServicio80 {
  potenciaInstaladaKw: number;
  esquemaNeutralizacion: boolean;
  generalOmnipolar: boolean;
  diferencialAlimentadores300mA: boolean;
  diferencialCircuitos30mA: boolean;
  proteccionSobretension: boolean;
}

/**
 * RIC N°06, 6.1 y 6.2 — límite de la tierra de servicio:
 *  20 Ω en general; 80 Ω si (6.2.1) ≤ 10 kW + neutralización + general omnipolar +
 *  diferenciales de 300 mA en alimentadores y 30 mA en circuitos, o (6.2.2)
 *  neutralización + general omnipolar + protecciones de sobretensión
 *  (UNE-EN 50550 permanente y IEC 61643-11 transitoria).
 */
export function limiteTierraServicioOhm(c: CondicionServicio80): { ohm: number; referencia: string } {
  const caso1 =
    c.potenciaInstaladaKw <= 10 &&
    c.esquemaNeutralizacion &&
    c.generalOmnipolar &&
    c.diferencialAlimentadores300mA &&
    c.diferencialCircuitos30mA;
  if (caso1) return { ohm: 80, referencia: "RIC N°06 6.2.1" };
  if (c.esquemaNeutralizacion && c.generalOmnipolar && c.proteccionSobretension) {
    return { ohm: 80, referencia: "RIC N°06 6.2.2" };
  }
  return { ohm: 20, referencia: "RIC N°06 6.1" };
}

/** RIC N°06, 6.1 — límite general de la tierra de servicio (Ω). */
export const LIMITE_TIERRA_SERVICIO_OHM = 20;
/** RIC N°06, 6.2.1 y 6.2.2 — límite cuando se acredita una de las excepciones (Ω). */
export const LIMITE_TIERRA_SERVICIO_EXCEPCION_OHM = 80;
/** RIC N°06, 6.2.1 — potencia instalada máxima para la primera excepción (kW). */
export const POTENCIA_MAX_EXCEPCION_TIERRA_KW = 10;

/**
 * Condiciones declaradas para las excepciones de RIC N°06 6.2. Cada campo es
 * tri-estado: `true` declarado sí, `false` declarado no, `undefined` sin
 * declarar (→ «verificar», nunca «cumple»).
 */
export interface CondicionesTierraServicio {
  /** RIC N°05 6.4: esquema TN («neutralización»). */
  esquemaNeutralizacion?: boolean;
  /** Interruptor o disyuntor general que corta todos los activos, incluido el neutro. */
  generalCorteOmnipolar?: boolean;
  /** 6.2.1: todos los alimentadores con diferencial de 300 mA. */
  diferencialAlimentadores300mA?: boolean;
  /** 6.2.1: todos los circuitos con diferencial ≤ 30 mA. */
  diferencialCircuitos30mA?: boolean;
  /** 6.2.2: sobretensión permanente (UNE-EN 50550) y transitoria (IEC 61643-11) en todos los tableros. */
  proteccionSobretension?: boolean;
}

export interface EntradaTierraServicio {
  /** Resistencia medida o calculada (Ω); sin dato → «verificar». */
  resistenciaOhm?: number;
  potenciaInstaladaKw: number;
  condiciones: CondicionesTierraServicio;
}

export interface ResultadoTierraServicio {
  estado: "cumple" | "incumple" | "verificar";
  /** Límite que aplica al resultado (20 Ω salvo excepción acreditada). */
  limiteOhm: number;
  /** Numeral que sostiene el resultado. */
  numeral: "6.1" | "6.2.1" | "6.2.2";
  detalle: string;
  /** Condiciones de la excepción que faltan por declarar. */
  pendientes: string[];
}

type Camino = { numeral: "6.2.1" | "6.2.2"; condiciones: [string, boolean | undefined][] };

/**
 * RIC N°06, 6.1 y 6.2 — evalúa la tierra de servicio con las excepciones
 * completas. Texto del pliego, 6.2.1: P instalada ≤ 10 kW, esquema de
 * neutralización (RIC N°05 6.4), interruptor general de corte omnipolar que
 * corte todos los activos incluido el neutro, diferencial de 300 mA en todos
 * los alimentadores y diferenciales ≤ 30 mA en todos los circuitos; entonces el
 * límite sube a 80 Ω. 6.2.2: neutralización, disyuntor general omnipolar y
 * protecciones de sobretensión en todos los tableros; límite 80 Ω.
 *
 * Una excepción solo se acepta con TODAS sus condiciones declaradas «sí».
 */
export function evaluarTierraServicio(e: EntradaTierraServicio): ResultadoTierraServicio {
  const r = e.resistenciaOhm;
  if (r === undefined || !Number.isFinite(r) || r < 0) {
    return {
      estado: "verificar",
      limiteOhm: LIMITE_TIERRA_SERVICIO_OHM,
      numeral: "6.1",
      detalle: "Falta la resistencia medida o calculada de la tierra de servicio.",
      pendientes: [],
    };
  }
  if (r <= LIMITE_TIERRA_SERVICIO_OHM) {
    return {
      estado: "cumple",
      limiteOhm: LIMITE_TIERRA_SERVICIO_OHM,
      numeral: "6.1",
      detalle: `${r} Ω ≤ ${LIMITE_TIERRA_SERVICIO_OHM} Ω.`,
      pendientes: [],
    };
  }
  if (r > LIMITE_TIERRA_SERVICIO_EXCEPCION_OHM) {
    return {
      estado: "incumple",
      limiteOhm: LIMITE_TIERRA_SERVICIO_OHM,
      numeral: "6.1",
      detalle: `${r} Ω supera ${LIMITE_TIERRA_SERVICIO_OHM} Ω y también el máximo de ${LIMITE_TIERRA_SERVICIO_EXCEPCION_OHM} Ω de las excepciones de 6.2.`,
      pendientes: [],
    };
  }

  const c = e.condiciones;
  const caminos: Camino[] = [];
  if (e.potenciaInstaladaKw <= POTENCIA_MAX_EXCEPCION_TIERRA_KW) {
    caminos.push({
      numeral: "6.2.1",
      condiciones: [
        ["esquema de neutralización (TN)", c.esquemaNeutralizacion],
        ["general de corte omnipolar con neutro", c.generalCorteOmnipolar],
        ["diferencial 300 mA en alimentadores", c.diferencialAlimentadores300mA],
        ["diferencial ≤ 30 mA en todos los circuitos", c.diferencialCircuitos30mA],
      ],
    });
  }
  caminos.push({
    numeral: "6.2.2",
    condiciones: [
      ["esquema de neutralización (TN)", c.esquemaNeutralizacion],
      ["general de corte omnipolar con neutro", c.generalCorteOmnipolar],
      ["protecciones de sobretensión (UNE-EN 50550 e IEC 61643-11)", c.proteccionSobretension],
    ],
  });

  const acreditado = caminos.find((k) => k.condiciones.every(([, v]) => v === true));
  if (acreditado) {
    return {
      estado: "cumple",
      limiteOhm: LIMITE_TIERRA_SERVICIO_EXCEPCION_OHM,
      numeral: acreditado.numeral,
      detalle: `${r} Ω ≤ ${LIMITE_TIERRA_SERVICIO_EXCEPCION_OHM} Ω con la excepción de ${acreditado.numeral} acreditada.`,
      pendientes: [],
    };
  }
  const abiertos = caminos.filter((k) => k.condiciones.every(([, v]) => v !== false));
  if (abiertos.length > 0) {
    const pendientes = Array.from(
      new Set(
        abiertos.flatMap((k) => k.condiciones.filter(([, v]) => v === undefined).map(([t]) => t)),
      ),
    );
    return {
      estado: "verificar",
      limiteOhm: LIMITE_TIERRA_SERVICIO_OHM,
      numeral: abiertos[0].numeral,
      detalle: `${r} Ω supera ${LIMITE_TIERRA_SERVICIO_OHM} Ω: la excepción (${abiertos.map((k) => k.numeral).join(" o ")}) solo se acepta declarando ${pendientes.join(", ")}.`,
      pendientes,
    };
  }
  const motivos = caminos.map(
    (k) =>
      `${k.numeral}: no ${k.condiciones.filter(([, v]) => v === false).map(([t]) => t).join(", ")}`,
  );
  const sinPrimera = e.potenciaInstaladaKw > POTENCIA_MAX_EXCEPCION_TIERRA_KW
    ? ` 6.2.1 no aplica (P ${e.potenciaInstaladaKw} kW > ${POTENCIA_MAX_EXCEPCION_TIERRA_KW} kW).`
    : "";
  return {
    estado: "incumple",
    limiteOhm: LIMITE_TIERRA_SERVICIO_OHM,
    numeral: "6.1",
    detalle: `${r} Ω supera ${LIMITE_TIERRA_SERVICIO_OHM} Ω y no se acredita excepción (${motivos.join("; ")}).${sinPrimera}`,
    pendientes: [],
  };
}

/** Tabla 6.3 — resistividad media aproximada (Ω·m). */
export const RESISTIVIDAD_MEDIA_OHM_M = {
  TERRENO_FERTIL_HUMEDO: 50,
  TERRAPLEN_POCO_FERTIL: 500,
  PEDREGOSO_DESNUDO_ARENA_SECA: 3000,
} as const;

/** Tabla 6.4 — resistencia de tierra de electrodos simples (Ω). */
export const electrodo = {
  /** Pica vertical de longitud L (m): R = ρ / L. */
  pica: (rhoOhmM: number, largoM: number) => (largoM > 0 ? rhoOhmM / largoM : Infinity),
  /** Placa enterrada de perímetro P (m): R = 0,8 ρ / P. */
  placa: (rhoOhmM: number, perimetroM: number) => (perimetroM > 0 ? (0.8 * rhoOhmM) / perimetroM : Infinity),
  /** Conductor enterrado horizontal de largo L (m): R = 2 ρ / L. */
  conductorHorizontal: (rhoOhmM: number, largoM: number) => (largoM > 0 ? (2 * rhoOhmM) / largoM : Infinity),
};

/**
 * Cantidad de picas iguales en paralelo para alcanzar R objetivo, con un
 * factor de utilización η (≈0,75–0,9 según separación ≥ 2 × largo). n = ⌈R1 / (η·Robj)⌉.
 */
export function picasNecesarias(rhoOhmM: number, largoPicaM: number, rObjetivoOhm: number, utilizacion = 0.8): number {
  const r1 = electrodo.pica(rhoOhmM, largoPicaM);
  if (!Number.isFinite(r1) || rObjetivoOhm <= 0) return 0;
  return Math.max(1, Math.ceil(r1 / (utilizacion * rObjetivoOhm)));
}

/**
 * RIC N°05, 8.7.6.2 (TN): Z_s · I_a ≤ U_L y 8.7.7.3 (TT): R_A · I_a ≤ U_L, con
 * U_L la tensión de contacto límite (50 V seco / 24 V húmedo, 5.8) e I_a la
 * corriente que hace actuar la protección dentro del tiempo de la Tabla 5.1
 * (con diferencial, su sensibilidad asignada).
 *
 * Ojo: el pliego fija el límite en U_L y no en U_0 como la IEC 60364; se
 * implementa el texto del pliego. Con diferencial de 30 mA es holgado.
 */
export function verificaCorteAutomatico(
  impedanciaBucleOResistenciaOhm: number,
  iaA: number,
  ulV: number,
): { cumple: boolean; maxOhm: number } {
  const maxOhm = iaA > 0 ? ulV / iaA : 0;
  return { cumple: impedanciaBucleOResistenciaOhm <= maxOhm, maxOhm };
}
