/**
 * MOTOR INTERPOLACIÓN LINEAL — Geotecnia / Permeabilidad de Suelos
 * Tabla de Absorción MINSAL ORD.3828 / NCh2485 (Test de Percolación)
 * Uso: Dimensionamiento de Pozos de Absorción — Instalaciones Sanitarias
 */

export interface PuntoAbsorcion {
  tiempoMin: number; // tiempo de percolación (minutos)
  absorcionLm2: number; // tasa de absorción (L/m²/día)
}

/** Tabla MINSAL ORD.3828 — Tasas de absorción según tiempo de percolación */
export const TABLA_ABSORCION: PuntoAbsorcion[] = [
  { tiempoMin: 10, absorcionLm2: 120 },
  { tiempoMin: 15, absorcionLm2: 149 },
  { tiempoMin: 20, absorcionLm2: 175 },
  { tiempoMin: 30, absorcionLm2: 220 },
  { tiempoMin: 45, absorcionLm2: 280 },
  { tiempoMin: 60, absorcionLm2: 320 },
];

export const TIEMPO_MIN = 10; // minutos — límite inferior rango válido
export const TIEMPO_MAX = 60; // minutos — límite superior rango válido

export interface ResultadoInterpolacion {
  tiempoMin: number;
  absorcionLm2: number; // L/m²/día interpolada
  metodoCalculo: "tabla_exacta" | "interpolado";
  puntoInferior: PuntoAbsorcion;
  puntoSuperior: PuntoAbsorcion;
  areaPozoM2?: number; // área pozo si se entrega caudal
}

export class MotorInterpolacionLineal {
  /**
   * Interpola la tasa de absorción para un tiempo de percolación dado.
   * @param tiempoMin Tiempo de percolación medido en terreno (minutos)
   * @param caudal_Lpd Caudal de diseño (L/día) — opcional, para calcular área pozo
   * @throws Error si tiempoMin está fuera del rango [10, 60]
   */
  static interpolar(
    tiempoMin: number,
    caudal_Lpd?: number,
  ): ResultadoInterpolacion {
    if (tiempoMin < TIEMPO_MIN || tiempoMin > TIEMPO_MAX) {
      throw new Error(
        `Tiempo de percolación ${tiempoMin} min fuera del rango válido [${TIEMPO_MIN}–${TIEMPO_MAX}] min. ` +
          "Verificar ensayo de percolación según NCh2485/MINSAL ORD.3828.",
      );
    }

    // Buscar punto exacto en tabla
    const exacto = TABLA_ABSORCION.find((p) => p.tiempoMin === tiempoMin);
    if (exacto) {
      const areaPozoM2 =
        caudal_Lpd != null ? caudal_Lpd / exacto.absorcionLm2 : undefined;
      return {
        tiempoMin,
        absorcionLm2: exacto.absorcionLm2,
        metodoCalculo: "tabla_exacta",
        puntoInferior: exacto,
        puntoSuperior: exacto,
        areaPozoM2,
      };
    }

    // Interpolación lineal entre puntos adyacentes
    let inferior = TABLA_ABSORCION[0];
    let superior = TABLA_ABSORCION[TABLA_ABSORCION.length - 1];

    for (let i = 0; i < TABLA_ABSORCION.length - 1; i++) {
      if (
        TABLA_ABSORCION[i].tiempoMin <= tiempoMin &&
        tiempoMin <= TABLA_ABSORCION[i + 1].tiempoMin
      ) {
        inferior = TABLA_ABSORCION[i];
        superior = TABLA_ABSORCION[i + 1];
        break;
      }
    }

    // y = y₀ + [(x - x₀) / (x₁ - x₀)] × (y₁ - y₀)
    const absorcionLm2 =
      inferior.absorcionLm2 +
      ((tiempoMin - inferior.tiempoMin) /
        (superior.tiempoMin - inferior.tiempoMin)) *
        (superior.absorcionLm2 - inferior.absorcionLm2);

    const areaPozoM2 =
      caudal_Lpd != null ? caudal_Lpd / absorcionLm2 : undefined;

    return {
      tiempoMin,
      absorcionLm2: Math.round(absorcionLm2 * 100) / 100,
      metodoCalculo: "interpolado",
      puntoInferior: inferior,
      puntoSuperior: superior,
      areaPozoM2,
    };
  }

  /**
   * Valida si un tiempo de percolación está en rango aceptable
   */
  static esRangoValido(tiempoMin: number): boolean {
    return tiempoMin >= TIEMPO_MIN && tiempoMin <= TIEMPO_MAX;
  }
}
