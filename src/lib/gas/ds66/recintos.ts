/**
 * DS 66 Art. 70 — recintos con artefactos a gas (partes cuantificables del texto).
 * Tablas XX (volumen por potencia) y XXI (ventilación por potencia) son imagen
 * del Diario Oficial y no se incluyen aquí.
 */

/** 70.2.1 — volumen de un recinto: cielorraso mayor a 2,4 m se calcula con 2,4 m. */
export function volumenBrutoRecintoM3(largoM: number, anchoM: number, alturaM: number): number {
  return largoM * anchoM * Math.min(alturaM, 2.4);
}

/** 70.2.1 a — estufas tipo A: volumen mínimo de la fórmula (f.8) con piso de 15 m³. */
export const VOLUMEN_MIN_ESTUFA_TIPO_A_M3 = 15;

/** 70.1.6 — dos recintos cuentan como uno si comunican con aberturas permanentes de ≥ 1,5 m². */
export const COMUNICACION_RECINTOS_MIN_M2 = 1.5;

export interface PatioVentilacion {
  superficieM2: number;
  ladoMinimoM: number;
  /** superficie libre de comunicación con el exterior si tiene techo, m² */
  libreSiTechadoM2?: number;
  techado?: boolean;
  /** abertura de ventilación directa (cm²) si la superficie < 3 m² */
  aberturaCm2?: number;
}

/** 70.1.7 — patio de ventilación: ≥ 3 m² con un lado ≥ 1 m (techado: ≥ 2 m² libres) o, si < 3 m², abertura ≥ 300 cm². */
export function verificarPatioVentilacion(p: PatioVentilacion): { ok: boolean; errores: string[] } {
  const e: string[] = [];
  if (p.superficieM2 >= 3) {
    if (p.ladoMinimoM < 1) e.push("70.1.7 a: uno de los lados del patio debe medir al menos 1 m.");
    if (p.techado && (p.libreSiTechadoM2 ?? 0) < 2) e.push("70.1.7 a: con techo debe quedar libre al menos 2 m² de comunicación directa con el exterior.");
  } else if ((p.aberturaCm2 ?? 0) < 300) {
    e.push("70.1.7 b: patio < 3 m² requiere abertura de al menos 300 cm² al exterior.");
  }
  return { ok: e.length === 0, errores: e };
}

/** 70.1.3 — dormitorio, baño, ducha, aseo o bodega de solventes: sin artefactos tipo A ni B. */
export function recintoAdmiteArtefacto(recinto: "DORMITORIO" | "BANO" | "DUCHA" | "ASEO" | "SOLVENTES" | "COCINA" | "OTRO", tipo: "A" | "B" | "C"): boolean {
  if (tipo === "C") return true;
  return !["DORMITORIO", "BANO", "DUCHA", "ASEO", "SOLVENTES"].includes(recinto);
}

/** 70.1.1 / 70.1.2 — nivel mínimo según densidad: GN desde 1er subterráneo; GLP nunca bajo el nivel de terreno. */
export function nivelMinimoPermitido(gas: "GN" | "GLP" | "GC"): "PRIMER_SUBTERRANEO_O_ZOCALO" | "SOBRE_NIVEL_DE_TERRENO" {
  return gas === "GLP" ? "SOBRE_NIVEL_DE_TERRENO" : "PRIMER_SUBTERRANEO_O_ZOCALO";
}
