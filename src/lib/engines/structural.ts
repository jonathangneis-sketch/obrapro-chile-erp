/**
 * MOTOR ESTRUCTURAL — Predimensionamiento de elementos de hormigón armado
 *
 * Base de cálculo: ACI 318 (que NCh 430 adopta con las modificaciones del
 * DS N°60/2011 del MINVU). Los límites y fórmulas son los generales de ACI 318;
 * antes de emitir planos hay que confrontarlos con la edición vigente de NCh 430
 * y sus enmiendas, y con el análisis sísmico (NCh 433 + DS N°61/2011).
 *
 * ⚠️ AVISO LEGAL: entrega valores de PREDIMENSIONAMIENTO. El proyecto ejecutivo
 * requiere firma de Ingeniero Civil Estructural (Ley General de Urbanismo y
 * Construcciones, art. 17).
 *
 * Reescrito 2026-10-23. La versión anterior:
 *  - dimensionaba con cargas de servicio (sin mayorar) y sin peso propio;
 *  - usaba espesor de losa L/30 (menor que el mínimo ACI de L/20 para losas
 *    simplemente apoyadas) y una cuantía mínima de 0,18 % (que es la de
 *    retracción y temperatura, no la de flexión de vigas);
 *  - estimaba el momento negativo como «50 % del positivo»;
 *  - calculaba la carga crítica con la rigidez bruta (Ec·Ig);
 *  - calculaba la zapata sin peso propio ni verificación de corte/punzonamiento;
 *  - traía una fuerza sísmica basal con la forma Z·I·C·P y C fijo, que no es la
 *    de NCh 433, y una zonificación por región en vez de por comuna. Se retiró:
 *    el análisis sísmico vive en `motor-nch433-2026.ts`, única fuente.
 *
 * Unidades: kN, m para cargas y luces; mm, MPa en las verificaciones de sección.
 * Toda suposición se declara en `observaciones`; nunca se calla.
 */

// ── Tipos públicos ───────────────────────────────────────────────────────────

export type ApoyoElemento = "simple" | "extremo" | "interior" | "voladizo";

export interface OpcionesMateriales {
  /** f'c del hormigón en MPa (default 25, grado G25 de NCh 170). */
  fcMPa?: number;
  /** fy del acero en MPa (default 420, A630-420H). */
  fyMPa?: number;
}

export interface OpcionesCargas {
  /**
   * Parte de `w` que es sobrecarga de uso (viva). El resto es permanente.
   * Si no se informa se supone 30 % viva / 70 % permanente y se declara.
   */
  cargaVivaKNm2?: number;
}

export interface OpcionesLosa extends OpcionesMateriales, OpcionesCargas {
  /** Condición de apoyo de la losa unidireccional (default simplemente apoyada). */
  apoyo?: ApoyoElemento;
  /** Recubrimiento al borde de la barra, mm (default 20, losa interior). */
  recubrimientoMm?: number;
  /** El elemento soporta tabiques u otros elementos sensibles a la flecha (default sí). */
  elementosSensibles?: boolean;
}

export interface OpcionesViga extends OpcionesMateriales {
  apoyo?: ApoyoElemento;
  /** Parte de `w` (kN/m) que es sobrecarga de uso. Default 30 %. */
  cargaVivaKNm?: number;
  elementosSensibles?: boolean;
  /** Recubrimiento al estribo, mm (default 40). */
  recubrimientoMm?: number;
}

export interface OpcionesPilar extends OpcionesMateriales {
  /** `true` si P ya es carga última mayorada; por defecto P es de servicio y se mayora ×1,4. */
  cargaEsUltima?: boolean;
  /** Factor de longitud efectiva k (default 1,0, conservador si no se ha hecho análisis). */
  k?: number;
  /** Fracción de la carga que es permanente, para la rigidez efectiva (default 0,6). */
  betaDns?: number;
}

export interface OpcionesZapata extends OpcionesMateriales {
  /** Lado de la columna, mm (default 300). */
  columnaMm?: number;
  /** Peso propio de la zapata y relleno como % de P (default 10 %). */
  pesoPropioPct?: number;
  /** `true` si P ya es carga última (la tensión de suelo se calcula con P/1,4). */
  cargaEsUltima?: boolean;
}

export interface LosaResult {
  /** Espesor adoptado: el menor, múltiplo de 10 mm, que cumple flexión, corte y flecha. */
  espesorMinMm: number;
  /** Espesor mínimo de tabla ACI 7.3.1.1 (referencia). */
  espesorTablaMm: number;
  /** Límite de flecha usado en la verificación a largo plazo (mm). */
  flechaMaxMm: number;
  flechaCalculadaMm: number;
  /** Momento último positivo por metro de ancho (kN·m/m). */
  momentoKNm: number;
  momentoNegativoKNm: number;
  /** Cortante último por metro de ancho (kN/m). */
  cortanteKN: number;
  phiVcKN: number;
  pesoPropioKNm2: number;
  cargaUltimaKNm2: number;
  armaduraPositiva_cm2m: number;
  armaduraNegativa_cm2m: number;
  cumpleFlechaMin: boolean;
  cumpleCorte: boolean;
  cumpleFlexion: boolean;
  observaciones: string[];
}

export interface VigaResult {
  /** Altura adoptada (mm). */
  alturaMinMm: number;
  alturaTablaMm: number;
  baseRecomMm: number;
  momentoKNm: number;
  momentoNegativoKNm: number;
  cortanteKN: number;
  phiVcKN: number;
  armaduraPositiva_cm2: number;
  armaduraNeg_cm2: number;
  /** Av/s requerido (mm²/m) con estribos; 0 si basta el mínimo. */
  estribosAvPorSmm2m: number;
  /** Separación de estribos φ10 de 2 ramas (mm), considerando el máximo normativo. */
  separacionEstribosMm: number;
  pesoPropioKNm: number;
  cargaUltimaKNm: number;
  flechaCalculadaMm: number;
  flechaMaxMm: number;
  cumpleFlexion: boolean;
  cumpleCorte: boolean;
  cumpleFlecha: boolean;
  observaciones: string[];
}

export interface PilarResult {
  cargaKN: number;
  cargaUltimaKN: number;
  esbeltez: number;
  /** Carga crítica de pandeo con rigidez efectiva 0,4·Ec·Ig/(1+βdns). */
  cargaCriticaEulerKN: number;
  /** Área de acero longitudinal requerida (≥ 1 % Ag), cm². */
  pAreaMinCm2: number;
  cuantia: number;
  cumpleEsbeltez: boolean;
  cumpleResistencia: boolean;
  observaciones: string[];
}

export interface ZapataResult {
  areaMinM2: number;
  ladoMm: number;
  /** Altura total adoptada (d + recubrimiento de 75 mm + media barra). */
  alturaMinMm: number;
  dUtilMm: number;
  presionSueloKNm2: number;
  presionUltimaKNm2: number;
  /** Armadura por dirección, cm² totales en el ancho de la zapata. */
  armaduraPorDireccion_cm2: number;
  cumpleCorte: boolean;
  cumplePunzonamiento: boolean;
  observaciones: string[];
}

// ── Constantes (cada una con su origen) ──────────────────────────────────────

const FC_DEFECTO_MPA = 25; // hormigón G25, NCh 170
const FY_DEFECTO_MPA = 420; // acero A630-420H
const E_ACERO_MPA = 200_000;
/** Peso del hormigón armado, kN/m³ (≈ 2.500 kg/m³, NCh 1537). */
const PESO_HORMIGON_KNM3 = 24.5;
/** Fracción viva supuesta cuando el usuario no la informa. */
const FRACCION_VIVA_DEFECTO = 0.3;
/** Factores de resistencia ACI 318 cap. 21: flexión controlada por tracción, corte, compresión con estribos. */
const PHI_FLEXION = 0.9;
const PHI_CORTE = 0.75;
const PHI_COMPRESION_ESTRIBOS = 0.65;
/** Límite de c/d para sección controlada por tracción (εt ≥ 0,005, fy = 420 MPa). */
const C_SOBRE_D_TRACCION = 0.375;
/** Multiplicador de flecha diferida, carga sostenida ≥ 5 años y sin armadura de compresión (ACI 24.2.4.1). */
const XI_LARGO_PLAZO = 2.0;

// Coeficientes de momento ACI 6.5.2 (vigas y losas unidireccionales continuas;
// aplican con tramos de luces similares y cargas uniformes). Conservador:
// el tramo extremo usa el extremo no restringido (1/11).
const COEF_MOMENTO: Record<
  ApoyoElemento,
  { pos: number; neg: number; corte: number }
> = {
  simple: { pos: 1 / 8, neg: 0, corte: 0.5 },
  extremo: { pos: 1 / 11, neg: 1 / 10, corte: 0.575 },
  interior: { pos: 1 / 16, neg: 1 / 11, corte: 0.5 },
  voladizo: { pos: 0, neg: 1 / 2, corte: 1 },
};
/** Coeficiente de flecha elástica Δ = c·w·L⁴/(E·I). */
const COEF_FLECHA: Record<ApoyoElemento, number> = {
  simple: 5 / 384,
  extremo: 1 / 185,
  interior: 1 / 384,
  voladizo: 1 / 8,
};
/** Divisor del espesor/altura mínima de tabla (ACI 7.3.1.1 losas; 9.3.1.1 vigas), fy = 420 MPa. */
const DIV_ALTURA_LOSA: Record<ApoyoElemento, number> = {
  simple: 20,
  extremo: 24,
  interior: 28,
  voladizo: 10,
};
const DIV_ALTURA_VIGA: Record<ApoyoElemento, number> = {
  simple: 16,
  extremo: 18.5,
  interior: 21,
  voladizo: 8,
};

// ── Utilidades de sección ────────────────────────────────────────────────────

const redondeaArriba = (v: number, paso: number) =>
  Math.ceil(v / paso - 1e-9) * paso;

function beta1(fc: number): number {
  if (fc <= 28) return 0.85;
  return Math.max(0.65, 0.85 - (0.05 * (fc - 28)) / 7);
}
const ecMPa = (fc: number) => 4700 * Math.sqrt(fc);

/** Combinación última más desfavorable: 1,4·D ó 1,2·D + 1,6·L (NCh 3171 / ACI 5.3.1). */
function cargaUltima(d: number, l: number): number {
  return Math.max(1.4 * d, 1.2 * d + 1.6 * l);
}

interface ResFlexion {
  asMm2: number;
  ok: boolean;
  traccionControlada: boolean;
  aMm: number;
}

/** Armadura de tracción necesaria para Mu (kN·m) en sección rectangular simplemente armada. */
function armaduraFlexion(
  muKNm: number,
  bMm: number,
  dMm: number,
  fc: number,
  fy: number,
): ResFlexion {
  if (muKNm <= 0)
    return { asMm2: 0, ok: true, traccionControlada: true, aMm: 0 };
  const rn = (muKNm * 1e6) / (PHI_FLEXION * bMm * dMm * dMm);
  const disc = 1 - (2 * rn) / (0.85 * fc);
  if (disc < 0)
    return {
      asMm2: Infinity,
      ok: false,
      traccionControlada: false,
      aMm: Infinity,
    };
  const rho = ((0.85 * fc) / fy) * (1 - Math.sqrt(disc));
  const as = rho * bMm * dMm;
  const a = (as * fy) / (0.85 * fc * bMm);
  const traccion = a / beta1(fc) / dMm <= C_SOBRE_D_TRACCION + 1e-9;
  return { asMm2: as, ok: traccion, traccionControlada: traccion, aMm: a };
}

/** Armadura mínima de flexión ACI 9.6.1.2 (vigas y zapatas en flexión). */
const asMinFlexion = (bMm: number, dMm: number, fc: number, fy: number) =>
  Math.max((0.25 * Math.sqrt(fc)) / fy, 1.4 / fy) * bMm * dMm;

/** Flecha elástica con inercia efectiva de Branson (ACI 24.2.3.5). Devuelve mm por unidad de carga. */
function inerciaEfectiva(
  bMm: number,
  hMm: number,
  dMm: number,
  asMm2: number,
  maServicioKNm: number,
  fc: number,
): number {
  const ec = ecMPa(fc);
  const n = E_ACERO_MPA / ec;
  const ig = (bMm * hMm ** 3) / 12;
  if (asMm2 <= 0 || maServicioKNm <= 0) return ig;
  const x =
    (-n * asMm2 + Math.sqrt((n * asMm2) ** 2 + 2 * bMm * n * asMm2 * dMm)) /
    bMm;
  const icr = (bMm * x ** 3) / 3 + n * asMm2 * (dMm - x) ** 2;
  const mcr = (0.62 * Math.sqrt(fc) * ig) / (hMm / 2); // N·mm
  const ma = maServicioKNm * 1e6;
  if (ma <= mcr) return ig;
  const r = (mcr / ma) ** 3;
  return Math.min(ig, r * ig + (1 - r) * icr);
}

interface ResFlecha {
  /** Flecha instantánea por sobrecarga de uso (mm). */
  vivaMm: number;
  /** Flecha posterior a la colocación de elementos no estructurales: λΔ·Δperm + Δviva (mm). */
  despuesMm: number;
}

function flechaMm(
  apoyo: ApoyoElemento,
  luceM: number,
  wPermKNm: number,
  wVivaKNm: number,
  ieMm4: number,
  fc: number,
): ResFlecha {
  const ec = ecMPa(fc);
  const l4 = (luceM * 1000) ** 4;
  const c = COEF_FLECHA[apoyo];
  // w en kN/m = N/mm → factor 1.
  const dPerm = (c * wPermKNm * l4) / (ec * ieMm4);
  const dViva = (c * wVivaKNm * l4) / (ec * ieMm4);
  return { vivaMm: dViva, despuesMm: XI_LARGO_PLAZO * dPerm + dViva };
}

function validar(nombre: string, v: number) {
  if (!Number.isFinite(v) || v <= 0)
    throw new RangeError(`${nombre} debe ser un número positivo`);
}

// ── Motor ────────────────────────────────────────────────────────────────────

export class StructuralEngine {
  // ── LOSA UNIDIRECCIONAL (por metro de ancho) ───────────────────────────────

  /**
   * @param luceM  luz de cálculo (m)
   * @param wKNm2  carga de servicio SIN peso propio (permanente adicional + sobrecarga), kN/m²
   */
  static calcLosa(
    luceM: number,
    wKNm2: number,
    op: OpcionesLosa = {},
  ): LosaResult {
    validar("La luz", luceM);
    if (!Number.isFinite(wKNm2) || wKNm2 < 0)
      throw new RangeError("La carga w no puede ser negativa");
    const fc = op.fcMPa ?? FC_DEFECTO_MPA;
    const fy = op.fyMPa ?? FY_DEFECTO_MPA;
    const apoyo = op.apoyo ?? "simple";
    const rec = op.recubrimientoMm ?? 20;
    const sensibles = op.elementosSensibles ?? true;
    const obs: string[] = [];

    const wViva = Math.min(
      op.cargaVivaKNm2 ?? wKNm2 * FRACCION_VIVA_DEFECTO,
      wKNm2,
    );
    const wPermAdic = wKNm2 - wViva;
    if (op.cargaVivaKNm2 === undefined && wKNm2 > 0) {
      obs.push(
        `Supuesto: de w = ${wKNm2} kN/m², ${(FRACCION_VIVA_DEFECTO * 100).toFixed(0)} % es sobrecarga de uso y el resto permanente. Informe la sobrecarga real para afinar la combinación 1,2D + 1,6L.`,
      );
    }

    const hTabla = redondeaArriba((luceM * 1000) / DIV_ALTURA_LOSA[apoyo], 10);
    const limiteTotal = (luceM * 1000) / (sensibles ? 480 : 240);
    const limiteViva = (luceM * 1000) / 360;
    const coef = COEF_MOMENTO[apoyo];
    const b = 1000;

    // Se busca el menor espesor (paso 10 mm) que cumple flexión, corte y flecha.
    const hInicial = Math.max(100, hTabla);
    const hMaximo = Math.max(hInicial + 400, (luceM * 1000) / 6);
    let h = hInicial;
    let resultado: Omit<LosaResult, "observaciones"> | null = null;
    for (; h <= hMaximo; h += 10) {
      const d = h - rec - 5; // barra φ10 supuesta
      const pp = (PESO_HORMIGON_KNM3 * h) / 1000;
      const wD = pp + wPermAdic;
      const wU = cargaUltima(wD, wViva);
      const mu = coef.pos * wU * luceM ** 2;
      const muNeg = coef.neg * wU * luceM ** 2;
      const vu = coef.corte * wU * luceM;
      const fPos = armaduraFlexion(mu, b, d, fc, fy);
      const fNeg = armaduraFlexion(muNeg, b, d, fc, fy);
      const asMinRet = 0.0018 * b * h; // retracción y temperatura, ACI 7.6.1.1 (fy = 420)
      const asPos = Math.max(fPos.asMm2, asMinRet);
      const asNeg = muNeg > 0 ? Math.max(fNeg.asMm2, asMinRet) : 0;
      const phiVc = (PHI_CORTE * 0.17 * Math.sqrt(fc) * b * d) / 1000; // kN/m
      const cumpleFlexion = fPos.ok && fNeg.ok && Number.isFinite(asPos);
      const cumpleCorte = vu <= phiVc;

      // Flecha: carga de servicio, inercia efectiva con el momento de servicio
      const maServ =
        coef.pos > 0
          ? coef.pos * (wD + wViva) * luceM ** 2
          : coef.neg * (wD + wViva) * luceM ** 2;
      const ie = inerciaEfectiva(
        b,
        h,
        d,
        apoyo === "voladizo" ? asNeg : asPos,
        maServ,
        fc,
      );
      const fl = flechaMm(apoyo, luceM, wD, wViva, ie, fc);
      const cumpleFlecha =
        fl.despuesMm <= limiteTotal && fl.vivaMm <= limiteViva;

      resultado = {
        espesorMinMm: h,
        espesorTablaMm: hTabla,
        flechaMaxMm: Number(limiteTotal.toFixed(1)),
        flechaCalculadaMm: Number(fl.despuesMm.toFixed(1)),
        momentoKNm: Number(mu.toFixed(2)),
        momentoNegativoKNm: Number(muNeg.toFixed(2)),
        cortanteKN: Number(vu.toFixed(2)),
        phiVcKN: Number(phiVc.toFixed(2)),
        pesoPropioKNm2: Number(pp.toFixed(2)),
        cargaUltimaKNm2: Number(wU.toFixed(2)),
        armaduraPositiva_cm2m: Number((asPos / 100).toFixed(2)),
        armaduraNegativa_cm2m: Number((asNeg / 100).toFixed(2)),
        cumpleFlechaMin: cumpleFlecha,
        cumpleCorte,
        cumpleFlexion,
      };
      if (cumpleFlexion && cumpleCorte && cumpleFlecha) break;
    }
    if (!resultado) throw new Error("No se pudo dimensionar la losa");

    if (h > hInicial) {
      obs.push(
        `El espesor de tabla (${hTabla} mm) no basta: se aumentó a ${resultado.espesorMinMm} mm para cumplir ${
          [
            !resultado.cumpleFlexion ? "flexión" : "",
            !resultado.cumpleCorte ? "corte" : "",
            !resultado.cumpleFlechaMin ? "flecha" : "",
          ]
            .filter(Boolean)
            .join(", ") || "las verificaciones"
        }.`,
      );
    }
    if (
      !resultado.cumpleFlexion ||
      !resultado.cumpleCorte ||
      !resultado.cumpleFlechaMin
    ) {
      obs.push(
        "NO CUMPLE con el espesor máximo explorado: reduzca la luz, aumente apoyos o use losa nervada/postensada.",
      );
    }
    if (hTabla < 100)
      obs.push(
        "Espesor práctico mínimo 100 mm (la tabla ACI da un valor menor).",
      );
    obs.push(
      `Peso propio incluido (${resultado.pesoPropioKNm2} kN/m²); carga última ${resultado.cargaUltimaKNm2} kN/m² con 1,4D / 1,2D+1,6L.`,
    );
    obs.push(
      `Armadura mínima de retracción y temperatura 0,18 % bh = ${((0.0018 * 1000 * resultado.espesorMinMm) / 100).toFixed(2)} cm²/m (ACI 7.6.1.1).`,
    );
    obs.push(
      `Flecha: límite L/480 posterior a colocar elementos no estructurales${sensibles ? "" : " (L/240 si no son sensibles)"} y L/360 para la sobrecarga; multiplicador de largo plazo ξ = ${XI_LARGO_PLAZO}.`,
    );
    if (apoyo !== "simple")
      obs.push(
        "Coeficientes de momento ACI 6.5.2: válidos con luces similares y carga uniforme (L/D ≤ 3).",
      );
    obs.push(
      "Losa unidireccional; en losas armadas en dos direcciones, con cargas puntuales o con aberturas se requiere análisis específico.",
    );

    return { ...resultado, observaciones: obs };
  }

  // ── VIGA RECTANGULAR ───────────────────────────────────────────────────────

  /**
   * @param luceM  luz de cálculo (m)
   * @param wKNm   carga lineal de servicio SIN peso propio de la viga (permanente + sobrecarga), kN/m
   */
  static calcViga(
    luceM: number,
    wKNm: number,
    op: OpcionesViga = {},
  ): VigaResult {
    validar("La luz", luceM);
    if (!Number.isFinite(wKNm) || wKNm < 0)
      throw new RangeError("La carga w no puede ser negativa");
    const fc = op.fcMPa ?? FC_DEFECTO_MPA;
    const fy = op.fyMPa ?? FY_DEFECTO_MPA;
    const apoyo = op.apoyo ?? "simple";
    const sensibles = op.elementosSensibles ?? true;
    const rec = op.recubrimientoMm ?? 40;
    const obs: string[] = [];

    const wViva = Math.min(
      op.cargaVivaKNm ?? wKNm * FRACCION_VIVA_DEFECTO,
      wKNm,
    );
    const wPermAdic = wKNm - wViva;
    if (op.cargaVivaKNm === undefined && wKNm > 0) {
      obs.push(
        `Supuesto: de w = ${wKNm} kN/m, ${(FRACCION_VIVA_DEFECTO * 100).toFixed(0)} % es sobrecarga de uso y el resto permanente.`,
      );
    }

    const hTabla = redondeaArriba((luceM * 1000) / DIV_ALTURA_VIGA[apoyo], 50);
    const coef = COEF_MOMENTO[apoyo];
    const limiteTotal = (luceM * 1000) / (sensibles ? 480 : 240);
    const limiteViva = (luceM * 1000) / 360;
    const fyt = fy; // estribos del mismo grado

    let h = Math.max(300, hTabla);
    const hMax = h + 1500;
    let res: Omit<VigaResult, "observaciones"> | null = null;
    for (; h <= hMax; h += 50) {
      const b = Math.max(200, redondeaArriba(h / 2, 50));
      const d = h - rec - 10 - 10; // estribo φ10 + media barra φ20
      const pp = (PESO_HORMIGON_KNM3 * b * h) / 1e6;
      const wD = pp + wPermAdic;
      const wU = cargaUltima(wD, wViva);
      const mu = coef.pos * wU * luceM ** 2;
      const muNeg = coef.neg * wU * luceM ** 2;
      const vu = coef.corte * wU * luceM;
      const fPos = armaduraFlexion(mu, b, d, fc, fy);
      const fNeg = armaduraFlexion(muNeg, b, d, fc, fy);
      const asMin = asMinFlexion(b, d, fc, fy);
      const asPos = mu > 0 ? Math.max(fPos.asMm2, asMin) : 0;
      const asNeg = muNeg > 0 ? Math.max(fNeg.asMm2, asMin) : 0;
      const cumpleFlexion =
        fPos.ok && fNeg.ok && Number.isFinite(asPos + asNeg);

      // Corte: ACI 22.5.5.1 (Vc) y 22.5.1.2 (límite de sección), estribos mínimos 9.6.3.3
      const vc = 0.17 * Math.sqrt(fc) * b * d; // N
      const phiVc = (PHI_CORTE * vc) / 1000; // kN
      const vsNecesario = Math.max(0, (vu * 1000) / PHI_CORTE - vc); // N
      const vsMax = 0.66 * Math.sqrt(fc) * b * d;
      const cumpleCorte = vsNecesario <= vsMax;
      const avMinPorS = Math.max(
        (0.062 * Math.sqrt(fc) * b) / fyt,
        (0.35 * b) / fyt,
      ); // mm²/mm
      const avPorS =
        vu * 1000 <= (PHI_CORTE * vc) / 2
          ? 0
          : Math.max(vsNecesario / (fyt * d), avMinPorS);
      const sMaxNorm =
        vsNecesario > 0.33 * Math.sqrt(fc) * b * d
          ? Math.min(d / 4, 300)
          : Math.min(d / 2, 600);
      const aReq = avPorS > 0 ? avPorS : avMinPorS;
      const sCalc =
        aReq > 0 ? Math.floor((2 * 78.5) / aReq / 10) * 10 : sMaxNorm;
      const sAdoptado = Math.max(
        50,
        Math.min(sCalc, Math.floor(sMaxNorm / 10) * 10),
      );

      const maServ =
        (coef.pos > 0 ? coef.pos : coef.neg) * (wD + wViva) * luceM ** 2;
      const ie = inerciaEfectiva(
        b,
        h,
        d,
        apoyo === "voladizo" ? asNeg : asPos,
        maServ,
        fc,
      );
      const fl = flechaMm(apoyo, luceM, wD, wViva, ie, fc);
      const cumpleFlecha =
        fl.despuesMm <= limiteTotal && fl.vivaMm <= limiteViva;

      res = {
        alturaMinMm: h,
        alturaTablaMm: hTabla,
        baseRecomMm: b,
        momentoKNm: Number(mu.toFixed(2)),
        momentoNegativoKNm: Number(muNeg.toFixed(2)),
        cortanteKN: Number(vu.toFixed(2)),
        phiVcKN: Number(phiVc.toFixed(2)),
        armaduraPositiva_cm2: Number((asPos / 100).toFixed(2)),
        armaduraNeg_cm2: Number((asNeg / 100).toFixed(2)),
        estribosAvPorSmm2m: Number((avPorS * 1000).toFixed(0)),
        separacionEstribosMm: sAdoptado,
        pesoPropioKNm: Number(pp.toFixed(2)),
        cargaUltimaKNm: Number(wU.toFixed(2)),
        flechaCalculadaMm: Number(fl.despuesMm.toFixed(1)),
        flechaMaxMm: Number(limiteTotal.toFixed(1)),
        cumpleFlexion,
        cumpleCorte,
        cumpleFlecha,
      };
      if (cumpleFlexion && cumpleCorte && cumpleFlecha) break;
    }
    if (!res) throw new Error("No se pudo dimensionar la viga");

    if (res.alturaMinMm > Math.max(300, hTabla)) {
      obs.push(
        `La altura de tabla (${hTabla} mm) no basta: se subió a ${res.alturaMinMm} mm para cumplir las verificaciones.`,
      );
    }
    if (!res.cumpleFlexion || !res.cumpleCorte || !res.cumpleFlecha) {
      obs.push(
        "NO CUMPLE con la altura máxima explorada: reduzca la luz o cambie el sistema estructural.",
      );
    }
    obs.push(
      `Peso propio incluido (${res.pesoPropioKNm} kN/m); carga última ${res.cargaUltimaKNm} kN/m con 1,4D / 1,2D+1,6L.`,
    );
    obs.push(
      `Armadura mínima de flexión máx(0,25√f'c/fy; 1,4/fy)·b·d = ${(asMinFlexion(res.baseRecomMm, res.alturaMinMm - rec - 20, fc, fy) / 100).toFixed(2)} cm² (ACI 9.6.1.2).`,
    );
    obs.push(
      `Estribos φ10 de 2 ramas @ ${res.separacionEstribosMm} mm (${res.estribosAvPorSmm2m > 0 ? "resistencia" : "mínimo"}; espaciamiento máximo ACI 9.7.6.2.2). En zona sísmica el confinamiento de ACI 318 cap. 18 / NCh 430 exige más.`,
    );
    obs.push(
      `Sección controlada por tracción (εt ≥ 0,005, φ = 0,9). Si se excede, se aumenta la altura; no se diseña armadura de compresión.`,
    );
    if (apoyo !== "simple")
      obs.push(
        "Coeficientes de momento ACI 6.5.2: válidos con luces similares y carga uniforme (L/D ≤ 3).",
      );
    return { ...res, observaciones: obs };
  }

  // ── PILAR DE HORMIGÓN ARMADO ───────────────────────────────────────────────

  static calcPilar(
    largoCm: number,
    anchoCm: number,
    altoM: number,
    PkN: number,
    op: OpcionesPilar = {},
  ): PilarResult {
    validar("El largo de la sección", largoCm);
    validar("El ancho de la sección", anchoCm);
    validar("La altura libre", altoM);
    validar("La carga P", PkN);
    const fc = op.fcMPa ?? FC_DEFECTO_MPA;
    const fy = op.fyMPa ?? FY_DEFECTO_MPA;
    const k = op.k ?? 1.0;
    const betaDns = op.betaDns ?? 0.6;
    const obs: string[] = [];

    const bMm = largoCm * 10;
    const hMm = anchoCm * 10;
    const ag = bMm * hMm; // mm²
    const dimMin = Math.min(bMm, hMm);
    const ig = (Math.max(bMm, hMm) * dimMin ** 3) / 12; // eje débil
    const r = 0.3 * dimMin; // ACI 6.2.5.1: r = 0,30·h para secciones rectangulares
    const luMm = altoM * 1000;
    const esbeltez = (k * luMm) / r;
    const limiteEsbeltez = 22;

    const pu = op.cargaEsUltima ? PkN : 1.4 * PkN;
    if (!op.cargaEsUltima)
      obs.push(
        "P se tomó como carga de servicio y se mayoró ×1,4. Si ya es carga última, indíquelo para no mayorarla de nuevo.",
      );

    // Resistencia axial: φPn,max = 0,80·φ·[0,85·f'c·(Ag − Ast) + fy·Ast] (ACI 22.4.2.2, φ = 0,65 con estribos)
    const astMin = 0.01 * ag;
    const astMaxSismico = 0.06 * ag;
    const astNecesaria = (pu * 1000) / (0.8 * PHI_COMPRESION_ESTRIBOS);
    const ast = Math.max(
      astMin,
      (astNecesaria - 0.85 * fc * ag) / (fy - 0.85 * fc),
    );
    const cuantia = ast / ag;
    const cumpleResistencia = ast <= astMaxSismico;

    // Carga crítica con rigidez efectiva (ACI 6.6.4.4.4)
    const ec = ecMPa(fc);
    const eiEf = (0.4 * ec * ig) / (1 + betaDns);
    const pcKN = (Math.PI ** 2 * eiEf) / (k * luMm) ** 2 / 1000;

    if (esbeltez > limiteEsbeltez) {
      obs.push(
        `Esbeltez kLu/r = ${esbeltez.toFixed(1)} > ${limiteEsbeltez}: hay que considerar efectos de segundo orden (ACI 6.6) y el momento amplificado.`,
      );
    }
    if (esbeltez > 100)
      obs.push(
        "kLu/r > 100: exige análisis no lineal de segundo orden (ACI 6.2.6).",
      );
    if (pu > 0.75 * pcKN)
      obs.push(
        `Pu (${pu.toFixed(0)} kN) supera el 75 % de la carga crítica Pc (${pcKN.toFixed(0)} kN): riesgo de pandeo.`,
      );
    if (!cumpleResistencia) {
      obs.push(
        `Cuantía requerida ${(cuantia * 100).toFixed(1)} % > 6 %: aumente la sección o la resistencia del hormigón (límite de columnas sísmicas, ACI 18.7.4.1).`,
      );
    } else if (cuantia > 0.04) {
      obs.push(
        `Cuantía ${(cuantia * 100).toFixed(1)} % > 4 %: congestión y empalmes difíciles; conviene aumentar la sección.`,
      );
    }
    if (dimMin < 300)
      obs.push(
        "Dimensión mínima < 300 mm: no admisible en columnas de pórticos sísmicos (ACI 18.7.2.1). Confirme con NCh 430 / DS 60.",
      );
    obs.push(
      `Acero longitudinal requerido ${(ast / 100).toFixed(1)} cm² (mín. 1 % Ag = ${(astMin / 100).toFixed(1)} cm²). Sólo carga axial centrada: las columnas reales requieren momentos de la estructura (excentricidad mínima y diagrama de interacción).`,
    );
    obs.push(
      `Longitud efectiva kLu con k = ${k}${op.k === undefined ? " (conservador, sin análisis de pórtico)" : ""}.`,
    );

    return {
      cargaKN: PkN,
      cargaUltimaKN: Number(pu.toFixed(1)),
      esbeltez: Number(esbeltez.toFixed(1)),
      cargaCriticaEulerKN: Number(pcKN.toFixed(0)),
      pAreaMinCm2: Number((ast / 100).toFixed(1)),
      cuantia: Number(cuantia.toFixed(4)),
      cumpleEsbeltez: esbeltez <= limiteEsbeltez,
      cumpleResistencia,
      observaciones: obs,
    };
  }

  // ── ZAPATA AISLADA CUADRADA ────────────────────────────────────────────────

  static calcZapata(
    PkN: number,
    sigmaAdmKNm2: number,
    op: OpcionesZapata = {},
  ): ZapataResult {
    validar("La carga P", PkN);
    validar("La tensión admisible", sigmaAdmKNm2);
    const fc = op.fcMPa ?? FC_DEFECTO_MPA;
    const fy = op.fyMPa ?? FY_DEFECTO_MPA;
    const cMm = op.columnaMm ?? 300;
    const ppPct = op.pesoPropioPct ?? 10;
    const obs: string[] = [];

    const pServ = op.cargaEsUltima ? PkN / 1.4 : PkN;
    const pUlt = op.cargaEsUltima ? PkN : 1.4 * PkN;
    const pTotalServ = pServ * (1 + ppPct / 100);
    const areaMinM2 = pTotalServ / sigmaAdmKNm2;
    const ladoMm = redondeaArriba(Math.sqrt(areaMinM2) * 1000, 50);
    const bM = ladoMm / 1000;
    const presionSuelo = pTotalServ / (bM * bM);
    const qu = pUlt / (bM * bM); // presión última neta sobre el suelo (sin peso propio)

    const recubrimiento = 75; // hormigón en contacto con el suelo, ACI 20.5.1.3.1
    let d = 150;
    let cumpleCorte = false;
    let cumplePunz = false;
    for (; d <= 1500; d += 10) {
      // Corte como viga a distancia d de la cara de la columna
      const vuViga = qu * bM * Math.max(0, (ladoMm - cMm) / 2000 - d / 1000); // kN
      const phiVcViga = (PHI_CORTE * 0.17 * Math.sqrt(fc) * ladoMm * d) / 1000;
      cumpleCorte = vuViga <= phiVcViga;
      // Punzonamiento en el perímetro crítico a d/2 (ACI 22.6)
      const bo = 4 * (cMm + d);
      const vuPunz = pUlt - qu * ((cMm + d) / 1000) ** 2; // kN
      const vcPunz = Math.min(
        0.33 * Math.sqrt(fc), // (c)
        0.17 * (1 + 2 / 1) * Math.sqrt(fc), // β = 1, columna cuadrada
        0.083 * ((40 * d) / bo + 2) * Math.sqrt(fc), // αs = 40, columna interior
      );
      const phiVcPunz = (PHI_CORTE * vcPunz * bo * d) / 1000;
      cumplePunz = vuPunz <= phiVcPunz;
      if (cumpleCorte && cumplePunz) break;
    }
    const h = redondeaArriba(d + recubrimiento + 10, 50);

    // Flexión en la cara de la columna
    const volado = (ladoMm - cMm) / 2000; // m
    const mu = (qu * bM * volado ** 2) / 2; // kN·m
    const fl = armaduraFlexion(mu, ladoMm, d, fc, fy);
    const asMin = 0.0018 * ladoMm * h;
    const as = Math.max(fl.asMm2, asMin);

    if (sigmaAdmKNm2 < 50)
      obs.push(
        "Capacidad portante muy baja (< 50 kN/m²). Verifique el estudio de mecánica de suelos.",
      );
    obs.push(
      `Área por tensión admisible con ${ppPct} % adicional por peso propio y relleno (supuesto: ajuste con la profundidad de fundación real). σ_adm tomada como bruta de servicio.`,
    );
    obs.push(
      `Presión de servicio ${presionSuelo.toFixed(0)} kN/m² ≤ ${sigmaAdmKNm2} kN/m².`,
    );
    obs.push(
      `Columna cuadrada de ${cMm} mm, carga centrada: sin momentos ni excentricidad; si la hay, verifique volcamiento y presión mínima.`,
    );
    obs.push(
      `Altura total ${h} mm (d = ${d} mm + recubrimiento ${recubrimiento} mm + media barra). Corte y punzonamiento verificados (ACI 22.5 y 22.6).`,
    );
    if (!cumpleCorte || !cumplePunz)
      obs.push(
        "NO CUMPLE corte/punzonamiento con d ≤ 1.500 mm: aumente el lado o use pedestal/placa.",
      );
    if (!fl.ok)
      obs.push(
        "La sección no es controlada por tracción en flexión: aumente la altura.",
      );
    obs.push(
      `Armadura por dirección ${(as / 100).toFixed(1)} cm² (mín. 0,18 % bh); repartida uniformemente en ambas direcciones.`,
    );
    obs.push(
      "Anclaje de la armadura de la columna y longitud de desarrollo de barras de la zapata (ACI cap. 25) no verificados.",
    );

    return {
      areaMinM2: Number(areaMinM2.toFixed(3)),
      ladoMm,
      alturaMinMm: h,
      dUtilMm: d,
      presionSueloKNm2: Number(presionSuelo.toFixed(1)),
      presionUltimaKNm2: Number(qu.toFixed(1)),
      armaduraPorDireccion_cm2: Number((as / 100).toFixed(1)),
      cumpleCorte,
      cumplePunzonamiento: cumplePunz,
      observaciones: obs,
    };
  }

  // ── VERIFICACIÓN DE CUANTÍA DE FLEXIÓN ─────────────────────────────────────

  /**
   * Cuantía de una sección de viga rectangular contra el mínimo de flexión
   * ACI 9.6.1.2 (antes se usaba 0,18 %, que es la de retracción de losas).
   */
  static verificarArmadura(
    asCm2: number,
    bCm: number,
    dCm: number,
    fcMPa: number = FC_DEFECTO_MPA,
    fyMPa: number = FY_DEFECTO_MPA,
  ): { rho: number; cumpleMin: boolean; cumpleMax: boolean; mensaje: string } {
    const rho = asCm2 / (bCm * dCm);
    const rhoMin = Math.max((0.25 * Math.sqrt(fcMPa)) / fyMPa, 1.4 / fyMPa);
    const rhoMax = 0.025; // límite práctico de congestión; el límite real es el de sección controlada por tracción
    return {
      rho,
      cumpleMin: rho >= rhoMin,
      cumpleMax: rho <= rhoMax,
      mensaje: `ρ = ${(rho * 100).toFixed(3)}% | Mín. flexión (ACI 9.6.1.2): ${(rhoMin * 100).toFixed(2)}% | Máx. práctico: ${(rhoMax * 100).toFixed(2)}%`,
    };
  }
}
