/**
 * MOTOR MECÁNICA DE SUELOS — Pre-dimensionamiento Geotécnico
 * NCh 1508 (Mecánica de Suelos) / NCh 2369 (Fundaciones) / DS N°61
 * Módulos: USCS, Terzaghi, SPT, asentamiento, percolación
 */

// ── CLASIFICACIÓN USCS ─────────────────────────────────────────────────────────

export interface USCSInput {
  liquidLimit: number; // LL (%)
  plasticLimit: number; // LP (%)
  finePct: number; // % finos pasando malla N°200
  d10Mm?: number; // D10 (mm) — para gravas/arenas
  d30Mm?: number; // D30 (mm)
  d60Mm?: number; // D60 (mm)
}

export interface USCSResult {
  symbol: string; // GW, GP, GM, GC, SW, SP, SM, SC, ML, CL, etc.
  description: string;
  PI: number;
  Cu?: number; // Coeficiente de uniformidad
  Cc?: number; // Coeficiente de curvatura
  observations: string[];
}

// ── CAPACIDAD PORTANTE — Terzaghi ────────────────────────────────────────────

export interface TerzaghiInput {
  c: number; // Cohesión (kN/m²)
  phi: number; // Ángulo fricción (grados)
  gamma: number; // Peso volumétrico suelo (kN/m³)
  Df: number; // Profundidad fundación (m)
  B: number; // Ancho zapata (m)
  tipo: "corrida" | "cuadrada" | "circular";
  nivelFreatico?: number; // m desde superficie (0 = en superficie)
}

export interface TerzaghiResult {
  Nc: number;
  Nq: number;
  Ngamma: number;
  qUltKNm2: number;
  qAdmKNm2: number; // qUlt / FS (FS=3.0)
  observaciones: string[];
}

// ── SPT — Correlaciones ───────────────────────────────────────────────────────

export interface SPTResult {
  N_corregido: number; // N1(60)
  phi_grados?: number; // Solo para arenas
  qu_kPa?: number; // Resistencia compresión simple (arcillas)
  clasificacion: string;
  capacidadPortante_kNm2: number;
  observaciones: string[];
}

// ── ASENTAMIENTO ELÁSTICO ─────────────────────────────────────────────────────

export interface AsentamientoResult {
  deltasMm: number;
  deltaMaxPermMm: number;
  cumple: boolean;
  observaciones: string[];
}

// ── PERCOLACIÓN ───────────────────────────────────────────────────────────────

export interface PercolacionResult {
  tiempoMin: number;
  coefAbsorcion: number; // L/m²/día
  areaDrenM2: number;
  observaciones: string[];
}

export class SoilMechanicsEngine {
  // ── CLASIFICACIÓN USCS ────────────────────────────────────────────────────────

  static clasificarUSCS(input: USCSInput): USCSResult {
    const {
      liquidLimit: LL,
      plasticLimit: LP,
      finePct,
      d10Mm,
      d30Mm,
      d60Mm,
    } = input;
    const PI = LL - LP;
    const obs: string[] = [];

    let Cu: number | undefined, Cc: number | undefined;
    if (d10Mm && d30Mm && d60Mm && d10Mm > 0) {
      Cu = d60Mm / d10Mm;
      Cc = (d30Mm * d30Mm) / (d10Mm * d60Mm);
    }

    let symbol = "?";
    let description = "";

    if (finePct < 50) {
      // Material grueso
      if (finePct < 5) {
        if (d60Mm && d10Mm && Cu !== undefined && Cc !== undefined) {
          if (Cu >= 4 && Cc >= 1 && Cc <= 3) {
            symbol = "GW";
            description = "Grava bien gradada";
          } else {
            symbol = "GP";
            description = "Grava mal gradada";
          }
          if (d60Mm > 4.75) {
            symbol = symbol; // ya es grava
          } else {
            symbol = symbol === "GW" ? "SW" : "SP";
            description =
              symbol === "SW" ? "Arena bien gradada" : "Arena mal gradada";
          }
        } else {
          symbol = "G/S";
          description = "Grava o Arena (sin granulometría completa)";
        }
      } else if (finePct <= 12) {
        symbol = finePct < 8 ? "GM/SM" : "GC/SC";
        description = "Material transicional con finos";
      } else {
        if (PI < 4 || (PI < 7 && LL < 50)) {
          symbol = finePct > 50 ? "ML" : "GM";
          description =
            symbol === "GM" ? "Grava limosa" : "Limo de baja plasticidad";
        } else {
          symbol = finePct > 50 ? "CL" : "GC";
          description =
            symbol === "GC" ? "Grava arcillosa" : "Arcilla de baja plasticidad";
        }
      }
    } else {
      // Material fino
      if (LL < 50) {
        // Baja plasticidad
        if (PI < 4) {
          symbol = "ML";
          description = "Limo de baja plasticidad";
        } else if (PI >= 4 && PI <= 7 && LL >= 25) {
          symbol = "ML/CL";
          description = "Límite ML/CL";
        } else {
          symbol = "CL";
          description = "Arcilla de baja plasticidad";
        }
      } else {
        // Alta plasticidad
        if (PI < 0.73 * (LL - 20)) {
          symbol = "MH";
          description = "Limo de alta plasticidad";
        } else {
          symbol = "CH";
          description = "Arcilla de alta plasticidad";
        }
      }
    }

    if (PI < 0) obs.push("IP negativo — verificar ensayos Atterberg");
    if (LL > 80) obs.push("LL > 80% — suelo altamente compresible");

    return { symbol, description, PI, Cu, Cc, observations: obs };
  }

  // ── CAPACIDAD PORTANTE DE TERZAGHI ─────────────────────────────────────────

  static calcTerzaghi(input: TerzaghiInput): TerzaghiResult {
    const { c, phi, gamma, Df, B, tipo, nivelFreatico } = input;
    const obs: string[] = [];
    const phiRad = (phi * Math.PI) / 180;

    // Factores de capacidad portante Terzaghi
    const Nq =
      Math.exp(Math.PI * Math.tan(phiRad)) *
      Math.pow(Math.tan(Math.PI / 4 + phiRad / 2), 2);
    const Nc = phi > 0 ? (Nq - 1) / Math.tan(phiRad) : 5.14;
    const Ngamma = Math.max(0, 2 * (Nq + 1) * Math.tan(phiRad));

    // Corrección por nivel freático
    let gammaPrima = gamma;
    let gammaQ = gamma;
    if (nivelFreatico !== undefined && nivelFreatico < Df) {
      gammaPrima = gamma - 9.81; // γ' ≈ γ_sat - γ_agua
      obs.push(
        `NF a ${nivelFreatico}m < Df=${Df}m — γ' = ${gammaPrima.toFixed(1)} kN/m³ aplicado`,
      );
    }
    if (nivelFreatico !== undefined && nivelFreatico < Df + B) {
      gammaQ = gamma - 9.81;
    }

    let qUlt: number;
    switch (tipo) {
      case "corrida":
        qUlt = c * Nc + gammaQ * Df * Nq + 0.5 * gammaPrima * B * Ngamma;
        break;
      case "cuadrada":
        qUlt = 1.3 * c * Nc + gammaQ * Df * Nq + 0.4 * gammaPrima * B * Ngamma;
        break;
      case "circular":
        qUlt = 1.3 * c * Nc + gammaQ * Df * Nq + 0.3 * gammaPrima * B * Ngamma;
        break;
      default:
        qUlt = c * Nc + gammaQ * Df * Nq + 0.5 * gammaPrima * B * Ngamma;
    }

    const FS = 3.0;
    const qAdm = qUlt / FS;

    if (phi < 5 && c < 10)
      obs.push("Suelo muy débil — verificar ensayos in-situ (SPT/CPT)");
    if (qAdm < 50)
      obs.push(
        "Capacidad portante admisible < 50 kN/m² — considerar mejoramiento de suelo",
      );
    obs.push(`FS = ${FS} (valor típico fundaciones superficiales — NCh 2369)`);

    return {
      Nc: Number(Nc.toFixed(2)),
      Nq: Number(Nq.toFixed(2)),
      Ngamma: Number(Ngamma.toFixed(2)),
      qUltKNm2: Number(qUlt.toFixed(1)),
      qAdmKNm2: Number(qAdm.toFixed(1)),
      observaciones: obs,
    };
  }

  // ── CORRELACIONES SPT ───────────────────────────────────────────────────────

  static calcSPT(
    N_campo: number,
    tipoSuelo: "arena" | "arcilla",
    profundidadM: number,
    gamma: number,
  ): SPTResult {
    const obs: string[] = [];

    // Corrección por energía y confinamiento: N1(60) (simplificado)
    const sigma_v = gamma * profundidadM;
    const CN = sigma_v > 0 ? Math.min(2.0, Math.sqrt(100 / sigma_v)) : 1.0;
    const N_corr = Math.round(N_campo * CN);

    let phi_grados: number | undefined;
    let qu_kPa: number | undefined;
    let clasificacion = "";
    let qAdm_kNm2 = 0;

    if (tipoSuelo === "arena") {
      // Correlación Peck et al. φ vs N
      if (N_corr < 4) {
        phi_grados = 25;
        clasificacion = "Arena muy suelta";
        qAdm_kNm2 = 30;
      } else if (N_corr < 10) {
        phi_grados = 28;
        clasificacion = "Arena suelta";
        qAdm_kNm2 = 75;
      } else if (N_corr < 30) {
        phi_grados = 33;
        clasificacion = "Arena media";
        qAdm_kNm2 = 150;
      } else if (N_corr < 50) {
        phi_grados = 38;
        clasificacion = "Arena densa";
        qAdm_kNm2 = 250;
      } else {
        phi_grados = 42;
        clasificacion = "Arena muy densa";
        qAdm_kNm2 = 400;
      }
      obs.push(`φ ≈ ${phi_grados}° (correlación Peck et al. — referencia)`);
    } else {
      // Correlación Terzaghi & Peck qu vs N (arcillas)
      if (N_corr < 2) {
        qu_kPa = 25;
        clasificacion = "Arcilla muy blanda";
        qAdm_kNm2 = 25;
      } else if (N_corr < 4) {
        qu_kPa = 50;
        clasificacion = "Arcilla blanda";
        qAdm_kNm2 = 50;
      } else if (N_corr < 8) {
        qu_kPa = 100;
        clasificacion = "Arcilla media";
        qAdm_kNm2 = 100;
      } else if (N_corr < 15) {
        qu_kPa = 200;
        clasificacion = "Arcilla firme";
        qAdm_kNm2 = 200;
      } else if (N_corr < 30) {
        qu_kPa = 400;
        clasificacion = "Arcilla rígida";
        qAdm_kNm2 = 300;
      } else {
        qu_kPa = 800;
        clasificacion = "Arcilla muy rígida";
        qAdm_kNm2 = 400;
      }
      obs.push(`qu ≈ ${qu_kPa} kPa (correlación Terzaghi & Peck — referencia)`);
    }

    obs.push(
      "Correlaciones empíricas — requieren validación con ensayos de laboratorio",
    );
    obs.push(
      `N_campo = ${N_campo} | CN = ${CN.toFixed(2)} | N1(60) = ${N_corr}`,
    );

    return {
      N_corregido: N_corr,
      phi_grados,
      qu_kPa,
      clasificacion,
      capacidadPortante_kNm2: qAdm_kNm2,
      observaciones: obs,
    };
  }

  // ── ASENTAMIENTO ELÁSTICO (simplificado) ─────────────────────────────────────

  static calcAsentamiento(
    qKNm2: number,
    BM: number,
    nuPoissonRatio: number,
    EMpa: number,
    Iz: number = 0.5,
  ): AsentamientoResult {
    const obs: string[] = [];
    // Asentamiento elástico inmediato (teoría de elasticidad, Poulos & Davis /
    // Das "Principles of Foundation Engineering"): δ = q·B·(1-ν²)/E·Iz
    // Nota: esto NO es el método de Schmertmann (que usa un factor de influencia
    // de deformación por capas, Iz variable con la profundidad) — corregida
    // una atribución incorrecta de una revisión anterior de este archivo.
    const E_kNm2 = EMpa * 1000;
    const deltaM = ((qKNm2 * BM * (1 - nuPoissonRatio ** 2)) / E_kNm2) * Iz;
    const deltaMm = deltaM * 1000;
    // Límite asentamiento diferencial recomendado: 25mm (edificios convencionales)
    const deltaMaxMm = 25;
    const cumple = deltaMm <= deltaMaxMm;

    if (!cumple)
      obs.push(
        `Asentamiento ${deltaMm.toFixed(1)}mm > ${deltaMaxMm}mm — Aumentar rigidez o reducir carga`,
      );
    obs.push(
      "Fórmula simplificada — Para suelos estratificados usar método de capas (NCh 1508)",
    );

    return {
      deltasMm: Number(deltaMm.toFixed(1)),
      deltaMaxPermMm: deltaMaxMm,
      cumple,
      observaciones: obs,
    };
  }

  // ── PERCOLACIÓN (ensayo de suelo para drenes) ─────────────────────────────────

  static calcPercolacion(
    tiempoMin: number,
    areaUsadaM2?: number,
  ): PercolacionResult {
    const obs: string[] = [];
    // Tabla de absorción interpolada (misma de sewer.ts — DS MOP N°70)
    const tabla = [
      { t: 1, r: 120 },
      { t: 2, r: 95 },
      { t: 5, r: 70 },
      { t: 10, r: 50 },
      { t: 30, r: 25 },
      { t: 60, r: 15 },
    ];

    let coefAbsorcion = 15;
    if (tiempoMin <= tabla[0].t) coefAbsorcion = tabla[0].r;
    else if (tiempoMin >= tabla[tabla.length - 1].t)
      coefAbsorcion = tiempoMin > 60 ? 0 : 15;
    else {
      for (let i = 0; i < tabla.length - 1; i++) {
        if (tiempoMin >= tabla[i].t && tiempoMin <= tabla[i + 1].t) {
          coefAbsorcion =
            tabla[i].r +
            ((tiempoMin - tabla[i].t) / (tabla[i + 1].t - tabla[i].t)) *
              (tabla[i + 1].r - tabla[i].r);
          break;
        }
      }
    }

    if (tiempoMin > 60) {
      obs.push("Suelo no apto para sistema dren — tiempo percolación > 60 min");
      coefAbsorcion = 0;
    }

    // Área de drene requerida (para vivienda 4 pers, 600 L/día estimado)
    const caudalDiarioL = 600; // L/día estimado referencia
    const areaDrenM2 = coefAbsorcion > 0 ? caudalDiarioL / coefAbsorcion : 0;

    if (areaUsadaM2 && areaDrenM2 > 0 && areaUsadaM2 < areaDrenM2) {
      obs.push(
        `Área dren disponible (${areaUsadaM2.toFixed(1)} m²) < requerida (${areaDrenM2.toFixed(1)} m²)`,
      );
    }

    return {
      tiempoMin,
      coefAbsorcion: Number(coefAbsorcion.toFixed(1)),
      areaDrenM2: Number(areaDrenM2.toFixed(1)),
      observaciones: obs,
    };
  }
}
