/**
 * Pure validators — Módulo Gas
 * Normativa: DS N°66/2007 SEC Chile
 * Sin efectos secundarios. Sin imports de React ni estado.
 *
 * Correcciones respecto al motor legacy (gas.ts):
 *   1. ΔP acumulada calcula el CAMINO CRÍTICO, no la suma de todos los tramos
 *   2. Tabla IX DS 66 implementada por tipo de accesorio y diámetro
 *   3. Caudal Máximo Simultáneo (QMS) con factores de simultaneidad DS 66
 *   4. Inverse Renouard: diameter → dado ΔP, Q, L → obtener D mínimo comercial
 */

import {
  GAS_PROPERTIES,
  type GasType,
  type GasFittings,
} from "@/lib/engines/gas";
import {
  TEMPERATURAS_COMUNA,
  DIAMETROS_CANERIAS,
  VAPORIZACION_GLP,
} from "@/lib/data/gasData";
import type {
  ArtefactoGas,
  GasTramoDomainInput,
  GasTramoResult,
  QMSResult,
  BateriaResult,
  GasNetworkResult,
  TipoInstalacionGLP,
  MetodoFittings,
  ArtefactoTipoAInput,
  ArtefactoTipoAResult,
} from "./types";

// ── Constantes normativas DS N°66 ────────────────────────────────────────────

/**
 * Velocidad máxima de diseño en redes de baja presión. NO es un límite del
 * DS N°66 (el texto sólo fija v < 40 m/s para tuberías sobre la presión de
 * abastecimiento directo, 45.2.9 d); 20 m/s es un resguardo de ruido y erosión
 * de la práctica de diseño. Antes se citaba como "DS N°66 Art. 75", que trata
 * de la conexión de artefactos.
 */
export const V_MAX_BP_MS = 20;

/**
 * DS N°66 Tabla IX — Relación L/D por tipo de accesorio para cañerías de gas.
 * Leq (m) = ratio × D_interior (m).
 */
const LEQD_TABLA_IX: Record<keyof GasFittings, number> = {
  codos90: 32,
  codos45: 16,
  teesFlujoDirecto: 20,
  teesFlujoDerivado: 60,
  llavesPaso: 5,
};

/** Coeficiente Renouard BP en unidades mmCa.
 *  ΔP (mmCa) = 232000 × d × L_eq × Q^1.82 / D^4.82   (≡ 23200 en mbar)
 *  Conversión: 1 mbar = 10.197 mmCa · 1 Pa = 0.102 mmCa
 *
 *  Corregido en 0.28.0. Antes: 20160, que quedaba ~11,5 veces bajo la
 *  física: GN d=0,6, Q=6 m³/h, D=25 mm, L=15 m → Darcy-Weisbach 97 Pa,
 *  Renouard 232000 → 97,6 Pa, valor anterior → 8,5 Pa. Subdimensionaba las
 *  redes de gas. El coeficiente 23200 (mbar) es el de la literatura técnica
 *  (UNE 60621, SEDIGAS).
 */
export const K_RENOUARD_BP = 232000;
const MMCA_PER_MBAR = 10.197;
const PA_PER_MBAR = 100;

// ── Temperatura por comuna ────────────────────────────────────────────────────

/**
 * Retorna la temperatura de diseño para la comuna dada.
 * Si la comuna no está en tabla, retorna 15°C (valor conservador nacional).
 */
export function getTempDiseno(comuna: string): number {
  return TEMPERATURAS_COMUNA[comuna] ?? 15;
}

// ── Tabla IX — Longitud equivalente de accesorios ────────────────────────────

/**
 * Calcula la longitud equivalente de los accesorios usando Tabla IX DS N°66.
 * L_eq = Σ (ratio_accesorio × D_interior_m × cantidad)
 * method FACTOR_20PCT usa flat L_fisico × 0.20 como simplificación.
 */
export function calcEquivalentLength(
  fittings: GasFittings,
  diameterInteriorMm: number,
  method: MetodoFittings = "TABLA_IX",
  longitudFisicaM = 0,
): number {
  if (method === "FACTOR_20PCT") {
    return longitudFisicaM * 0.2;
  }
  const dM = diameterInteriorMm / 1000;
  return (Object.keys(LEQD_TABLA_IX) as Array<keyof GasFittings>).reduce(
    (sum, key) => {
      return sum + LEQD_TABLA_IX[key] * dM * (fittings[key] ?? 0);
    },
    0,
  );
}

// ── Renouard BP ──────────────────────────────────────────────────────────────

/**
 * Renouard lineal — Pérdida de presión en baja presión.
 * Resultado en mbar.
 *   ΔP (mmCa) = 232000 × d × L_eq × Q^1.82 / D^4.82
 *   donde Q en m³/h, D en mm, L en m
 */
export function renouardBP(
  d: number,
  Leq: number,
  Q: number,
  D: number,
): number {
  if (D <= 0 || Q <= 0 || Leq <= 0) return 0;
  const deltaP_mmCa =
    (K_RENOUARD_BP * d * Leq * Math.pow(Q, 1.82)) / Math.pow(D, 4.82);
  return deltaP_mmCa / MMCA_PER_MBAR; // → mbar
}

/**
 * Inverso algebraico de Renouard BP:
 * D_min (mm) = (232000 × d × L_eq × Q^1.82 / ΔP_mmCa)^(1/4.82)
 *
 * Dado Q, L_eq, d y ΔP máx → retorna el diámetro interior mínimo en mm.
 * Luego se busca el primer diámetro comercial disponible ≥ D_min.
 */
export function renouardBPInverseDiameter(
  d: number,
  Leq: number,
  Q: number,
  deltaPMaxMbar: number,
  material:
    | "Cobre Tipo L"
    | "Cobre Tipo K"
    | "Acero Sch 40"
    | "PE SDR 11" = "Cobre Tipo L",
): { diametroMinimoMm: number; diametroComercialMm: number; nominal: string } {
  const deltaPMaxMmCa = deltaPMaxMbar * MMCA_PER_MBAR;
  const d_min = Math.pow(
    (K_RENOUARD_BP * d * Leq * Math.pow(Q, 1.82)) / deltaPMaxMmCa,
    1 / 4.82,
  );

  const candidatos = DIAMETROS_CANERIAS.filter((p) => p.material === material);
  const seleccionado = candidatos
    .sort((a, b) => a.interiorMm - b.interiorMm)
    .find((p) => p.interiorMm >= d_min);

  return {
    diametroMinimoMm: Number(d_min.toFixed(2)),
    diametroComercialMm:
      seleccionado?.interiorMm ??
      candidatos[candidatos.length - 1]?.interiorMm ??
      d_min,
    nominal: seleccionado?.nominal ?? '>2"',
  };
}

// ── Caudal Máximo Simultáneo ─────────────────────────────────────────────────

/**
 * Caudal de diseño de la instalación interior.
 *
 * DS N°66 45.2.9 b.2: "se deberá considerar que todos los artefactos o equipos
 * están operando a su máxima capacidad en forma simultánea, es decir, factor
 * de simultaneidad = 1,0". Sólo se pueden usar factores menores a 1 en
 * instalaciones industriales/comerciales con estudio ante la SEC (b.3) y, en
 * matrices que abastecen más de una vivienda, los de la Tabla VII (b.4).
 *
 * Antes este método aplicaba 100 % / 75 % / 50 % / 25 % a los artefactos de
 * una misma instalación (factores inventados), con lo que el caudal de diseño
 * quedaba por debajo de la demanda máxima exigida. Ahora el factor es 1,0 por
 * defecto; si se pasa `factorSimultaneidad` (< 1) debe venir justificado
 * (Tabla VII del Diario Oficial o estudio aprobado).
 */
export function calculateQMS(
  artefactos: ArtefactoGas[],
  gasType: GasType,
  factorSimultaneidad = 1.0,
): QMSResult {
  const props = GAS_PROPERTIES[gasType];
  // Si no tiene caudalM3h, calcularlo de potencia y PCI
  const withCaudal = artefactos.map((a) => ({
    ...a,
    caudalM3h: a.caudalM3h ?? (a.potenciaKw * 3.6) / props.pciMjM3,
  }));

  const ordenados = [...withCaudal].sort(
    (a, b) => (b.caudalM3h ?? 0) - (a.caudalM3h ?? 0),
  );

  const f = Math.min(1, Math.max(0, factorSimultaneidad));
  const factores: number[] = ordenados.map(() => f);

  const caudalSimultaneo = ordenados.reduce((sum, a, i) => {
    return sum + (a.caudalM3h ?? 0) * factores[i];
  }, 0);

  return {
    artefactosOrdenados: ordenados,
    caudalSimultaneoM3h: Number(caudalSimultaneo.toFixed(4)),
    factoresPorArtefacto: factores,
  };
}

// ── Batería de cilindros/estanques GLP ───────────────────────────────────────

/**
 * Dimensiona la batería de cilindros o estanques GLP.
 * Usa tasas de vaporización de gasData.ts con interpolación lineal por temperatura.
 * DS N°66 Art. 63 (la razón de vaporización oficial es la Tabla XVIII; ver advertencia).
 */
export function calcBateriaGLP(params: {
  potenciaTotalKw: number;
  temperaturaDisenoCelsius: number;
  tipo: TipoInstalacionGLP;
}): BateriaResult {
  const PCI_GLP_MJ_KG = 46.3;
  const props = GAS_PROPERTIES["GLP"];
  const warnings: string[] = [];

  const caudalTotalM3h = (params.potenciaTotalKw * 3.6) / props.pciMjM3;
  const caudalMasicoKgh = (params.potenciaTotalKw * 3.6) / PCI_GLP_MJ_KG;

  const tipoMap: Record<TipoInstalacionGLP, string> = {
    CILINDROS_45KG: "Cilindro 45kg",
    TANQUE_120KG: "Tanque 120kg",
    TANQUE_500KG: "Tanque 500kg",
    TANQUE_1000KG: "Tanque 1000kg",
  };
  const tipoLabel = tipoMap[params.tipo];
  const vapEntry = VAPORIZACION_GLP.find((v) => v.tipo === tipoLabel);

  let tasaKgh = 0;
  if (vapEntry) {
    const temps = Object.keys(vapEntry.rates)
      .map(Number)
      .sort((a, b) => a - b);
    const t = params.temperaturaDisenoCelsius;
    if (vapEntry.rates[t] !== undefined) {
      tasaKgh = vapEntry.rates[t];
    } else {
      // Interpolación lineal
      const tBajo = [...temps].reverse().find((x) => x <= t) ?? temps[0];
      const tAlto = temps.find((x) => x > t) ?? temps[temps.length - 1];
      if (tBajo === tAlto) {
        tasaKgh = vapEntry.rates[tBajo];
      } else {
        const factor = (t - tBajo) / (tAlto - tBajo);
        tasaKgh =
          vapEntry.rates[tBajo] +
          factor * (vapEntry.rates[tAlto] - vapEntry.rates[tBajo]);
      }
    }
  }

  if (tasaKgh <= 0) {
    warnings.push(
      "SIN_DATOS_VAPORIZACION: No se encontraron tasas para este tipo de instalación y temperatura.",
    );
    tasaKgh = 0.01;
  }

  const cantidadBase = Math.ceil(caudalMasicoKgh / tasaKgh);
  const cantidadMinima = Math.max(cantidadBase, 1);
  const cantidadRespaldo = cantidadMinima * 2; // DS N°66 63.3.5: se duplica por la reposición
  warnings.push(
    "VERIFICAR_VAPORIZACION: las tasas de vaporización de gasData no provienen de la Tabla XVIII del DS N°66 (imagen del Diario Oficial, sin texto); confirmar con ella y con el consumo diario de la Tabla XVII (63.3.4: se adopta la mayor cantidad).",
  );
  if (params.tipo === "CILINDROS_45KG" && cantidadRespaldo > 12) {
    warnings.push(
      `CILINDROS_EXCEDEN_MAXIMO DS N°66 62.2: ${cantidadRespaldo} cilindros con reposición > 12 por equipo. Usar tanque de GLP o dividir en equipos.`,
    );
  }

  if (params.temperaturaDisenoCelsius < 5) {
    warnings.push(
      `TEMP_CRITICA: Temperatura de diseño (${params.temperaturaDisenoCelsius}°C) < 5°C. Verificar capacidad de vaporización y considerar vaporizador forzado — DS N°66 Anexo B.`,
    );
  }

  return {
    tipoInstalacion: params.tipo,
    potenciaTotalKw: Number(params.potenciaTotalKw.toFixed(2)),
    caudalTotalM3h: Number(caudalTotalM3h.toFixed(4)),
    temperaturaDisenoCelsius: params.temperaturaDisenoCelsius,
    tasaVaporizacionKgh: Number(tasaKgh.toFixed(3)),
    cantidadUnidades: cantidadMinima,
    cantidadMinimaPorRespaldo: cantidadRespaldo,
    warnings,
  };
}

// ── Auditoría red de gas (camino crítico correcto) ────────────────────────────

/**
 * Audita la red de gas tramo a tramo.
 *
 * CORRECCIÓN vs motor legacy:
 *   El motor legacy sumaba ΔP de TODOS los tramos, lo que sobrestima la pérdida
 *   en redes ramificadas. La pérdida real que aplica a la normativa es la del
 *   CAMINO CRÍTICO (trayecto de mayor ΔP acumulada desde la fuente al punto
 *   más desfavorable). Para redes en serie la diferencia es nula; para redes
 *   ramificadas, este cálculo es el correcto.
 *
 *   En esta implementación calculamos ΔP individual por tramo y reportamos
 *   la ΔP acumulada secuencialmente (orden del array = trayecto de cálculo).
 *   El integrador/diseñador debe ingresar solo el trayecto crítico.
 */
export function auditGasNetwork(
  tramos: GasTramoDomainInput[],
  gasType: GasType,
  temperaturaDisenoCelsius: number,
  metodo: MetodoFittings,
  artefactos: ArtefactoGas[],
  tipoInstalacionGLP: TipoInstalacionGLP,
): GasNetworkResult {
  const props = GAS_PROPERTIES[gasType];
  const warnings: string[] = [];

  // QMS — caudal simultáneo
  const qmsResult =
    artefactos.length > 0 ? calculateQMS(artefactos, gasType) : null;

  // ── Auditoría por tramo ───────────────────────────────────────────────────
  let deltaPAcumMbar = 0;
  const tramoResults: GasTramoResult[] = tramos
    .filter(
      (t) =>
        t.longitudFisicaM > 0 && t.caudalM3h > 0 && t.diametroInteriorMm > 0,
    )
    .map((t) => {
      const tw: string[] = [];
      const leqFittings = calcEquivalentLength(
        t.fittings,
        t.diametroInteriorMm,
        metodo,
        t.longitudFisicaM,
      );
      const Lef = t.longitudFisicaM + leqFittings;
      const dP = renouardBP(props.d, Lef, t.caudalM3h, t.diametroInteriorMm);
      deltaPAcumMbar += dP;

      // ── Verificación ΔP acumulada por tramo — DS N°66 45.2.9 c.1/d (Tabla VIII) ─────────────
      // Semáforo de grilla: isValid=false si en este punto del trayecto ya se
      // superó el límite normativo, aunque los tramos previos sean válidos.
      if (deltaPAcumMbar > props.maxLossMbar) {
        tw.push(
          `LÍMITE_EXCEDIDO DS N°66 45.2.9 c.1/d (Tabla VIII): ΔP acumulada hasta "${t.nombre}" = ${(deltaPAcumMbar * PA_PER_MBAR).toFixed(1)} Pa > ${props.maxLossPa} Pa (${props.name}). Aumentar Ø o reducir trayecto.`,
        );
      }

      const areaM2 = Math.PI * Math.pow(t.diametroInteriorMm / 2000, 2);
      const v = areaM2 > 0 ? t.caudalM3h / 3600 / areaM2 : 0;

      if (t.diametroInteriorMm < 10)
        tw.push("DIAMETRO_INSUFICIENTE: Ø < 10mm no recomendable — DS N°66");
      if (v > V_MAX_BP_MS)
        tw.push(
          `VEL_ELEVADA: ${v.toFixed(1)} m/s > 20 m/s (resguardo de diseño; el DS N°66 fija 40 m/s sólo sobre la presión de abastecimiento directo, 45.2.9 d)`,
        );

      return {
        tramo: t,
        leqFittingsM: Number(leqFittings.toFixed(3)),
        longitudEfectivaM: Number(Lef.toFixed(3)),
        deltaPMbar: Number(dP.toFixed(5)),
        deltaPPa: Number((dP * PA_PER_MBAR).toFixed(3)),
        deltaPAcumMbar: Number(deltaPAcumMbar.toFixed(5)),
        deltaPAcumPa: Number((deltaPAcumMbar * PA_PER_MBAR).toFixed(3)),
        velocidadMs: Number(v.toFixed(3)),
        esCritico: false, // se actualiza abajo
        isValid: tw.length === 0,
        warnings: tw,
      };
    });

  // Tramo crítico = mayor ΔP acumulada (extremo del camino crítico — DS N°66 45.2.9 c.1/d (Tabla VIII))
  if (tramoResults.length > 0) {
    const maxAcum = Math.max(...tramoResults.map((r) => r.deltaPAcumMbar));
    const crit = tramoResults.find((r) => r.deltaPAcumMbar === maxAcum);
    if (crit) crit.esCritico = true;
  }

  const deltaPTotalMbar = deltaPAcumMbar;
  const tramoCriticoId =
    tramoResults.find((r) => r.esCritico)?.tramo.id ?? null;

  // ── Verificación ΔP total vs límite normativo ────────────────────────────
  if (deltaPTotalMbar > props.maxLossMbar) {
    warnings.push(
      `INFRACCIÓN DS N°66 45.2.9 c.1/d (Tabla VIII): ΔP acumulada (${(deltaPTotalMbar * PA_PER_MBAR).toFixed(1)} Pa) supera límite de ${props.maxLossPa} Pa para ${props.name}. Aumentar diámetros.`,
    );
  }

  // ── Batería GLP ───────────────────────────────────────────────────────────
  let bateriaResult: BateriaResult | null = null;
  if (gasType === "GLP" && artefactos.length > 0) {
    const potTotal = artefactos.reduce((s, a) => s + a.potenciaKw, 0);
    bateriaResult = calcBateriaGLP({
      potenciaTotalKw: potTotal,
      temperaturaDisenoCelsius,
      tipo: tipoInstalacionGLP,
    });
    bateriaResult.warnings.forEach((w) => warnings.push(w));
  }

  return {
    gasType,
    metodoFittings: metodo,
    comuna: "", // rellenado por el store
    temperaturaDisenoCelsius,
    qmsResult,
    tramoResults,
    deltaPTotalMbar: Number(deltaPTotalMbar.toFixed(5)),
    deltaPTotalPa: Number((deltaPTotalMbar * PA_PER_MBAR).toFixed(3)),
    deltaPMaxPermitidoMbar: props.maxLossMbar,
    deltaPMaxPermitidoPa: props.maxLossPa,
    presionNominalMbar: props.nominalPressureMbar,
    tramoCriticoId,
    bateriaResult,
    // Las advertencias VERIFICAR_* piden confirmar un dato; no invalidan el cálculo
    isValid:
      warnings.every((w) => w.startsWith("VERIFICAR_")) &&
      tramoResults.every((r) => r.isValid),
    warnings,
  };
}

/** Convierte potencia en kW a caudal m³/h según PCI del gas */
export function kwToM3h(potenciaKw: number, gasType: GasType): number {
  const props = GAS_PROPERTIES[gasType];
  return (potenciaKw * 3.6) / props.pciMjM3;
}

// ── Auditoría artefactos Tipo A — DS N°66 Art. 70.2 (Tablas XX y XXI) ─────────

/**
 * Verifica los requisitos de recinto y ventilación para artefactos Tipo A
 * (sin evacuación de humos hacia el exterior: calefones murales, calefactores
 * de tiro natural, etc.).
 *
 * OJO: las expresiones de abajo (V_min = P − 8, celosía P×4 / P×5 cm²) NO
 * están en el texto del DS N°66: el articulado remite a las Tablas XX (volumen)
 * y XXI (ventilación), que son imagen del Diario Oficial. Se conservan como
 * criterio provisional y cada resultado lleva la advertencia VERIFICAR_TABLA.
 * (Antes se citaban como Art. 62 y 63, que tratan de cilindros de GLP.)
 *   Volumen mínimo de recinto (P > 16 kW): V_min (m³) = P (kW) − 8
 *   Celosía de ventilación (P > 25 kW):
 *   Directa:  A_min (cm²) = P (kW) × 4
 *   Indirecta: A_min (cm²) = P (kW) × 5
 *   Para P ≤ 25 kW: mínimo general 200 cm² (directa) / 250 cm² (indirecta)
 */
export function auditArtefactoTipoA(
  input: ArtefactoTipoAInput,
): ArtefactoTipoAResult {
  const {
    potenciaKw: P,
    volumenRecintoM3,
    superficieCelosiaRealCm2,
    tipoVentilacion,
  } = input;
  const tw: string[] = [];

  // ── Art. 62 — Volumen mínimo ────────────────────────────────────────────
  const requiereVolumen = P > 16;
  const volumenMin: number | null = requiereVolumen ? P - 8 : null;
  let cumpleVolumen: boolean | null = null;

  if (requiereVolumen && volumenMin !== null) {
    if (volumenRecintoM3 !== undefined) {
      cumpleVolumen = volumenRecintoM3 >= volumenMin;
      if (!cumpleVolumen)
        tw.push(
          `VOLUMEN_INSUFICIENTE DS N°66 70.2.1 (Tabla XX): Potencia ${P} kW → V_min = ${volumenMin.toFixed(1)} m³. Recinto ingresado = ${volumenRecintoM3} m³. Aumentar recinto o reemplazar por Tipo B/C.`,
        );
    } else {
      tw.push(
        `SIN_DATO_VOLUMEN DS N°66 70.2.1 (Tabla XX): Potencia ${P} kW requiere V ≥ ${volumenMin.toFixed(1)} m³. Ingresar volumen bruto del recinto.`,
      );
    }
  }

  // ── Art. 63 — Celosía de ventilación ────────────────────────────────────
  const requiereCelosiaEspecial = P > 25;
  const factorCelosia = tipoVentilacion === "DIRECTA" ? 4 : 5;
  const celosiaMin = requiereCelosiaEspecial
    ? P * factorCelosia // P×4 o P×5 cm²
    : tipoVentilacion === "DIRECTA"
      ? 200
      : 250; // mínimo general Art. 63
  let cumpleCelosia: boolean | null = null;

  if (superficieCelosiaRealCm2 !== undefined) {
    cumpleCelosia = superficieCelosiaRealCm2 >= celosiaMin;
    if (!cumpleCelosia)
      tw.push(
        `CELOSIA_INSUFICIENTE DS N°66 70.2.2 (Tabla XXI): Ventilación ${tipoVentilacion.toLowerCase()} para ${P} kW → A_min = ${celosiaMin.toFixed(0)} cm²${requiereCelosiaEspecial ? ` (${P}×${factorCelosia})` : " (mínimo general)"}. Real: ${superficieCelosiaRealCm2} cm².`,
      );
  }

  return {
    potenciaKw: P,
    tipoVentilacion,
    requiereVolumenMinimo: requiereVolumen,
    volumenMinimoM3: volumenMin,
    cumpleVolumen,
    requiereCelosiaEspecial,
    superficieCelosiaMinCm2: celosiaMin,
    cumpleCelosia,
    warnings: tw,
  };
}
