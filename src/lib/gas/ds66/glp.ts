/**
 * DS 66 Arts. 62-66 — equipos de cilindros portátiles de GLP.
 * La razón de vaporización (Tabla XVIII, kW/h por cilindro) y el consumo diario
 * (Tabla XVII) vienen como imagen del Diario Oficial: se reciben como dato.
 */

export const CILINDROS_MIN_EQUIPO = 2;
export const CILINDROS_MAX_EQUIPO = 12;
export const CILINDROS_TIPO15_MAX_SIMULTANEOS = 2;

export interface EquipoGLP {
  /** cilindros necesarios en servicio (sin reposición) */
  cilindrosEnServicio: number;
  porVaporizacion: number;
  porConsumo: number | null;
  /** 63.3.5: se duplica para tener igual cantidad de reposición */
  cilindrosTotales: number;
  errores: string[];
  avisos: string[];
}

/**
 * 63.3 — cantidad de cilindros:
 *  1) por razón de vaporización: potencia total ÷ razón de vaporización (kW/h)
 *     del cilindro a la temperatura de cálculo (f.6);
 *  2) por consumo diario (Tabla XVII, f.7), si se conoce;
 *  3) se adopta el mayor (63.3.4) y se duplica por la reposición (63.3.5).
 * 62.2 — el equipo tiene entre 2 y 12 cilindros tipo 33/45 incluida la reposición.
 */
export function cantidadCilindrosGLP(p: {
  potenciaTotalKw: number;
  razonVaporizacionKwH: number;
  cilindrosPorConsumo?: number;
  tipo?: "33_45" | "15";
}): EquipoGLP {
  const errores: string[] = [];
  const avisos: string[] = [];
  const porVap = p.razonVaporizacionKwH > 0 ? Math.ceil(p.potenciaTotalKw / p.razonVaporizacionKwH - 1e-9) : Infinity;
  const porCons = p.cilindrosPorConsumo ?? null;
  const base = Math.max(1, porVap, porCons ?? 0);
  const tipo = p.tipo ?? "33_45";
  let total = base * 2;
  if (tipo === "15") {
    if (base > CILINDROS_TIPO15_MAX_SIMULTANEOS) {
      errores.push(`62.5: cilindros tipo 15 admiten como máximo ${CILINDROS_TIPO15_MAX_SIMULTANEOS} en descarga simultánea (se requieren ${base}).`);
    }
  } else {
    if (total < CILINDROS_MIN_EQUIPO) total = CILINDROS_MIN_EQUIPO;
    if (total > CILINDROS_MAX_EQUIPO) {
      errores.push(`62.2: ${total} cilindros (con reposición) exceden el máximo de ${CILINDROS_MAX_EQUIPO} por equipo: usar tanque de GLP o dividir el equipo.`);
    }
  }
  if (porCons === null) avisos.push("Consumo diario (Tabla XVII) no informado: sólo se verificó la razón de vaporización.");
  return { cilindrosEnServicio: base, porVaporizacion: porVap, porConsumo: porCons, cilindrosTotales: total, errores, avisos };
}

/** 64.1.1 — patio de cielo abierto: 6 m² para dos cilindros + 4 m² por cada par adicional. */
export function superficiePatioGLPMinM2(cilindrosTotales: number): number {
  const pares = Math.max(1, Math.ceil(cilindrosTotales / 2));
  return 6 + 4 * (pares - 1);
}

/**
 * 64.2 — recinto interior: sólo un equipo de hasta dos cilindros; volumen > 1.000 m³,
 * superficie ≥ 150 m², ventilación permanente a ras de suelo ≥ 1/15 de la superficie.
 */
export function verificarRecintoInteriorGLP(p: { cilindros: number; volumenM3: number; superficieM2: number; areaVentilacionM2: number }): { ok: boolean; errores: string[] } {
  const e: string[] = [];
  if (p.cilindros > 2) e.push("64.2: en el interior de una construcción sólo un equipo de hasta 2 cilindros.");
  if (p.volumenM3 <= 1000) e.push("64.2.1: volumen del recinto debe superar 1.000 m³.");
  if (p.superficieM2 < 150) e.push("64.2.2: superficie mínima 150 m².");
  if (p.areaVentilacionM2 < p.superficieM2 / 15) e.push(`64.2.3: ventilación libre ≥ 1/15 de la superficie (${(p.superficieM2 / 15).toFixed(1)} m²).`);
  return { ok: e.length === 0, errores: e };
}
