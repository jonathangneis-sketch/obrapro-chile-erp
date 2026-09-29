/**
 * Motor de Cálculo para Puesta a Tierra (RIC N°06 SEC)
 * 
 * Implementa las metodologías aceptadas por la SEC para el diseño y validación
 * de mallas de tierra en BT, utilizando la fórmula clásica de Laurent.
 */

export interface GroundingInput {
  /** Resistividad del terreno equivalente (Ω-m) medida por método Schlumberger o Wenner */
  resistividadOhmM: number;
  /** Largo de la malla (m) */
  largoMallaM: number;
  /** Ancho de la malla (m) */
  anchoMallaM: number;
  /** Reticulado: tamaño de la retícula o cuadrícula (m). Típicamente 1, 2, 3, etc. */
  reticuladoM: number;
  /** Tipo de sistema a proteger (afecta al límite normativo exigido) */
  tipoPuestaTierra: "Servicio_BT" | "Proteccion_BT" | "Subestacion_MT";
}

export interface GroundingResult {
  /** Área total de la malla (m²) */
  areaM2: number;
  /** Longitud total de conductor enterrado (m) */
  longitudTotalConductorM: number;
  /** Resistencia calculada de la malla (Ω) usando fórmula de Laurent */
  resistenciaOhm: number;
  /** Resistencia máxima permitida según la normativa vigente (Ω) */
  limiteNormativoOhm: number;
  /** Indica si la malla cumple con la norma (resistencia <= límite) */
  cumpleNorma: boolean;
  /** Recomendaciones o justificaciones si no cumple */
  recomendaciones: string[];
}

export class GroundingEngine {
  /**
   * Calcula la resistencia de una malla de tierra utilizando la fórmula de Laurent.
   * R = (ρ / (4 * r)) + (ρ / L)
   * donde:
   * ρ = resistividad (Ω-m)
   * r = radio del círculo equivalente al área de la malla = sqrt(A / π)
   * L = longitud total del conductor (m)
   */
  public static calcularMallaLaurent(input: GroundingInput): GroundingResult {
    const areaM2 = input.largoMallaM * input.anchoMallaM;
    
    // Calcular longitud total aproximada de conductor
    // Se suman las líneas paralelas al ancho y al largo
    const numLineasLargo = Math.floor(input.anchoMallaM / input.reticuladoM) + 1;
    const numLineasAncho = Math.floor(input.largoMallaM / input.reticuladoM) + 1;
    const longitudTotalConductorM = (numLineasLargo * input.largoMallaM) + (numLineasAncho * input.anchoMallaM);

    // Calcular radio equivalente
    const r = Math.sqrt(areaM2 / Math.PI);

    // Fórmula de Laurent
    let resistenciaOhm = 0;
    if (r > 0 && longitudTotalConductorM > 0) {
      resistenciaOhm = (input.resistividadOhmM / (4 * r)) + (input.resistividadOhmM / longitudTotalConductorM);
    }

    // Determinar límite normativo (RIC N°06)
    // Para Baja Tensión, la resistencia de la PtS y PtP generalmente debe ser <= 20 ohms.
    // Para recintos específicos o subestaciones puede ser <= 5 ohms.
    let limiteNormativoOhm = 20;
    if (input.tipoPuestaTierra === "Subestacion_MT") {
      limiteNormativoOhm = 5;
    }

    const cumpleNorma = resistenciaOhm > 0 && resistenciaOhm <= limiteNormativoOhm;
    const recomendaciones: string[] = [];

    if (!cumpleNorma) {
      if (resistenciaOhm > limiteNormativoOhm) {
        recomendaciones.push("La resistencia excede el límite normativo. Considere aumentar el área de la malla o agregar barras (jabalinas) Cooperweld perimetrales.");
        recomendaciones.push("Si no es posible ampliar la malla, evalúe el uso de aditivos químicos (GEM, Ergel, etc.) para reducir la resistividad local.");
      }
    }

    return {
      areaM2,
      longitudTotalConductorM,
      resistenciaOhm,
      limiteNormativoOhm,
      cumpleNorma,
      recomendaciones,
    };
  }
}
