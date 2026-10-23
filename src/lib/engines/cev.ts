import type { ZonaClimatica } from "@/lib/engines/thermal";

export type TipologiaVivienda =
  "casa_1piso" | "casa_2piso" | "dpto_bajo" | "dpto_medio" | "dpto_alto";

export type OrientacionPrincipal =
  "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW";

export interface ElementoCEV {
  tipo: "muro" | "techo" | "pisoVentilado" | "ventana" | "puertaOpaca";
  area: number;
  U: number;
  descripcion?: string;
}

export interface InputCEV {
  zona: ZonaClimatica;
  tipologia: TipologiaVivienda;
  superficieUtil: number;
  elementos: ElementoCEV[];
  orientacionPrincipal?: OrientacionPrincipal;
  /** ACH de referencia del modelo simplificado; no es un dato certificado. */
  achInfiltracion?: number;
}

export interface ResultadoEstimacionCalefaccion {
  alcance: "estimacion_referencia_no_CEV";
  zona: ZonaClimatica;
  tipologia: TipologiaVivienda;
  superficieUtilM2: number;
  demandaCalefaccionKWhM2: number;
  coeficientePerdidasWK: number;
  coeficientePerdidasPorM2WK: number;
  detalle: {
    tipo: string;
    areaM2: number;
    U_Wm2K: number;
    perdidaWK: number;
    porcentaje: number;
  }[];
  observaciones: string[];
}

/**
 * Parámetros climáticos de referencia para el modelo preliminar por grados-día.
 * No se han cotejado contra los archivos climáticos del Manual CEV vigente; no
 * deben usarse para asignar letras, ICE ni declarar cumplimiento.
 */
export const GRADOS_DIA_18: Record<ZonaClimatica, number> = {
  A: 22,
  B: 620,
  C: 1100,
  D: 1500,
  E: 2200,
  F: 2900,
  G: 3500,
  H: 4100,
  I: 3800,
};

/** Factores de forma supuestos para comparar escenarios, sin carácter CEV. */
const FACTOR_TIPOLOGIA: Record<TipologiaVivienda, number> = {
  casa_1piso: 1.3,
  casa_2piso: 1.15,
  dpto_bajo: 1.05,
  dpto_medio: 0.9,
  dpto_alto: 1.0,
};

/** Factores solares orientativos del modelo; no sustituyen el método CEV. */
const FACTOR_ORIENTACION: Record<OrientacionPrincipal, number> = {
  N: 0.88,
  NE: 0.92,
  E: 0.97,
  SE: 1.02,
  S: 1.1,
  SW: 1.06,
  W: 1.0,
  NW: 0.94,
};

/**
 * Estimación de demanda anual de calefacción por grados-día y pérdidas UA.
 * No implementa el Manual de Calificación Energética de Viviendas del MINVU:
 * no entrega etiqueta CEV, ICE ni verificación OGUC.
 */
export function calcularEstimacionCalefaccion(
  input: InputCEV,
): ResultadoEstimacionCalefaccion {
  const {
    zona,
    tipologia,
    superficieUtil,
    elementos,
    orientacionPrincipal = "N",
    achInfiltracion = 1.0,
  } = input;

  const observaciones = [
    "ESTIMACIÓN DE REFERENCIA: este modelo simplificado por grados-día no es una calificación CEV, no entrega letra ni ICE y no acredita cumplimiento de la OGUC.",
    "Los grados-día, factores de tipología/orientación y el ACH predeterminado requieren validación con los datos y el método del Manual CEV vigente del MINVU.",
  ];

  if (!Number.isFinite(superficieUtil) || superficieUtil <= 0) {
    observaciones.push("La superficie útil debe ser mayor a 0 m².");
  }
  if (elementos.length === 0) {
    observaciones.push(
      "Ingrese elementos constructivos para estimar las pérdidas de la envolvente.",
    );
  }
  if (!Number.isFinite(achInfiltracion) || achInfiltracion < 0) {
    observaciones.push(
      "ACH inválido: para el cálculo se usa 0 renovaciones por hora.",
    );
  }

  const ach =
    Number.isFinite(achInfiltracion) && achInfiltracion >= 0
      ? achInfiltracion
      : 0;
  const areaUtil = Math.max(
    Number.isFinite(superficieUtil) ? superficieUtil : 0,
    1,
  );
  const detalleBase = elementos.map((el) => ({
    tipo: el.tipo,
    areaM2: Math.max(0, Number.isFinite(el.area) ? el.area : 0),
    U_Wm2K: Math.max(0, Number.isFinite(el.U) ? el.U : 0),
    descripcion: el.descripcion,
  }));
  const detalleConPerdidas = detalleBase.map((el) => ({
    ...el,
    perdidaWK: el.U_Wm2K * el.areaM2,
  }));
  const sumaUAWK = detalleConPerdidas.reduce((s, d) => s + d.perdidaWK, 0);
  const volumenEstimadoM3 = areaUtil * 2.4;
  const perdidaInfiltracionWK = (0.34 * volumenEstimadoM3 * ach) / 3.6;
  const coeficientePerdidasWK = sumaUAWK + perdidaInfiltracionWK;
  const demandaBase =
    (coeficientePerdidasWK * GRADOS_DIA_18[zona] * 24) / (1000 * areaUtil);
  const demanda =
    demandaBase *
    FACTOR_TIPOLOGIA[tipologia] *
    FACTOR_ORIENTACION[orientacionPrincipal];
  const detalle = detalleConPerdidas.map((el) => ({
    tipo: el.tipo,
    areaM2: el.areaM2,
    U_Wm2K: el.U_Wm2K,
    perdidaWK: el.perdidaWK,
    porcentaje:
      coeficientePerdidasWK > 0
        ? (el.perdidaWK / coeficientePerdidasWK) * 100
        : 0,
  }));

  return {
    alcance: "estimacion_referencia_no_CEV",
    zona,
    tipologia,
    superficieUtilM2: Number.isFinite(superficieUtil) ? superficieUtil : 0,
    demandaCalefaccionKWhM2: Math.round(demanda * 10) / 10,
    coeficientePerdidasWK,
    coeficientePerdidasPorM2WK:
      superficieUtil > 0 ? coeficientePerdidasWK / superficieUtil : 0,
    detalle,
    observaciones,
  };
}

/** @deprecated Use `calcularEstimacionCalefaccion`; this is not a CEV rating. */
export const calcularCEV = calcularEstimacionCalefaccion;

/** Description of the selected typology for user-facing summaries. */
export function labelTipologia(t: TipologiaVivienda): string {
  const MAP: Record<TipologiaVivienda, string> = {
    casa_1piso: "Casa 1 piso",
    casa_2piso: "Casa 2 pisos",
    dpto_bajo: "Depto. piso bajo",
    dpto_medio: "Depto. piso medio",
    dpto_alto: "Depto. último piso",
  };
  return MAP[t];
}

export const CIUDADES_POR_ZONA: Record<ZonaClimatica, string> = {
  A: "Arica / Iquique",
  B: "Antofagasta / Copiapó",
  C: "La Serena / Ovalle",
  D: "Santiago / Rancagua",
  E: "Curicó / Talca",
  F: "Concepción / Los Ángeles",
  G: "Temuco / Valdivia",
  H: "Osorno / Puerto Montt",
  I: "Coyhaique / Punta Arenas",
};
