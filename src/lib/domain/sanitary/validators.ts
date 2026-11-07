/**
 * Pure math validators — Módulo Sanitario
 * Normativa: NCh 2485 · RIDAA DS N°50 · NCh 2702
 * Sin efectos secundarios. Sin imports de React ni estado.
 */

import {
  capacidadHorizontalUEH,
  seleccionMedidor,
  P_MIN_LLAVE_PASO_MCA,
  P_MIN_ARTEFACTO_MATRIZ_MCA,
  P_MIN_ARTEFACTO_MECANICO_MCA,
  presionMinArtefactoMca,
  presionMinNormativaArtefactoMca,
  PEND_MIN_NORMAL,
  PEND_MAX,
  PEND_MIN_ESPECIAL,
  distanciaMaxCamarasM,
} from "@/lib/sanitario/ridaa";
import type {
  ArtefactoAP,
  TramoAP,
  WaterMethod,
  FuenteTipo,
  QMPResult,
  HeadLossResult,
  TramoAPResult,
  RedAPResult,
  TramoAlcantarillado,
  TramoAlcantarilladoResult,
  CamaraCI,
  CamaCIResult,
} from "./types";

// ── Constantes normativas ───────────────────────────────────────────────────

/** Coeficientes Hazen-Williams por material — NCh 2485 / práctica chilena */
const HW_C: Record<string, number> = {
  Cobre: 130,
  "Cobre Tipo L": 130,
  "Cobre Tipo K": 130,
  PPR: 150,
  PEX: 150,
  PVC: 140,
  PE: 140,
};

/** DS N°50 Art. 52 — velocidad máxima red interior (ductos dentro del edificio) */
export const V_MAX_INTERIOR_MS = 2.0;
/** DS N°50 Art. 52 — velocidad máxima red exterior / distribución principal */
export const V_MAX_EXTERIOR_MS = 2.5;
/** NCh 2702 — velocidad mínima autolimpiante en colectores */
export const V_MIN_SEWER_MS = 0.6;
/** NCh 2702 — velocidad máxima sin erosión en colectores */
export const V_MAX_SEWER_MS = 3.0;
/**
 * Presión mínima en el artefacto desde la matriz: REFERENCIA SIN FUENTE, no
 * decide cumple / no cumple. En el texto oficial del DS 50 Art. 52 d.a la cifra
 * está en blanco (ver `P_MIN_ARTEFACTO_MATRIZ_MCA` en `@/lib/sanitario/ridaa/agua`,
 * que es la fuente única de esta regla). Ojo: algunas transcripciones web
 * (p. ej. modulor.cl) muestran «4 mca» ahí; el PDF oficial no lo trae.
 */
export const P_MIN_GRAVEDAD_MCA = P_MIN_ARTEFACTO_MATRIZ_MCA;
/** DS N°50 Art. 52 d.a — presión mínima con medios mecánicos (sí está en el texto oficial). */
export const P_MIN_BOMBA_MCA = P_MIN_ARTEFACTO_MECANICO_MCA;
/**
 * Presión máxima: REFERENCIA SIN FUENTE, no decide cumple / no cumple. El
 * RIDAA (DS 50 Art. 84 l) no fija una cifra: dice que la presión máxima «no
 * exceda la máxima aceptable conforme a la norma chilena NCh 2485» (norma de
 * pago del INN, no disponible). 50 m.c.a. es el valor que ya usaba el código y
 * se conserva solo para avisar «verificar». Donde el proyectista declara la
 * presión máxima admisible, usar `verificarSistemaElevacionAP`
 * (`@/lib/sanitario/ridaa/instalaciones`), que sí decide con ese dato declarado.
 */
export const P_MAX_MCA = 50.0;

// ── QMP ─────────────────────────────────────────────────────────────────────

/**
 * Calcula el QMP con las excepciones NCh 2485 / RIDAA:
 *   1 artefacto  → QMP = QI
 *   2 artefactos → QMP = ΣQI
 *   ≥3           → QMP = max(1.7391 × (ΣQI)^0.6891, ΣQI_top2)
 */
export function calculateQMP(artefactos: ArtefactoAP[]): QMPResult {
  const totalCount = artefactos.reduce((s, a) => s + a.cantidad, 0);
  const sumQI = artefactos.reduce((s, a) => s + a.qi * a.cantidad, 0);

  if (totalCount === 0) {
    return {
      qmp: 0,
      sumQI: 0,
      formulaQMP: 0,
      top2QI: 0,
      excepcion: "UN_ARTEFACTO",
    };
  }
  if (totalCount === 1) {
    return {
      qmp: sumQI,
      sumQI,
      formulaQMP: 0,
      top2QI: 0,
      excepcion: "UN_ARTEFACTO",
    };
  }
  if (totalCount === 2) {
    return {
      qmp: sumQI,
      sumQI,
      formulaQMP: 0,
      top2QI: sumQI,
      excepcion: "DOS_ARTEFACTOS",
    };
  }

  const formulaQMP = 1.7391 * Math.pow(sumQI, 0.6891);

  // Sum of the two highest individual QI values (expanded per quantity)
  const allQIs: number[] = [];
  artefactos.forEach((a) => {
    for (let i = 0; i < a.cantidad; i++) allQIs.push(a.qi);
  });
  allQIs.sort((a, b) => b - a);
  const top2QI = (allQIs[0] ?? 0) + (allQIs[1] ?? 0);

  const qmp = Math.max(formulaQMP, top2QI);
  return {
    qmp: Number(qmp.toFixed(3)),
    sumQI: Number(sumQI.toFixed(3)),
    formulaQMP: Number(formulaQMP.toFixed(3)),
    top2QI: Number(top2QI.toFixed(3)),
    excepcion: qmp <= formulaQMP ? "FORMULA" : "TOP2",
  };
}

/**
 * Selecciona el medidor mínimo para el QMP (RIDAA Art. 52 c.b: 13 mm hasta
 * 50 L/min, 19 mm hasta 80, 25 mm hasta 117, 38 mm hasta 333). Antes se
 * convertía el QMP instantáneo a m³/día multiplicándolo por 1.440, es decir se
 * suponía que la instalación consume su caudal punta las 24 horas. Sobre
 * 333 L/min rige la ficha del fabricante (se devuelve 50 como referencia).
 * Si se conoce el consumo máximo diario pasarlo: se adopta el mayor de ambos.
 */
export function calculateMedidorJMAP(
  qmpLmin: number,
  consumoDiarioM3?: number,
): number {
  const sel = seleccionMedidor({ qmpLmin, consumoDiarioM3 });
  return sel.diametroMm ?? 50;
}

// ── Pérdidas de carga (Hazen-Williams) ─────────────────────────────────────

/**
 * Calcula pérdidas de carga en un tramo AP.
 *   EQUIVALENT_LENGTH → L_eff = L × 1.5; sin accesorios individuales
 *   KINETIC           → L real + Jsing = ΣK × V²/19.62
 */
export function calculateHeadLoss(
  tramo: TramoAP,
  method: WaterMethod,
): HeadLossResult {
  const qLs = tramo.qmpLmin / 60; // L/min → L/s
  const qM3s = qLs / 1000; // L/s → m³/s
  const dM = tramo.diametroInteriorMm / 1000;
  const area = (Math.PI * dM * dM) / 4;
  const velocidadMs = area > 0 && qM3s > 0 ? qM3s / area : 0;
  const C = HW_C[tramo.material] ?? 140;

  // Hazen-Williams: J (m.c.a./m) = 10.67 × Q^1.852 / (C^1.852 × D^4.87)
  const jTuberiaMcaM =
    qM3s > 0 && dM > 0
      ? (10.67 * Math.pow(qM3s, 1.852)) /
        (Math.pow(C, 1.852) * Math.pow(dM, 4.87))
      : 0;

  let longitudEfectiva: number;
  let jSingular = 0;

  if (method === "EQUIVALENT_LENGTH") {
    // Factor 1.5 absorbe accesorios promedio de instalaciones interiores
    longitudEfectiva = tramo.longitudM * 1.5;
  } else {
    longitudEfectiva = tramo.longitudM;
    jSingular = (tramo.fittings ?? []).reduce((sum, f) => {
      return sum + (f.k * f.cantidad * (velocidadMs * velocidadMs)) / 19.62;
    }, 0);
  }

  const jTuberia = jTuberiaMcaM * longitudEfectiva;
  const hfTotal = jTuberia + jSingular;

  return {
    velocidadMs: Number(velocidadMs.toFixed(4)),
    longitudEfectiva: Number(longitudEfectiva.toFixed(3)),
    jTuberiaMcaM: Number(jTuberiaMcaM.toFixed(6)),
    jTuberia: Number(jTuberia.toFixed(4)),
    jSingular: Number(jSingular.toFixed(4)),
    hfTotal: Number(hfTotal.toFixed(4)),
  };
}

// ── Auditoría Red AP (presión en cascada) ───────────────────────────────────

/**
 * Audita la red de agua potable tramo a tramo.
 * P_final = P_anterior − hf ± Δcota (positivo si el tramo baja).
 */
export function auditRedAP(
  artefactos: ArtefactoAP[],
  tramos: TramoAP[],
  method: WaterMethod,
  fuente: FuenteTipo,
  presionInicialMca: number,
): RedAPResult {
  const qmpResult = calculateQMP(artefactos);
  const medidorJmapMm = calculateMedidorJMAP(qmpResult.qmp);
  // Misma regla que el motor canónico (`SanitaryEngine.auditNetwork`): solo
  // decide la presión mínima que está en el texto oficial (7 m.c.a. con medios
  // mecánicos). Desde la matriz la cifra está en blanco en el Art. 52 d.a: se
  // avisa «verificar» con la referencia, sin invalidar el tramo.
  const abastecimiento = fuente === "BOMBA" ? "MECANICO" : "MATRIZ";
  const pMinDecide = presionMinNormativaArtefactoMca(abastecimiento);
  const pMinReferencia = presionMinArtefactoMca(abastecimiento);
  const globalWarnings: string[] = [];
  // RIDAA Art. 52 f: presión de diseño ≥ 14 m.c.a. tras la llave de paso del
  // medidor (NCh 2485); bajo eso el prestador debe justificar la excepción.
  // Sólo aplica a redes alimentadas desde la matriz.
  if (fuente !== "BOMBA" && presionInicialMca < P_MIN_LLAVE_PASO_MCA) {
    globalWarnings.push(
      `PRESION_ENTRADA_BAJA: ${presionInicialMca.toFixed(1)} m.c.a. < ${P_MIN_LLAVE_PASO_MCA} m.c.a. tras la llave de paso del medidor — el prestador debe justificar la excepción (RIDAA Art. 52 f / NCh 2485).`,
    );
  }

  let presion = presionInicialMca;
  const tramoResults: TramoAPResult[] = [];

  for (const tramo of tramos) {
    // Skip empty tramos
    if (tramo.longitudM === 0 || tramo.qmpLmin === 0) continue;

    const tw: string[] = [];
    // Solo los incumplimientos con fuente verificada invalidan el tramo; los
    // avisos «VERIFICAR_…» van a `warnings` pero no lo invalidan.
    let bloqueante = false;
    const hl = calculateHeadLoss(tramo, method);
    const deltaCota = tramo.cotaOrigen - tramo.cotaDestino; // positive = going downhill
    const presionFinal = presion - hl.hfTotal + deltaCota;

    const vMax = tramo.esInterior ? V_MAX_INTERIOR_MS : V_MAX_EXTERIOR_MS;
    const isVelocidadOk = hl.velocidadMs <= vMax;
    if (!isVelocidadOk) {
      bloqueante = true;
      tw.push(
        `VELOCIDAD_EXCEDIDA: ${hl.velocidadMs.toFixed(2)} m/s supera límite ${tramo.esInterior ? "interior" : "exterior"} de ${vMax} m/s — DS N°50 Art. 52`,
      );
    }
    if (hl.velocidadMs > 0 && hl.velocidadMs < 0.3) {
      tw.push(
        `VELOCIDAD_BAJA: ${hl.velocidadMs.toFixed(2)} m/s puede generar incrustaciones (recomendado ≥ 0.3 m/s).`,
      );
    }

    const isPresionOk = pMinDecide === null || presionFinal >= pMinDecide;
    if (!isPresionOk) {
      bloqueante = true;
      tw.push(
        `PRESION_INSUFICIENTE: ${presionFinal.toFixed(2)} m.c.a. < mínimo ${pMinDecide} m.c.a. — DS N°50 Art. 52 d.a`,
      );
    } else if (pMinDecide === null && presionFinal < pMinReferencia) {
      tw.push(
        `VERIFICAR_PRESION_MINIMA: ${presionFinal.toFixed(2)} m.c.a. bajo la referencia de ${pMinReferencia} m.c.a. El Art. 52 d.a deja en blanco la cifra desde la matriz (depende de la NCh 2485): no se declara incumplimiento.`,
      );
    }
    if (presionFinal > P_MAX_MCA) {
      tw.push(
        `VERIFICAR_PRESION_MAXIMA: ${presionFinal.toFixed(2)} m.c.a. sobre la referencia de ${P_MAX_MCA} m.c.a. El RIDAA (Art. 84 l) remite la presión máxima a la NCh 2485 sin fijar cifra: confirmar contra la norma y, si se excede, instalar elementos reguladores de presión. No se declara incumplimiento.`,
      );
    }

    tramoResults.push({
      tramo,
      headLoss: hl,
      presionFinalMca: Number(presionFinal.toFixed(3)),
      isVelocidadOk,
      isPresionOk,
      isValid: !bloqueante,
      warnings: tw,
    });

    presion = presionFinal;
  }

  const isValid =
    tramoResults.every((r) => r.isValid) && globalWarnings.length === 0;
  return {
    method,
    qmpResult,
    medidorJmapMm,
    tramoResults,
    isValid,
    warnings: globalWarnings,
  };
}

// ── Auditoría Alcantarillado (RIDAA Anexo N°6-B y Art. 88) ──────────────────

/**
 * Audita tramos de alcantarillado.
 * UEH vs capacidad del Anexo 6-B (columna de pendiente redondeada hacia abajo)
 * + Manning para velocidad. `tipo` por defecto es PRINCIPAL; usar SECUNDARIA
 * para ramales (la capacidad de un Ø100 pasa de 450 a 180 UEH a 1 %).
 */
export function auditTramosSewer(
  tramos: TramoAlcantarillado[],
): TramoAlcantarilladoResult[] {
  return tramos
    .filter((t) => t.longitudM > 0 && t.uehAcumuladas > 0)
    .map((t) => {
      const warnings: string[] = [];
      const cap = capacidadHorizontalUEH(
        t.diametroMm,
        t.pendientePercent,
        t.tipo ?? "PRINCIPAL",
      );
      const capacidadUEH = cap.capacidadUEH;
      if (cap.motivo) warnings.push(`SIN_DATOS: ${cap.motivo}`);

      const isCapacidadOk = capacidadUEH > 0 && t.uehAcumuladas <= capacidadUEH;
      if (!isCapacidadOk && capacidadUEH > 0) {
        warnings.push(
          `CAPACIDAD_EXCEDIDA: ${t.uehAcumuladas} UEH > capacidad Ø${t.diametroMm}mm@${t.pendientePercent}% (máx: ${capacidadUEH} UEH) — RIDAA Anexo 6-B`,
        );
      }
      if (t.pendientePercent < PEND_MIN_ESPECIAL)
        warnings.push(
          `PENDIENTE_BAJA: ${t.pendientePercent}% < 1% — bajo el mínimo absoluto (RIDAA Art. 88)`,
        );
      else if (t.pendientePercent < PEND_MIN_NORMAL)
        warnings.push(
          `JUSTIFICAR_PENDIENTE: ${t.pendientePercent}% < 3% — sólo admisible en losas o casos especiales justificados (RIDAA Art. 88)`,
        );
      if (t.pendientePercent > PEND_MAX)
        warnings.push(
          `PENDIENTE_ALTA: ${t.pendientePercent}% > ${PEND_MAX}% máximo — RIDAA Art. 88`,
        );

      // Manning (PVC n = 0.009) sección circular llena
      const n = 0.009;
      const dM = t.diametroMm / 1000;
      const S = t.pendientePercent / 100;
      const v =
        S > 0 ? (1 / n) * Math.pow(dM / 4, 2 / 3) * Math.pow(S, 0.5) : 0;

      const isVelocidadOk = v >= V_MIN_SEWER_MS && v <= V_MAX_SEWER_MS;
      if (v > 0 && v < V_MIN_SEWER_MS)
        warnings.push(
          `VEL_AUTOLIMPIEZA: ${v.toFixed(2)} m/s < 0.6 m/s mínimo (riesgo sedimentación) — NCh 2702`,
        );
      if (v > V_MAX_SEWER_MS)
        warnings.push(
          `VEL_EROSION: ${v.toFixed(2)} m/s > 3.0 m/s máximo (riesgo erosión) — NCh 2702`,
        );

      return {
        tramo: t,
        capacidadUEH,
        velocidadEstimadaMs: Number(v.toFixed(3)),
        isCapacidadOk,
        isVelocidadOk,
        isValid: warnings.every((w) => w.startsWith("JUSTIFICAR_")),
        warnings,
      };
    });
}

// ── Cotas Cámaras de Inspección ─────────────────────────────────────────────

/**
 * Algoritmo topográfico para Cámaras de Inspección — RIDAA.
 *   CRE_i  = CRS_{i-1} − L_{i-1} × pend_{i-1}/100
 *   CRS_i  = CRE_i − saltoM   (salto de 2 a 4 cm dentro de la cámara)
 *   Altura = cotaTerreno − CRS
 *
 * direction: 'downstream' (sentido del flujo, desde casa hacia descarga)
 *          | 'upstream'   (reconstrucción desde descarga pública hacia casa)
 */
export function calculateCotasCI(
  camaras: CamaraCI[],
  cotaInicialCRS: number,
  saltoM = 0.02,
  direction: "downstream" | "upstream" = "downstream",
): CamaCIResult[] {
  if (camaras.length === 0) return [];

  const results: CamaCIResult[] = new Array(camaras.length);

  if (direction === "downstream") {
    let crs = cotaInicialCRS;

    for (let i = 0; i < camaras.length; i++) {
      const cam = camaras[i];
      const warnings: string[] = [];
      const cotaRadierEntrada = crs;
      const cotaRadierSalida = crs - saltoM;
      const alturaM = cam.cotaTerreno - cotaRadierSalida;

      if (alturaM < 0.6)
        warnings.push(
          `ALTURA_MINIMA: ${alturaM.toFixed(2)} m < 0.60 m — RIDAA`,
        );
      if (alturaM > 3.5)
        warnings.push(
          `ALTURA_EXCESIVA: ${alturaM.toFixed(2)} m > 3.50 m (revisar trazado).`,
        );
      if (cam.pendientePercent < PEND_MIN_ESPECIAL)
        warnings.push(
          `PENDIENTE_BAJA: ${cam.pendientePercent}% < 1% — RIDAA Art. 88`,
        );
      if (cam.pendientePercent > PEND_MAX)
        warnings.push(
          `PENDIENTE_ALTA: ${cam.pendientePercent}% > ${PEND_MAX}% — RIDAA Art. 88`,
        );
      if (cam.longitudM > distanciaMaxCamarasM(cam.diametroColectorMm))
        warnings.push(
          `DISTANCIA_CAMARAS: ${cam.longitudM} m > ${distanciaMaxCamarasM(cam.diametroColectorMm)} m máximo entre cámaras para Ø${cam.diametroColectorMm} — RIDAA Art. 92`,
        );

      results[i] = {
        camara: cam,
        cotaRadierEntrada: Number(cotaRadierEntrada.toFixed(3)),
        cotaRadierSalida: Number(cotaRadierSalida.toFixed(3)),
        alturaMm: Math.round(alturaM * 1000),
        isValid: warnings.length === 0,
        warnings,
      };

      // CRS siguiente cámara = CRS_actual − descenso del tramo
      crs = cotaRadierSalida - cam.longitudM * (cam.pendientePercent / 100);
    }
  } else {
    // UPSTREAM: reconstrucción desde la descarga pública (cotaInicialCRS)
    let crs = cotaInicialCRS;

    for (let i = camaras.length - 1; i >= 0; i--) {
      const cam = camaras[i];
      const warnings: string[] = [];
      const cotaRadierSalida = crs;
      const cotaRadierEntrada = crs + saltoM;
      const alturaM = cam.cotaTerreno - cotaRadierSalida;

      if (alturaM < 0.6)
        warnings.push(
          `ALTURA_MINIMA: ${alturaM.toFixed(2)} m < 0.60 m — RIDAA`,
        );
      if (alturaM > 3.5)
        warnings.push(`ALTURA_EXCESIVA: ${alturaM.toFixed(2)} m > 3.50 m.`);
      if (cam.pendientePercent < PEND_MIN_ESPECIAL)
        warnings.push(
          `PENDIENTE_BAJA: ${cam.pendientePercent}% < 1% — RIDAA Art. 88`,
        );
      if (cam.pendientePercent > PEND_MAX)
        warnings.push(
          `PENDIENTE_ALTA: ${cam.pendientePercent}% > ${PEND_MAX}% — RIDAA Art. 88`,
        );
      if (cam.longitudM > distanciaMaxCamarasM(cam.diametroColectorMm))
        warnings.push(
          `DISTANCIA_CAMARAS: ${cam.longitudM} m > ${distanciaMaxCamarasM(cam.diametroColectorMm)} m máximo entre cámaras para Ø${cam.diametroColectorMm} — RIDAA Art. 92`,
        );

      results[i] = {
        camara: cam,
        cotaRadierEntrada: Number(cotaRadierEntrada.toFixed(3)),
        cotaRadierSalida: Number(cotaRadierSalida.toFixed(3)),
        alturaMm: Math.round(alturaM * 1000),
        isValid: warnings.length === 0,
        warnings,
      };

      if (i > 0) {
        const prevCam = camaras[i - 1];
        crs =
          cotaRadierEntrada +
          prevCam.longitudM * (prevCam.pendientePercent / 100);
      }
    }
  }

  return results;
}
