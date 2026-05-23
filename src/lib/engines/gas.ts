/**
 * DETERMINISTIC ENGINEERING ENGINE: GAS (Decreto 66 SEC Chile)
 * Architecture: Professional Systems Engineering
 * Standards: SEC Chile — Decreto 66 / NCh 1079
 *
 * Aplica la fórmula de Renouard para baja presión en instalaciones domiciliarias
 * de gas licuado (GLP) y gas natural (GN) en cañerías de cobre Grado L y K.
 *
 * Fórmula Renouard (baja presión):
 *   ΔP = 232 · ρ_rel · Q^1.82 · L / D^4.82
 *
 * Donde:
 *   ΔP   = pérdida de carga [Pa]
 *   ρ_rel = densidad relativa respecto al aire (GLP ≈ 1.52 | GN ≈ 0.62)
 *   Q    = caudal volumétrico [m³/h]
 *   L    = longitud del tramo [m]
 *   D    = diámetro interior de la cañería [mm]
 */

/* ─────────────────────────── tipos exportados ───────────────────────── */

/** Tipo de gas combustible */
export type GasType = "GLP" | "GN";

/** Grado de cañería de cobre (L = uso residencial, K = servicio pesado) */
export type CopperGrade = "L" | "K";

export interface GasInput {
  /** Potencia total instalada de los artefactos [Mcal/h] */
  potenciaMcalH: number;
  /** Longitud del tramo de cañería [m] */
  longitudMetros: number;
  /** Tipo de gas: GLP o GN */
  tipoGas: GasType;
  /** Grado de cañería de cobre: L o K */
  gradoCobre: CopperGrade;
  /** Tipos de artefactos presentes (para cálculo de ventilación) */
  artefactos: ArtefactoGas[];
}

/**
 * Artefacto a gas instalado en el recinto.
 * Tipo A = circuito sellado (tiro forzado), Tipo B = tiro natural abierto,
 * Tipo C = sin dispositivo de evacuación de gases (calefón de paso interior).
 */
export interface ArtefactoGas {
  tipo: "A" | "B" | "C";
  potenciaMcalH: number;
  nombre: string;
}

export interface GasResult {
  /** Caudal volumétrico calculado [m³/h] */
  caudalM3H: number;
  /** Pérdida de carga en el tramo [Pa] */
  perdidaCargaPa: number;
  /** Pérdida de carga en [mm.c.a.] (1 Pa ≈ 0.1019 mm.c.a.) */
  perdidaCargaMmca: number;
  /** Diámetro interior comercial sugerido [mm] */
  diametroInteriorMm: number;
  /** Denominación nominal comercial ("3/8\"", "1/2\"", etc.) */
  diametroNominal: string;
  /** Área libre mínima para rejillas de admisión de aire [cm²] */
  areaMinimaAdmisionCm2: number;
  /** Área libre mínima para rejillas de evacuación de gases quemados [cm²] */
  areaMinimaEvacuacionCm2: number;
  /** El sistema cumple con la pérdida de carga admisible */
  isValid: boolean;
  /** Mensajes de advertencia normativos */
  warnings: string[];
  /** Referencia normativa */
  normativeReference: string;
}

/* ─────────────────────────── tablas internas ────────────────────────── */

interface CopperPipeData {
  nominalLabel: string; // "1/2\"", etc.
  interiorMmL: number;  // diámetro interior Grado L [mm]
  interiorMmK: number;  // diámetro interior Grado K [mm]
}

/**
 * Tabla de cañerías de cobre Grado L y K según ASTM B88 / NCh 1079.
 * Valores de diámetro interior en mm.
 */
const COPPER_PIPE_TABLE: CopperPipeData[] = [
  { nominalLabel: '3/8"',   interiorMmL: 10.2,  interiorMmK: 9.5  },
  { nominalLabel: '1/2"',   interiorMmL: 13.4,  interiorMmK: 12.5 },
  { nominalLabel: '3/4"',   interiorMmL: 20.3,  interiorMmK: 19.1 },
  { nominalLabel: '1"',     interiorMmL: 26.8,  interiorMmK: 25.4 },
  { nominalLabel: '1-1/4"', interiorMmL: 33.9,  interiorMmK: 32.3 },
  { nominalLabel: '1-1/2"', interiorMmL: 40.4,  interiorMmK: 38.9 },
  { nominalLabel: '2"',     interiorMmL: 53.1,  interiorMmK: 51.0 },
];

/**
 * Densidad relativa del gas respecto al aire (adimensional).
 * GLP comercial Chile ≈ propano/butano 60/40.
 */
const RELATIVE_DENSITY: Record<GasType, number> = {
  GLP: 1.52,
  GN:  0.62,
};

/**
 * Poder calorífico inferior neto [kcal/m³] para conversión de Mcal/h → m³/h.
 * Valores referenciales Dec. 66 SEC Chile.
 */
const PCI_KCAL_M3: Record<GasType, number> = {
  GLP: 10_800, // kcal/m³ (GLP comercial Chile)
  GN:   8_400, // kcal/m³ (GN Santiago / Metrogas)
};

/**
 * Presión máxima admisible de entrada en instalaciones domiciliarias [Pa].
 * Instalaciones de baja presión: 2 kPa para GLP, 2.5 kPa para GN (Dec. 66).
 */
const PRESION_ENTRADA_PA: Record<GasType, number> = {
  GLP: 2_000,
  GN:  2_500,
};

/**
 * Pérdida de carga máxima admisible en instalaciones interiores [Pa].
 * Dec. 66 SEC Chile: no superar el 10% de la presión de entrada.
 */
const MAX_PERDIDA_PORCENTAJE = 0.10;

/* ─────────────────────────── clase motor ────────────────────────────── */

export class GasEngine {
  /**
   * Convierte potencia en Mcal/h a caudal volumétrico en m³/h.
   */
  public static calcularCaudal(
    potenciaMcalH: number,
    tipoGas: GasType
  ): number {
    // 1 Mcal = 1000 kcal
    const caudal = (potenciaMcalH * 1_000) / PCI_KCAL_M3[tipoGas];
    return caudal;
  }

  /**
   * Calcula la pérdida de carga mediante la fórmula de Renouard (baja presión).
   *   ΔP = 232 · ρ_rel · Q^1.82 · L / D^4.82
   *
   * @param caudalM3H - Caudal [m³/h]
   * @param longitudM - Longitud del tramo [m]
   * @param diametroInteriorMm - Diámetro interior real de la cañería [mm]
   * @param tipoGas - GLP | GN
   * @returns Pérdida de carga en Pascal [Pa]
   */
  public static calcularPerdidaCarga(
    caudalM3H: number,
    longitudM: number,
    diametroInteriorMm: number,
    tipoGas: GasType
  ): number {
    const rho = RELATIVE_DENSITY[tipoGas];
    const perdida =
      232 * rho * Math.pow(caudalM3H, 1.82) * longitudM /
      Math.pow(diametroInteriorMm, 4.82);
    return perdida;
  }

  /**
   * Selecciona el diámetro comercial mínimo que mantiene la pérdida de carga
   * dentro del límite admisible (10% de la presión de entrada según Dec. 66).
   */
  public static seleccionarDiametro(
    caudalM3H: number,
    longitudM: number,
    tipoGas: GasType,
    gradoCobre: CopperGrade
  ): CopperPipeData {
    const maxPerdida = PRESION_ENTRADA_PA[tipoGas] * MAX_PERDIDA_PORCENTAJE;

    const candidato = COPPER_PIPE_TABLE.find((pipe) => {
      const dInt =
        gradoCobre === "L" ? pipe.interiorMmL : pipe.interiorMmK;
      const perdida = GasEngine.calcularPerdidaCarga(
        caudalM3H,
        longitudM,
        dInt,
        tipoGas
      );
      return perdida <= maxPerdida;
    });

    // Si ningún diámetro cumple, devolver el mayor disponible
    return candidato ?? COPPER_PIPE_TABLE[COPPER_PIPE_TABLE.length - 1];
  }

  /**
   * Calcula las áreas mínimas de ventilación para artefactos a gas según
   * el Art. 59 y 61 del Decreto 66 SEC Chile:
   *
   *   Artefacto Tipo A (circuito sellado): No requiere ventilación directa
   *     pero exige rejilla de admisión de 2 cm² por Mcal/h (mín. 150 cm²)
   *     y evacuación 2 cm²/Mcal/h (mín. 150 cm²).
   *
   *   Artefacto Tipo B (tiro natural abierto): Admisión 4 cm²/Mcal/h
   *     (mín. 200 cm²), evacuación 8 cm²/Mcal/h (mín. 200 cm²).
   *
   *   Artefacto Tipo C (sin dispositivo de evacuación): Admisión 10 cm²/Mcal/h
   *     (mín. 300 cm²); NO permitido en locales sin ventilación permanente.
   */
  public static calcularVentilacion(artefactos: ArtefactoGas[]): {
    areaMinimaAdmisionCm2: number;
    areaMinimaEvacuacionCm2: number;
  } {
    let admision    = 0;
    let evacuacion  = 0;
    let admMinAbs   = 0;
    let evacMinAbs  = 0;

    for (const art of artefactos) {
      switch (art.tipo) {
        case "A":
          admision   += 2  * art.potenciaMcalH;
          evacuacion += 2  * art.potenciaMcalH;
          admMinAbs   = Math.max(admMinAbs,  150);
          evacMinAbs  = Math.max(evacMinAbs, 150);
          break;
        case "B":
          admision   += 4  * art.potenciaMcalH;
          evacuacion += 8  * art.potenciaMcalH;
          admMinAbs   = Math.max(admMinAbs,  200);
          evacMinAbs  = Math.max(evacMinAbs, 200);
          break;
        case "C":
          admision   += 10 * art.potenciaMcalH;
          evacuacion += 0; // Tipo C no requiere ducto de evacuación diferenciado
          admMinAbs   = Math.max(admMinAbs,  300);
          break;
      }
    }

    return {
      areaMinimaAdmisionCm2:   Math.max(admision,   admMinAbs),
      areaMinimaEvacuacionCm2: Math.max(evacuacion, evacMinAbs),
    };
  }

  /**
   * Auditoría completa de la instalación de gas.
   */
  public static audit(input: GasInput): GasResult {
    const {
      potenciaMcalH,
      longitudMetros,
      tipoGas,
      gradoCobre,
      artefactos,
    } = input;

    const warnings: string[] = [];

    // 1. Caudal
    const caudalM3H = GasEngine.calcularCaudal(potenciaMcalH, tipoGas);

    // 2. Selección de diámetro comercial óptimo
    const pipeData = GasEngine.seleccionarDiametro(
      caudalM3H,
      longitudMetros,
      tipoGas,
      gradoCobre
    );
    const diametroInteriorMm =
      gradoCobre === "L" ? pipeData.interiorMmL : pipeData.interiorMmK;

    // 3. Pérdida de carga con el diámetro seleccionado
    const perdidaCargaPa = GasEngine.calcularPerdidaCarga(
      caudalM3H,
      longitudMetros,
      diametroInteriorMm,
      tipoGas
    );
    const perdidaCargaMmca = perdidaCargaPa * 0.10197; // 1 Pa ≈ 0.10197 mmca

    // 4. Validación normativa
    const maxAdmisible = PRESION_ENTRADA_PA[tipoGas] * MAX_PERDIDA_PORCENTAJE;
    const isValid = perdidaCargaPa <= maxAdmisible;

    if (!isValid) {
      warnings.push(
        `PÉRDIDA_EXCESIVA: ΔP calculada (${perdidaCargaPa.toFixed(1)} Pa) supera el ` +
        `límite admisible (${maxAdmisible} Pa = 10% P_entrada) — Dec. 66 Art. 45.`
      );
    }

    if (potenciaMcalH > 100) {
      warnings.push(
        `POTENCIA_ALTA: Instalaciones > 100 Mcal/h requieren proyecto firmado por ` +
        `Instalador Autorizado SEC (Clase A o B).`
      );
    }

    // 5. Áreas de ventilación
    const { areaMinimaAdmisionCm2, areaMinimaEvacuacionCm2 } =
      GasEngine.calcularVentilacion(artefactos);

    // Advertencia si hay artefactos Tipo C
    const hayTipoC = artefactos.some((a) => a.tipo === "C");
    if (hayTipoC) {
      warnings.push(
        `ARTEFACTO_TIPO_C: Los calefones Tipo C requieren ventilación permanente ` +
        `mínima de ${areaMinimaAdmisionCm2} cm². Verifique con Dec. 66 Art. 61.`
      );
    }

    return {
      caudalM3H:               Number(caudalM3H.toFixed(4)),
      perdidaCargaPa:          Number(perdidaCargaPa.toFixed(2)),
      perdidaCargaMmca:        Number(perdidaCargaMmca.toFixed(3)),
      diametroInteriorMm,
      diametroNominal:         pipeData.nominalLabel,
      areaMinimaAdmisionCm2:   Math.ceil(areaMinimaAdmisionCm2),
      areaMinimaEvacuacionCm2: Math.ceil(areaMinimaEvacuacionCm2),
      isValid,
      warnings,
      normativeReference:
        "Decreto 66 SEC Chile — NCh 1079 / ASTM B88 / OGUC Art. 4.1.13",
    };
  }
}
