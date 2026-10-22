import { TUBERIAS_SANITA } from "../data/sanitaryData";

export type SanitaryNetworkType =
  | "AGUA_FRIA"
  | "AGUA_CALIENTE"
  | "ALCANTARILLADO";

export interface SanitaryArtifact {
  id: string;
  name: string;
  uehFria: number;
  uehCaliente: number;
  uehAlcantarillado: number;
}

export const SANITARY_ARTIFACTS: SanitaryArtifact[] = [
  { id: "wc", name: "WC", uehFria: 3, uehCaliente: 0, uehAlcantarillado: 3 },
  {
    id: "lavamanos",
    name: "Lavamanos",
    uehFria: 1,
    uehCaliente: 1,
    uehAlcantarillado: 1,
  },
  {
    id: "ducha",
    name: "Ducha",
    uehFria: 2,
    uehCaliente: 2,
    uehAlcantarillado: 2,
  },
  {
    id: "tina",
    name: "Tina",
    uehFria: 3,
    uehCaliente: 3,
    uehAlcantarillado: 3,
  },
  {
    id: "lavaplatos",
    name: "Lavaplatos",
    uehFria: 3,
    uehCaliente: 3,
    uehAlcantarillado: 3,
  },
  {
    id: "lavadero",
    name: "Lavadero",
    uehFria: 3,
    uehCaliente: 3,
    uehAlcantarillado: 3,
  },
  {
    id: "lavadora",
    name: "Lavadora",
    uehFria: 3,
    uehCaliente: 3,
    uehAlcantarillado: 3,
  },
];

// ── Límites Normativos DS N°50 Art. 52 ──────────────────────────────────────
/** Velocidad máxima en red interior (tuberías internas) — DS N°50 Art. 52 */
export const VELOCIDAD_MAX_INTERIOR_MS = 2.0;
/** Velocidad máxima en red exterior y distribución principal — DS N°50 Art. 52 */
export const VELOCIDAD_MAX_EXTERIOR_MS = 2.5;
/** Presión mínima en artefacto más desfavorable (abastecido por medios mecánicos) — DS N°50 Art. 52d */
export const PRESION_MIN_KPA = 70; // 7 m.c.a. = 70 kPa
/** Presión máxima en instalaciones interiores — DS N°50 / NCh2485 */
export const PRESION_MAX_KPA = 500;

export interface SanitarySegment {
  id: string;
  tramo: string;
  artefactoId: string;
  cantidad: number;
  longitudCm: number;
  material: string; // "PPR", "Cobre", "PVC"
  diametroIngresadoMm?: number;
}

export interface SegmentAuditResult {
  segmentId: string;
  longitudCm: number; // metraje real del tramo (para BOM — ver sanitaryAdapter)
  ueh: number;
  qmpLmin: number;
  qmpLs: number;
  velocidadMs: number;
  perdidaCargaTramoMca: number;
  presionResidualMca: number;
  diametroCalculadoMm: number;
  diametroComercialMm: number;
  /** Diámetro interior real (mm) del tubo comercial elegido — con él se calculan velocidad y pérdida de carga. */
  diametroInteriorMm: number;
  isValid: boolean;
  warnings: string[];
}

export interface NetworkAuditResult {
  networkType: SanitaryNetworkType;
  totalUeh: number;
  maxQmpLmin: number;
  medidorSugeridoMm: number;
  segmentsAudit: SegmentAuditResult[];
  isValid: boolean;
}

export class SanitaryEngine {
  // RIDAA Formula for QMP in L/min based on UEH + NCh2485 Excepciones
  public static calculateQMP(ueh: number): number {
    if (ueh <= 0) return 0;

    // FIX (29-sep-2026): NCh 2485 fuerza caudales de excepción para cargas
    // muy bajas (1, 2 y 3 UEH) porque la curva de Hunter continua los
    // subestima groseramente ahí. La curva continua solo aplica para
    // UEH > 3, y se calibra (constante K) para empalmar sin salto brusco
    // con el valor de excepción en UEH = 3 (15.0 L/min).
    if (ueh <= 1) return 8.0;
    if (ueh <= 2) return 12.0;
    if (ueh <= 3) return 15.0;

    const K = 15.0 / Math.pow(3, 0.6891); // ≈ 7.037 — empalma en UEH=3
    return K * Math.pow(ueh, 0.6891);
  }

  // Pérdida en Medidor (MAP)
  public static calcularPerdidaMedidor(qmpLmin: number, qmdLmin: number, diametroMedidorMm: number = 19): number {
    const qmpLseg = qmpLmin / 60;
    const qmdLseg = qmdLmin / 60;
    
    if (diametroMedidorMm === 13) {
      return 0.035 * Math.pow(qmpLseg, 2) + 0.015 * qmdLseg;
    }
    return 0.008 * Math.pow(qmpLseg, 2) + 0.005 * qmdLseg;
  }

  // Medidor sugerido MAP
  public static calculateMAP(qmpLmin: number): number {
    const qm3d = (qmpLmin * 60 * 24) / 1000;
    if (qm3d <= 3) return 13;
    if (qm3d <= 5) return 19;
    if (qm3d <= 7) return 25;
    if (qm3d <= 20) return 38;
    return 50;
  }

  public static getDiametroComercial(
    material: string,
    internalDiamMm: number,
  ): number {
    // Basic mapping for internal to nominal commercial diameter
    if (material === "PVC") {
      const standards = [20, 25, 32, 40, 50, 63, 75, 90, 110];
      return standards.find((s) => s >= internalDiamMm) || 110;
    }
    if (material === "PPR") {
      const standards = [20, 25, 32, 40, 50, 63, 75, 90, 110];
      return standards.find((s) => s >= internalDiamMm * 1.3) || 110; // PPR is thick
    }
    // Cobre
    const standards = [13, 19, 25, 32, 38, 50];
    return standards.find((s) => s >= internalDiamMm) || 50;
  }

  /** Nominales comerciales por material, de menor a mayor (mm). */
  private static nominalesComerciales(material: string): number[] {
    if (material === "PVC" || material === "PPR")
      return [20, 25, 32, 40, 50, 63, 75, 90, 110];
    return [13, 19, 25, 32, 38, 50]; // Cobre
  }

  /**
   * Diámetro interior real (mm) de un tubo comercial. Usa la tabla normativa
   * `TUBERIAS_SANITA`; si el material/medida no está, estima por espesor típico.
   * Antes el motor usaba el diámetro nominal como si fuera el interior, lo que
   * en PPR (pared gruesa) subestimaba la velocidad hasta en 2,3 veces.
   */
  public static diametroInterior(material: string, nominalMm: number): number {
    const cobreIn: Record<number, string> = {
      13: '1/2"',
      19: '3/4"',
      25: '1"',
      32: '1 1/4"',
      38: '1 1/2"',
      50: '2"',
    };
    const esCobre = material.startsWith("Cobre");
    const hit = TUBERIAS_SANITA.find((t) => {
      if (esCobre) {
        return t.material.startsWith("Cobre") && t.diametroNominal === cobreIn[nominalMm];
      }
      return (
        t.material === material &&
        new RegExp(`^${nominalMm}\\s*mm`).test(t.diametroNominal)
      );
    });
    if (hit) return hit.diametroInteriorMm;
    return nominalMm * (material === "PPR" ? 0.72 : 0.9);
  }

  /**
   * Pérdida de carga unitaria (m.c.a. por metro) por Hazen-Williams, la misma
   * ley de `HydraulicEngine.calculateHeadLoss`. Antes se usaba un coeficiente
   * Fair-Whipple-Hsiao mal escalado que daba una pérdida ~10^6 veces menor
   * que la real: la presión residual casi nunca bajaba y la red siempre pasaba.
   */
  public static perdidaUnitariaMcaPorM(
    qmpLmin: number,
    diametroInteriorMm: number,
    material: string,
  ): number {
    if (qmpLmin <= 0 || diametroInteriorMm <= 0) return 0;
    const c = material.startsWith("Cobre") ? 140 : 150;
    const q = qmpLmin / 60000; // m³/s
    const d = diametroInteriorMm / 1000; // m
    return (10.67 * Math.pow(q, 1.852)) / (Math.pow(c, 1.852) * Math.pow(d, 4.87));
  }

  private static velocidadMs(qM3s: number, dInteriorMm: number): number {
    const r = dInteriorMm / 1000 / 2;
    return qM3s / (Math.PI * r * r);
  }

  public static auditNetwork(
    type: SanitaryNetworkType,
    segments: SanitarySegment[],
  ): NetworkAuditResult {
    const segmentsAudit: SegmentAuditResult[] = [];
    let isValid = true;

    // Calcular totales primero para sacar el medidor MAP y su pérdida
    let totalUehNetwork = 0;
    for (const seg of segments) {
      const art = SANITARY_ARTIFACTS.find((a) => a.id === seg.artefactoId);
      let uehBase = 0;
      if (art) {
        if (type === "AGUA_FRIA") uehBase = art.uehFria;
        if (type === "AGUA_CALIENTE") uehBase = art.uehCaliente;
        if (type === "ALCANTARILLADO") uehBase = art.uehAlcantarillado;
      }
      totalUehNetwork += (uehBase * seg.cantidad);
    }

    const maxQmpLmin = this.calculateQMP(totalUehNetwork);
    const medidorMm = this.calculateMAP(maxQmpLmin);
    
    // Asumimos presión matriz base = 15 m.c.a.
    const presionBaseMatriz = 15.0; 
    // QMD general asumido para el ejemplo
    const qmdGeneral = maxQmpLmin * 0.4; 
    const perdidaMAP = type === "AGUA_FRIA" ? this.calcularPerdidaMedidor(maxQmpLmin, qmdGeneral, medidorMm) : 0;
    
    let presionAcumulada = presionBaseMatriz - perdidaMAP;

    for (const seg of segments) {
      const art = SANITARY_ARTIFACTS.find((a) => a.id === seg.artefactoId);
      let uehBase = 0;
      if (art) {
        if (type === "AGUA_FRIA") uehBase = art.uehFria;
        if (type === "AGUA_CALIENTE") uehBase = art.uehCaliente;
        if (type === "ALCANTARILLADO") uehBase = art.uehAlcantarillado;
      }
      const segUeh = uehBase * seg.cantidad;

      const qmpLmin = this.calculateQMP(segUeh);
      const qmpLs = qmpLmin / 60;

      // Dimensionamiento: el menor diámetro comercial cuyo diámetro INTERIOR
      // real mantenga la velocidad de diseño (1,5 m/s). Si el usuario ingresó
      // un diámetro, se audita ese en vez de dimensionar.
      const designVelocity = 1.5;
      const qM3s = qmpLs / 1000;
      let dMmCalculated =
        Math.sqrt((4 * qM3s) / (Math.PI * designVelocity)) * 1000;
      dMmCalculated = Math.max(
        dMmCalculated,
        type === "ALCANTARILLADO" ? 50 : 13,
      );

      let dMmComercial: number;
      if (seg.diametroIngresadoMm && seg.diametroIngresadoMm > 0) {
        dMmComercial = seg.diametroIngresadoMm;
      } else if (type === "ALCANTARILLADO") {
        dMmComercial = this.getDiametroComercial(seg.material, dMmCalculated);
      } else {
        const lista = this.nominalesComerciales(seg.material);
        dMmComercial =
          lista.find(
            (n) =>
              this.velocidadMs(qM3s, this.diametroInterior(seg.material, n)) <=
              designVelocity,
          ) ?? lista[lista.length - 1];
      }
      const dInterior =
        type === "ALCANTARILLADO"
          ? dMmComercial
          : this.diametroInterior(seg.material, dMmComercial);
      const actualVelocity = this.velocidadMs(qM3s, dInterior);

      const warnings: string[] = [];
      let segmentValid = true;

      const maxVel = VELOCIDAD_MAX_INTERIOR_MS;
      if (actualVelocity > maxVel && type !== "ALCANTARILLADO") {
        warnings.push(
          `Velocidad excede ${maxVel}m/s (V=${actualVelocity.toFixed(2)} m/s). Aumente el diámetro.`,
        );
        segmentValid = false;
      }

      let perdidaTramo = 0;
      if (type !== "ALCANTARILLADO") {
        perdidaTramo =
          this.perdidaUnitariaMcaPorM(qmpLmin, dInterior, seg.material) *
          (seg.longitudCm / 100);
        presionAcumulada -= perdidaTramo;
        if (presionAcumulada < 4.0) {
          warnings.push(`Presión residual muy baja (${presionAcumulada.toFixed(2)} m.c.a). Mínimo exigido 4 m.c.a.`);
          segmentValid = false;
        }
      }

      segmentsAudit.push({
        segmentId: seg.id,
        longitudCm: seg.longitudCm,
        ueh: segUeh,
        qmpLmin,
        qmpLs,
        velocidadMs: actualVelocity,
        diametroCalculadoMm: dMmCalculated,
        diametroComercialMm: dMmComercial,
        diametroInteriorMm: dInterior,
        perdidaCargaTramoMca: perdidaTramo,
        presionResidualMca: type === "ALCANTARILLADO" ? 0 : presionAcumulada,
        isValid: segmentValid,
        warnings,
      });

      if (!segmentValid) isValid = false;
    }


    return {
      networkType: type,
      totalUeh: totalUehNetwork,
      maxQmpLmin,
      medidorSugeridoMm: this.calculateMAP(maxQmpLmin),
      segmentsAudit,
      isValid,
    };
  }
}
