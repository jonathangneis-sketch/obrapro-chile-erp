/**
 * MOTOR ESTRUCTURAL — Pre-dimensionamiento de Referencia
 * NCh 430 (Hormigón) / NCh 427 (Acero) / NCh 433 (Diseño sísmico) / DS N°61 (Sismo)
 *
 * ⚠️ AVISO LEGAL: Este motor entrega valores de PRE-DIMENSIONAMIENTO orientativo.
 * El proyecto ejecutivo requiere firma de Ingeniero Civil Estructural habilitado.
 * Ref: DS N°10/2018 + Ley General de Urbanismo y Construcciones Art. 17.
 */

export interface LosaResult {
  espesorMinMm: number; // e_mín = L/30 (NCh 430)
  flechaMaxMm: number; // L/250
  momentoKNm: number; // M = w·L²/8
  cortanteKN: number; // V = w·L/2
  cumpleFlechaMin: boolean;
  observaciones: string[];
}

export interface VigaResult {
  alturaMinMm: number; // h_mín = L/12
  baseRecomMm: number; // b = h/2
  momentoKNm: number;
  cortanteKN: number;
  armaduraPositiva_cm2: number;
  armaduraNeg_cm2: number;
  observaciones: string[];
}

export interface PilarResult {
  cargaKN: number;
  esbeltez: number; // λ = L_ef / r
  cargaCriticaEulerKN: number;
  pAreaMinCm2: number; // Área mínima hormigón
  cumpleEsbeltez: boolean; // λ ≤ 22 (NCh 430)
  observaciones: string[];
}

export interface ZapataResult {
  areaMinM2: number; // A = P / σ_adm
  ladoMm: number; // zapata cuadrada
  alturaMinMm: number; // h ≥ lado/2 aprox.
  observaciones: string[];
}

export interface SismoResult {
  zona: string;
  Z: number; // Factor de zona
  I: number; // Factor de importancia
  C: number; // Coeficiente sísmico
  fuerzaBasalKN: number; // F = Z·I·C·P simplificado
  observaciones: string[];
}

// Zonas sísmicas por región — DS N°61 / NCh 433
const ZONAS_SISMICAS: Record<string, { zona: string; Z: number }> = {
  "Arica y Parinacota": { zona: "Z3", Z: 0.4 },
  Tarapacá: { zona: "Z3", Z: 0.4 },
  Antofagasta: { zona: "Z3", Z: 0.4 },
  Atacama: { zona: "Z2", Z: 0.3 },
  Coquimbo: { zona: "Z2", Z: 0.3 },
  Valparaíso: { zona: "Z2", Z: 0.3 },
  Metropolitana: { zona: "Z2", Z: 0.3 },
  "O'Higgins": { zona: "Z2", Z: 0.3 },
  Maule: { zona: "Z2", Z: 0.3 },
  Ñuble: { zona: "Z2", Z: 0.3 },
  Biobío: { zona: "Z2", Z: 0.3 },
  "La Araucanía": { zona: "Z1", Z: 0.2 },
  "Los Ríos": { zona: "Z1", Z: 0.2 },
  "Los Lagos": { zona: "Z1", Z: 0.2 },
  Aysén: { zona: "Z1", Z: 0.2 },
  Magallanes: { zona: "Z1", Z: 0.2 },
};

// Factor de importancia — NCh 433 Tabla 5.1
const IMPORTANCIA: Record<string, number> = {
  "Uso Normal (I=1.0)": 1.0,
  "Uso Especial (I=1.2)": 1.2,
  "Infraestructura (I=1.5)": 1.5,
};

// fc' = 25 MPa = 2500 tf/m² (hormigón G25 NCh 170)
// fy = 420 MPa (acero A630-420H)
const FC_MPA = 25;
const FY_MPA = 420;
const E_ACERO_MPA = 200000;
const E_HORMIGON_MPA = 4700 * Math.sqrt(FC_MPA); // ≈ 23500 MPa

export class StructuralEngine {
  // ── LOSA MACIZA ─────────────────────────────────────────────────────────────

  static calcLosa(luceM: number, wKNm2: number): LosaResult {
    const obs: string[] = [];
    // Espesor mínimo NCh 430 Art. 9.5: e ≥ L/30 (con doble armadura)
    const espesorMinMm = Math.ceil((luceM / 30) * 1000);
    // Flecha máxima L/250
    const flechaMaxMm = (luceM / 250) * 1000;
    // Momento máximo losa apoyada: M = w·L²/8
    const momentoKNm = (wKNm2 * luceM * luceM) / 8;
    // Cortante máximo: V = w·L/2
    const cortanteKN = (wKNm2 * luceM) / 2;

    if (espesorMinMm < 100)
      obs.push("Espesor mínimo absoluto 100mm — NCh 430 Art. 9.5.1");
    if (wKNm2 > 10)
      obs.push("Sobrecarga alta. Verificar continuidad y armadura negativa.");

    // Verificación flecha elástica simplificada (EI)
    const h = espesorMinMm / 1000;
    const I = (1 * h * h * h) / 12; // m4/m ancho
    const EI = E_HORMIGON_MPA * 1000 * I; // kN·m²
    const flechaElasticaMm =
      ((5 * wKNm2 * Math.pow(luceM, 4)) / (384 * EI)) * 1000;
    const cumpleFlechaMin = flechaElasticaMm <= flechaMaxMm;
    if (!cumpleFlechaMin)
      obs.push(
        `Flecha elástica ${flechaElasticaMm.toFixed(1)}mm > ${flechaMaxMm.toFixed(1)}mm. Aumentar espesor.`,
      );

    return {
      espesorMinMm,
      flechaMaxMm,
      momentoKNm: Number(momentoKNm.toFixed(2)),
      cortanteKN: Number(cortanteKN.toFixed(2)),
      cumpleFlechaMin,
      observaciones: obs,
    };
  }

  // ── VIGA RECTANGULAR ────────────────────────────────────────────────────────

  static calcViga(luceM: number, wKNm: number): VigaResult {
    const obs: string[] = [];
    // Altura mínima NCh 430: h ≥ L/12
    const alturaMinMm = Math.ceil((luceM / 12) * 1000);
    const baseRecomMm = Math.ceil(alturaMinMm / 2);
    const h = alturaMinMm / 1000;
    const b = baseRecomMm / 1000;
    const d = h - 0.06; // altura útil (recubrimiento 60mm)

    const momentoKNm = (wKNm * luceM * luceM) / 8;
    const cortanteKN = (wKNm * luceM) / 2;

    // Armadura longitudinal positiva simplificada: As = M / (0.9·d·fy)
    const AsMm2 = (momentoKNm * 1e6) / (0.9 * d * 1000 * FY_MPA);
    // NCh 430: ρ_mín = 0.18%
    const AsMinMm2 = 0.0018 * b * 1000 * d * 1000;
    const AsReqMm2 = Math.max(AsMm2, AsMinMm2);
    const AsNegMm2 = AsReqMm2 * 0.5; // apoyo negativo ≈ 50% (simplificado)

    if (alturaMinMm < 200) obs.push("Altura mínima práctica 200mm");
    if (b < 200) obs.push("Ancho mínimo práctico 200mm");
    obs.push(
      `ρ = ${((AsReqMm2 / (b * 1000 * d * 1000)) * 100).toFixed(3)}% — Verificar ρ_máx = 2.0% (NCh 430)`,
    );

    return {
      alturaMinMm,
      baseRecomMm,
      momentoKNm: Number(momentoKNm.toFixed(2)),
      cortanteKN: Number(cortanteKN.toFixed(2)),
      armaduraPositiva_cm2: Number((AsReqMm2 / 100).toFixed(2)),
      armaduraNeg_cm2: Number((AsNegMm2 / 100).toFixed(2)),
      observaciones: obs,
    };
  }

  // ── PILAR ────────────────────────────────────────────────────────────────────

  static calcPilar(
    largoCm: number,
    anchoCm: number,
    altoM: number,
    PkN: number,
  ): PilarResult {
    const obs: string[] = [];
    const b = largoCm / 100; // m
    const h = anchoCm / 100;
    const A = b * h; // m²
    const I_min = Math.min(b * h * h * h, h * b * b * b) / 12;
    const r = Math.sqrt(I_min / A); // radio de giro (m)
    const Lef = altoM * 0.7; // longitud efectiva empotrado-articulado
    const esbeltez = Lef / r;

    // Carga crítica Euler: P_cr = π²·E·I / L_ef²
    const EI = E_HORMIGON_MPA * 1000 * I_min; // kN·m²
    const PCrKN = (Math.PI ** 2 * EI) / Lef ** 2;

    // Área mínima hormigón — NCh 430 Art. 21
    const pAreaMinCm2 = A * 10000 * 0.01; // 1% Ag mínimo acero

    const cumpleEsbeltez = esbeltez <= 22;
    if (!cumpleEsbeltez)
      obs.push(
        `Esbeltez λ = ${esbeltez.toFixed(1)} > 22 — Considerar pandeo (NCh 430 Art. 21)`,
      );
    if (PkN > PCrKN)
      obs.push(
        `P (${PkN} kN) > P_cr Euler (${PCrKN.toFixed(0)} kN) — Pandeo crítico`,
      );
    if (PkN / (A * 1e4) > 0.4 * FC_MPA)
      obs.push("Tensión axial > 0.40·fc' — Aumentar sección");
    obs.push(
      `Acero longit. ≥ ${pAreaMinCm2.toFixed(1)} cm² (1% Ag mín.) | ρ_máx = 2.0% = ${(A * 10000 * 0.02).toFixed(1)} cm²`,
    );

    return {
      cargaKN: PkN,
      esbeltez: Number(esbeltez.toFixed(1)),
      cargaCriticaEulerKN: Number(PCrKN.toFixed(0)),
      pAreaMinCm2: Number(pAreaMinCm2.toFixed(1)),
      cumpleEsbeltez,
      observaciones: obs,
    };
  }

  // ── ZAPATA AISLADA ───────────────────────────────────────────────────────────

  static calcZapata(PkN: number, sigmaAdmKNm2: number): ZapataResult {
    const obs: string[] = [];
    // A_mín = P / σ_adm
    const areaMinM2 = PkN / sigmaAdmKNm2;
    const ladoMm = Math.ceil(Math.sqrt(areaMinM2) * 1000);
    const alturaMinMm = Math.ceil(ladoMm * 0.4); // h ≥ 40% del lado

    if (alturaMinMm < 300)
      obs.push("Altura mínima zapata 300mm — NCh 2369 Art. 6");
    if (sigmaAdmKNm2 < 50)
      obs.push("Capacidad portante muy baja. Verificar estudio de suelos.");
    obs.push(
      `Revisar punzonamiento en interfaz pilar-zapata (NCh 430 Art. 15)`,
    );

    return {
      areaMinM2: Number(areaMinM2.toFixed(3)),
      ladoMm: ladoMm,
      alturaMinMm: alturaMinMm,
      observaciones: obs,
    };
  }

  // ── FUERZA SÍSMICA BASAL (simplificada) ────────────────────────────────────

  static calcSismo(
    region: string,
    usoEdificio: string,
    pesoKN: number,
  ): SismoResult {
    const obs: string[] = [];
    const { zona, Z } = ZONAS_SISMICAS[region] ?? { zona: "Z2", Z: 0.3 };
    const I = IMPORTANCIA[usoEdificio] ?? 1.0;
    // Coeficiente sísmico base simplificado — NCh 433 (suelo tipo II)
    const C = 0.25; // C typical para T = 0.3–0.5s
    const fuerzaBasalKN = Z * I * C * pesoKN;

    obs.push(
      "Fuerza basal simplificada — Para proyecto ejecutivo usar método dinámico (NCh 433)",
    );
    obs.push(
      `F_basal = Z×I×C×P = ${Z}×${I}×${C}×${pesoKN} = ${fuerzaBasalKN.toFixed(1)} kN`,
    );
    obs.push(
      "Distribuir fuerza basal por altura según distribución parabólica NCh 433",
    );

    return {
      zona,
      Z,
      I,
      C,
      fuerzaBasalKN: Number(fuerzaBasalKN.toFixed(1)),
      observaciones: obs,
    };
  }

  // ── VERIFICACIÓN ARMADURA ────────────────────────────────────────────────────

  static verificarArmadura(
    asCm2: number,
    bCm: number,
    dCm: number,
  ): { rho: number; cumpleMin: boolean; cumpleMax: boolean; mensaje: string } {
    const rho = asCm2 / (bCm * dCm);
    const rhoMin = 0.0018; // NCh 430 Art. 10.5.2
    const rhoMax = 0.02; // NCh 430
    return {
      rho,
      cumpleMin: rho >= rhoMin,
      cumpleMax: rho <= rhoMax,
      mensaje: `ρ = ${(rho * 100).toFixed(3)}% | Mín: ${(rhoMin * 100).toFixed(2)}% | Máx: ${(rhoMax * 100).toFixed(2)}%`,
    };
  }

  static getZonasSismicas() {
    return Object.keys(ZONAS_SISMICAS);
  }
  static getUsoEdificios() {
    return Object.keys(IMPORTANCIA);
  }
}
