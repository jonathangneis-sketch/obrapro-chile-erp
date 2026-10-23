/**
 * MOTOR MECÁNICA DE SUELOS — cálculos de referencia geotécnica.
 *
 * `calcSPT` aplica la normalización de Youd et al. (2001), no una correlación
 * chilena de capacidad portante. `calcAsentamientoPorCapas` aplica la suma por
 * capas de Schmertmann (1970); Es, Iz y los factores C1/C2 deben venir del
 * estudio profesional. Los módulos históricos de Terzaghi y percolación no
 * están contrastados con el texto oficial chileno y no deben presentarse como
 * resultados normativos.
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
  /** Cuenta normalizada (N1)60; null si falta un factor tabulado por la fuente. */
  N1_60: number | null;
  factores: {
    CN: number;
    CE: number;
    CB: number;
    CR: number;
    CS: number;
  } | null;
  estado: "referencia_literatura" | "verificar";
  observaciones: string[];
}

export interface SPTInput {
  N_medido: number;
  esfuerzoVerticalEfectivoKPa: number;
  relacionEnergiaPct: number;
  diametroPerforacionMm: number;
  largoBarrasM: number;
  muestreador: "estandar" | "sin_liners";
  /** Debe declararse para un muestreador sin liners (Youd et al., Tabla 2: 1,1–1,3). */
  factorMuestreador?: number;
}

export interface CapaAsentamientoSchmertmann {
  espesorM: number;
  moduloElasticidadMPa: number;
  /** Factor Iz leído del diagrama de Schmertmann para esta capa. */
  Iz: number;
}

export interface AsentamientoSchmertmannInput {
  presionNetaKPa: number;
  /** Correcciones C1 y C2 calculadas/seleccionadas desde el estudio, sin defaults. */
  C1: number;
  C2: number;
  capas: CapaAsentamientoSchmertmann[];
}

// ── ASENTAMIENTO POR CAPAS — Schmertmann (método de literatura) ───────────────

export interface AsentamientoSchmertmannResult {
  asentamientoMm: number;
  aportesCapasMm: number[];
  estado: "referencia_literatura";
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

  static calcSPT(input: SPTInput): SPTResult {
    const {
      N_medido,
      esfuerzoVerticalEfectivoKPa,
      relacionEnergiaPct,
      diametroPerforacionMm,
      largoBarrasM,
      muestreador,
      factorMuestreador,
    } = input;
    if (
      !Number.isInteger(N_medido) ||
      N_medido < 0 ||
      !Number.isFinite(esfuerzoVerticalEfectivoKPa) ||
      esfuerzoVerticalEfectivoKPa <= 0 ||
      !Number.isFinite(relacionEnergiaPct) ||
      relacionEnergiaPct <= 0 ||
      !Number.isFinite(diametroPerforacionMm) ||
      !Number.isFinite(largoBarrasM) ||
      largoBarrasM <= 0
    ) {
      throw new RangeError(
        "Los datos SPT deben ser positivos y finitos; N medido debe ser entero no negativo.",
      );
    }

    const obs = [
      "Método de literatura para normalizar SPT: Youd et al. (2001), ecuaciones 8–9 y Tabla 2; no determina φ, qu ni tensión admisible.",
    ];
    const CN = Math.min(1.7, Math.sqrt(100 / esfuerzoVerticalEfectivoKPa));
    const CE = relacionEnergiaPct / 60;
    const CB =
      diametroPerforacionMm >= 65 && diametroPerforacionMm <= 115
        ? 1
        : diametroPerforacionMm === 150
          ? 1.05
          : diametroPerforacionMm === 200
            ? 1.15
            : null;
    const CR =
      largoBarrasM < 3
        ? 0.75
        : largoBarrasM < 4
          ? 0.8
          : largoBarrasM < 6
            ? 0.85
            : largoBarrasM < 10
              ? 0.95
              : largoBarrasM <= 30
                ? 1
                : null;
    const CS =
      muestreador === "estandar"
        ? 1
        : factorMuestreador !== undefined &&
            factorMuestreador >= 1.1 &&
            factorMuestreador <= 1.3
          ? factorMuestreador
          : null;

    if (CB === null)
      obs.push(
        `Diámetro de perforación ${diametroPerforacionMm} mm sin factor tabulado en Youd et al. (2001), Tabla 2.`,
      );
    if (CR === null)
      obs.push(
        `Largo de barras ${largoBarrasM} m fuera del rango tabulado en Youd et al. (2001), Tabla 2 (hasta 30 m).`,
      );
    if (CS === null)
      obs.push(
        "Para muestreador sin liners, declara CS dentro del rango 1,1–1,3 de Youd et al. (2001), Tabla 2.",
      );
    if (CB === null || CR === null || CS === null) {
      return {
        N1_60: null,
        factores: null,
        estado: "verificar",
        observaciones: obs,
      };
    }

    const factores = { CN, CE, CB, CR, CS };
    const N1_60 = N_medido * CN * CE * CB * CR * CS;
    return {
      N1_60: Number(N1_60.toFixed(2)),
      factores: Object.fromEntries(
        Object.entries(factores).map(([key, value]) => [
          key,
          Number(value.toFixed(2)),
        ]),
      ) as SPTResult["factores"],
      estado: "referencia_literatura",
      observaciones: obs,
    };
  }

  // ── ASENTAMIENTO POR CAPAS — Schmertmann 1970, método de literatura ───────────

  static calcAsentamientoPorCapas(
    input: AsentamientoSchmertmannInput,
  ): AsentamientoSchmertmannResult {
    const { presionNetaKPa, C1, C2, capas } = input;
    if (!Number.isFinite(presionNetaKPa) || presionNetaKPa <= 0) {
      throw new RangeError("La presión neta debe ser positiva y finita (kPa).");
    }
    if (!Number.isFinite(C1) || C1 <= 0 || !Number.isFinite(C2) || C2 <= 0) {
      throw new RangeError(
        "C1 y C2 deben ser positivos, finitos y declarados desde el método/estudio.",
      );
    }
    if (!Array.isArray(capas) || capas.length === 0) {
      throw new RangeError("Declara al menos una capa de suelo.");
    }

    const aportesM = capas.map((capa, indice) => {
      if (
        !Number.isFinite(capa.espesorM) ||
        capa.espesorM <= 0 ||
        !Number.isFinite(capa.moduloElasticidadMPa) ||
        capa.moduloElasticidadMPa <= 0 ||
        !Number.isFinite(capa.Iz) ||
        capa.Iz < 0
      ) {
        throw new RangeError(
          `Los datos de la capa ${indice + 1} deben ser finitos; espesor y Es positivos e Iz no negativo.`,
        );
      }
      const EsKPa = capa.moduloElasticidadMPa * 1000;
      return (C1 * C2 * presionNetaKPa * capa.Iz * capa.espesorM) / EsKPa;
    });
    const aportesCapasMm = aportesM.map((aporteM) =>
      Number((aporteM * 1000).toFixed(2)),
    );
    const asentamientoMm = Number(
      (aportesM.reduce((total, aporte) => total + aporte, 0) * 1000).toFixed(2),
    );

    return {
      asentamientoMm,
      aportesCapasMm,
      estado: "referencia_literatura",
      observaciones: [
        "Método de literatura: Schmertmann (1970), ASCE, ecuación de asentamiento por integración de Iz·Δz/Es. C1, C2, Iz y Es deben venir del estudio geotécnico y verificarse por el profesional responsable.",
        "No se compara con un límite admisible: el resultado es una estimación de referencia, no una verificación normativa chilena.",
      ],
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
