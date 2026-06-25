/**
 * MOTOR DE CONDENSACIÓN INTERSTICIAL — NCh 1973 / NCh 853:2021
 * Método de Glaser simplificado con Fórmula de Magnus
 * Referencia: NCh 1973:2014, Art. 4.1.10 OGUC, Res. Exenta MINVU N°1636
 */

export interface MaterialLayerC {
  id: string;
  nombre: string;
  espesorM: number;
  lambda: number;        // W/(m·K) — conductividad térmica
  mu: number;            // Resistencia a la difusión de vapor (adimensional)
  // mu típicos: hormigón=80, ladrillo=10, EPS=60, lana vidrio=1, yeso=8, madera=50
}

export interface CondensationResult {
  layerResults: LayerCondResult[];
  hasCondensationRisk: boolean;
  requiresVaporBarrier: boolean;
  criticalLayerName: string | null;
  uValue: number;        // W/(m²K)
  rtTotal: number;       // m²K/W
  warnings: string[];
  /** Datos para gráfico de curvas Pv_sat vs Pv_real por capa */
  chartData: ChartPoint[];
  /** Temperatura interior usada en el cálculo */
  tInterior: number;
  /** Temperatura exterior usada en el cálculo */
  tExterior: number;
}

export interface LayerCondResult {
  layerName: string;
  tempC: number;         // Temperatura en la interfaz (°C)
  pvSat: number;         // Presión de saturación (Pa) — Magnus
  pvActual: number;      // Presión de vapor real (Pa)
  hasCondensation: boolean;
  sdThickness: number;   // Espesor de aire equivalente Sd = mu * e (m)
  /** Posición normalizada 0→1 (para gráfico de curvas Pv_sat vs Pv_real) */
  posNorm: number;
}

/** Punto de datos para gráfico de curvas de condensación */
export interface ChartPoint {
  label: string;
  pvSat: number;
  pvActual: number;
  tempC: number;
  hasCondensation: boolean;
}

// Resistencias superficiales (NCh 853:2021 / ISO 6946)
// Fuente: cálculos normativos ObraPro:
//   - Muro (flujo horizontal): Rsi=0.12, Rse=0.05 (viento < 10 km/h)
//   - Si viento > 10 km/h: Rse = 0 (condición más desfavorable NCh 853)
//   - Techo (flujo ascendente en invierno): Rsi=0.10, Rse=0.04
//   - Piso ventilado (flujo descendente): Rsi=0.17, Rse=0.04
export const RSI_DEFAULT = {
  muro: 0.12,   // m²K/W — NCh 853:2021 Tabla 7, flujo horizontal
  techo: 0.10,  // m²K/W — NCh 853:2021 Tabla 7, flujo ascendente
  piso: 0.17,   // m²K/W — NCh 853:2021 Tabla 7, flujo descendente
};
export const RSE_DEFAULT = 0.05; // m²K/W — sin viento (< 10 km/h) per notebook

/**
 * Presión de vapor de saturación según Magnus (ASHRAE / NCh 1973)
 * Psat(T) = 610.5 · exp(17.27·T / (237.3 + T))   [Pa]
 * Válida para T entre -40°C y +60°C
 */
export function pvSaturacion(tempC: number): number {
  return 610.5 * Math.exp((17.27 * tempC) / (237.3 + tempC));
}

/**
 * Temperatura en la interfaz de la capa k, interpolando linealmente
 * desde T_interior a T_exterior según la resistencia acumulada.
 */
export function tempInterface(
  tInt: number,
  tExt: number,
  rAcum: number,
  rTotal: number
): number {
  if (rTotal <= 0) return tInt;
  return tInt - (rAcum / rTotal) * (tInt - tExt);
}

/**
 * Cálculo completo de condensación intersticial (Glaser simplificado)
 *
 * @param layers       Capas de dentro hacia afuera
 * @param tipoElemento Tipo de elemento (muro | techo | piso)
 * @param tInterior    Temperatura interior (°C), default 20
 * @param tExterior    Temperatura exterior diseño (°C)
 * @param hrInterior   Humedad relativa interior (0–1), default 0.65
 * @param hrExterior   Humedad relativa exterior (0–1), default 0.80
 */
export function calcularCondensacion(
  layers: MaterialLayerC[],
  tipoElemento: 'muro' | 'techo' | 'piso',
  tInterior = 20,
  tExterior = 5,
  hrInterior = 0.65,
  hrExterior = 0.80
): CondensationResult {
  if (layers.length === 0) {
    return {
      layerResults: [],
      hasCondensationRisk: false,
      requiresVaporBarrier: false,
      criticalLayerName: null,
      uValue: 0,
      rtTotal: 0,
      warnings: ['Sin capas definidas'],
      chartData: [],
      tInterior,
      tExterior,
    };
  }

  const rsi = RSI_DEFAULT[tipoElemento];
  const rse = RSE_DEFAULT;

  // Resistencia total
  const sumRcapas = layers.reduce((s, l) => s + (l.lambda > 0 ? l.espesorM / l.lambda : 0), 0);
  const rtTotal = rsi + sumRcapas + rse;
  const uValue = rtTotal > 0 ? 1 / rtTotal : 0;

  // Presiones de vapor de saturación en superficie interior y exterior
  const pvSatInt = pvSaturacion(tInterior);
  const pvSatExt = pvSaturacion(tExterior);

  // Presiones de vapor reales
  const pvInt = hrInterior * pvSatInt;
  const pvExt = hrExterior * pvSatExt;

  // Sd total (resistencia al vapor total)
  const sdTotal = layers.reduce((s, l) => s + l.mu * l.espesorM, 0);

  // Recorrer interfaces (después de cada capa)
  const layerResults: LayerCondResult[] = [];
  let rAcum = rsi;
  let sdAcum = 0;
  let hasCondensationRisk = false;
  let criticalLayerName: string | null = null;
  const warnings: string[] = [];

  for (const layer of layers) {
    const rCapa = layer.lambda > 0 ? layer.espesorM / layer.lambda : 0;
    rAcum += rCapa;
    sdAcum += layer.mu * layer.espesorM;

    const tempC = tempInterface(tInterior, tExterior, rAcum, rtTotal);
    const pvSat = pvSaturacion(tempC);
    // Presión de vapor real en esta interfaz (interpolación lineal por Sd)
    const pvActual = sdTotal > 0
      ? pvInt - (sdAcum / sdTotal) * (pvInt - pvExt)
      : pvInt;

    const hasCondensation = pvActual > pvSat;
    if (hasCondensation) {
      hasCondensationRisk = true;
      if (!criticalLayerName) criticalLayerName = layer.nombre;
      warnings.push(
        `CONDENSACIÓN EN "${layer.nombre}": Pv real (${pvActual.toFixed(0)} Pa) > Pv sat (${pvSat.toFixed(0)} Pa) a ${tempC.toFixed(1)}°C`
      );
    }

    // Posición normalizada para gráfico (0 = interior, 1 = exterior)
    const posNorm = rtTotal > 0 ? rAcum / rtTotal : 0;

    layerResults.push({
      layerName: layer.nombre,
      tempC,
      pvSat,
      pvActual,
      hasCondensation,
      sdThickness: layer.mu * layer.espesorM,
      posNorm,
    });
  }

  const requiresVaporBarrier = hasCondensationRisk;
  if (requiresVaporBarrier) {
    warnings.push(
      '⚠ BARRERA DE VAPOR requerida: instalar polietileno 200μ (Sd ≥ 20 m) en el lado caliente del punto crítico. Ref: NCh 1973:2014 Art. 6.2.'
    );
  }

  // Datos para gráfico de curvas (incluyendo puntos interior y exterior)
  const chartData: ChartPoint[] = [
    { label: 'Superficie interior', pvSat: pvSaturacion(tInterior), pvActual: pvInt, tempC: tInterior, hasCondensation: false },
    ...layerResults.map(r => ({
      label: r.layerName,
      pvSat: r.pvSat,
      pvActual: r.pvActual,
      tempC: r.tempC,
      hasCondensation: r.hasCondensation,
    })),
    { label: 'Superficie exterior', pvSat: pvSaturacion(tExterior), pvActual: pvExt, tempC: tExterior, hasCondensation: false },
  ];

  return {
    layerResults,
    hasCondensationRisk,
    requiresVaporBarrier,
    criticalLayerName,
    uValue,
    rtTotal,
    warnings,
    chartData,
    tInterior,
    tExterior,
  };
}

// Catálogo de materiales con resistencia al vapor (mu)
export const MATERIALES_CONDENSA = [
  { nombre: 'Hormigón Armado',        lambda: 1.63, mu: 80  },
  { nombre: 'Mortero de Cemento',     lambda: 1.40, mu: 25  },
  { nombre: 'Ladrillo Cerámico',      lambda: 0.70, mu: 10  },
  { nombre: 'Bloque Hormigón',        lambda: 0.99, mu: 10  },
  { nombre: 'EPS (Poliestireno exp.)',lambda: 0.04, mu: 60  },
  { nombre: 'XPS (Poliestireno ext.)',lambda: 0.03, mu: 150 },
  { nombre: 'Lana de Vidrio',         lambda: 0.04, mu: 1   },
  { nombre: 'Lana de Roca',           lambda: 0.04, mu: 1   },
  { nombre: 'Poliuretano (PUR)',      lambda: 0.025,mu: 60  },
  { nombre: 'Volcanita / Yeso',       lambda: 0.24, mu: 8   },
  { nombre: 'OSB / Madera Tablero',   lambda: 0.13, mu: 200 },
  { nombre: 'Madera Pino Radiata',    lambda: 0.12, mu: 50  },
  { nombre: 'Estuco Exterior',        lambda: 1.00, mu: 25  },
  { nombre: 'Cámara de Aire 20mm',    lambda: 0.18, mu: 1   },
  { nombre: 'Pizarreño Fibrocemento',lambda: 0.35, mu: 30  },
  { nombre: 'Policarbonato (panel)',  lambda: 0.19, mu: 2500},
  { nombre: 'Barrera de Vapor PE',    lambda: 0.5,  mu: 50000},
];
