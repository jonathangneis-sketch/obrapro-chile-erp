import { TUBERIAS_SANITA } from "../data/sanitaryData";
import {
  gastoInstalado,
  uehArtefacto,
  qmpRIDAA,
  seleccionMedidor,
  perdidaMedidorMca,
  diametroMinimoCobreMm,
  presionMinArtefactoMca,
  presionMinNormativaArtefactoMca,
  perdidaUnitariaHazenWilliams,
  coefHazenWilliams,
  P_MIN_LLAVE_PASO_MCA,
  TABLA_MEDIDORES,
} from "@/lib/sanitario/ridaa";

export type SanitaryNetworkType =
  | "AGUA_FRIA"
  | "AGUA_CALIENTE"
  | "ALCANTARILLADO";

export interface SanitaryArtifact {
  id: string;
  name: string;
  /** UEH Anexo 5 (clase 1) — sólo se usa para dimensionar alcantarillado */
  uehFria: number;
  uehCaliente: number;
  uehAlcantarillado: number;
  /** Gasto instalado Anexo 3 (L/min). El agua potable se calcula con ESTE valor, no con UEH. */
  qiFria: number;
  qiCaliente: number;
}

/**
 * Antes el motor dimensionaba el agua con "UEH" (que en el RIDAA son unidades de
 * descarga para alcantarillado) y una curva propia. El Art. 52 b usa el gasto
 * instalado QI de cada artefacto (Anexo 3) y Q.M.P. = 1,7391·QI^0,6891.
 */
export const SANITARY_ARTIFACTS: SanitaryArtifact[] = [
  { id: "wc", name: "WC", uehFria: 3, uehCaliente: 0, uehAlcantarillado: 3, qiFria: 10, qiCaliente: 0 },
  { id: "lavamanos", name: "Lavamanos", uehFria: 1, uehCaliente: 1, uehAlcantarillado: 1, qiFria: 8, qiCaliente: 8 },
  { id: "ducha", name: "Ducha", uehFria: 2, uehCaliente: 2, uehAlcantarillado: 2, qiFria: 10, qiCaliente: 10 },
  { id: "tina", name: "Tina", uehFria: 3, uehCaliente: 3, uehAlcantarillado: 3, qiFria: 15, qiCaliente: 15 },
  { id: "lavaplatos", name: "Lavaplatos", uehFria: 3, uehCaliente: 3, uehAlcantarillado: 3, qiFria: 12, qiCaliente: 12 },
  { id: "lavadero", name: "Lavadero", uehFria: 3, uehCaliente: 3, uehAlcantarillado: 3, qiFria: 15, qiCaliente: 15 },
  { id: "lavadora", name: "Lavadora", uehFria: 3, uehCaliente: 3, uehAlcantarillado: 3, qiFria: 15, qiCaliente: 0 },
];

// ── Límites Normativos DS N°50 Art. 52 ──────────────────────────────────────
/** Velocidad máxima en red interior (tuberías internas) — DS N°50 Art. 52 */
export const VELOCIDAD_MAX_INTERIOR_MS = 2.0;
/** Velocidad máxima en red exterior y distribución principal — DS N°50 Art. 52 */
export const VELOCIDAD_MAX_EXTERIOR_MS = 2.5;
/** Presión mínima en artefacto más desfavorable (abastecido por medios mecánicos) — DS N°50 Art. 52d */
export const PRESION_MIN_KPA = 70; // 7 m.c.a. = 70 kPa
/** Presión mínima en el artefacto desde la matriz (ver nota en `ridaa/agua.ts`). */
export const PRESION_MIN_MATRIZ_MCA = presionMinArtefactoMca("MATRIZ");
/**
 * Presión máxima en instalaciones interiores: REFERENCIA SIN FUENTE (50 m.c.a.).
 * El RIDAA (DS 50 Art. 84 l) no fija la cifra: la remite a la «máxima aceptable
 * conforme a la NCh 2485» (norma de pago del INN, no disponible). No usar para
 * decidir cumple / no cumple — ver `P_MAX_MCA` en `@/lib/domain/sanitary/validators`.
 */
export const PRESION_MAX_KPA = 500;

export interface SanitarySegment {
  id: string;
  tramo: string;
  artefactoId: string;
  cantidad: number;
  longitudCm: number;
  material: string; // "PPR", "Cobre", "PVC"
  diametroIngresadoMm?: number;
  /**
   * Tramo generado por «Artefactos típicos» o «Completar faltantes»: el largo
   * es ESTIMATIVO y el proyectista lo confirma o corrige.
   */
  propuesta?: boolean;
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
  /** Σ UEH Anexo 5 (clase 1) de los artefactos de la red: dato para alcantarillado */
  totalUeh: number;
  /** Gasto instalado ΣQI de la red (Anexo 3), L/min */
  totalQiLmin: number;
  maxQmpLmin: number;
  medidorSugeridoMm: number;
  segmentsAudit: SegmentAuditResult[];
  isValid: boolean;
  /** advertencias de la red completa (no de un tramo) */
  warnings?: string[];
}

export interface AuditOptions {
  /** presión disponible tras el medidor, m.c.a. (por defecto 15) */
  presionRedMca?: number;
  /** MATRIZ (4 m.c.a. mínimo en artefacto) o MECANICO (7 m.c.a.) */
  abastecimiento?: "MATRIZ" | "MECANICO";
}

export class SanitaryEngine {
  /**
   * @deprecated Curva sobre UEH: las UEH son del alcantarillado. El agua se
   * calcula con `qmpRIDAA` sobre los QI del Anexo 3. Se conserva sólo por
   * compatibilidad con código antiguo.
   */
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

  /**
   * Pérdida en el medidor (MAP) — RIDAA Art. 52 c.a: K = 0,036·(QMP/C)² [m],
   * con C = capacidad máxima del medidor en m³/día. `_qmdLmin` queda sólo por
   * compatibilidad (la fórmula oficial no lo usa).
   */
  public static calcularPerdidaMedidor(
    qmpLmin: number,
    _qmdLmin: number,
    diametroMedidorMm: number = 19,
  ): number {
    const m =
      TABLA_MEDIDORES.find((x) => x.diametroMm === diametroMedidorMm) ??
      TABLA_MEDIDORES[TABLA_MEDIDORES.length - 1];
    return perdidaMedidorMca(qmpLmin, m.cM3Dia);
  }

  /**
   * Medidor sugerido (MAP) a partir del QMP en L/min — RIDAA Art. 52 c.b:
   * 13 mm hasta 50 L/min, 19 mm hasta 80, 25 mm hasta 117, 38 mm hasta 333.
   * Sobre 333 L/min rige el fabricante (se devuelve 50 como referencia).
   * (Antes se multiplicaba el QMP por 1.440 para obtener "m³/día".)
   */
  public static calculateMAP(qmpLmin: number): number {
    return seleccionMedidor({ qmpLmin }).diametroMm ?? 50;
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
    return perdidaUnitariaHazenWilliams(qmpLmin, diametroInteriorMm, coefHazenWilliams(material));
  }

  private static velocidadMs(qM3s: number, dInteriorMm: number): number {
    const r = dInteriorMm / 1000 / 2;
    return qM3s / (Math.PI * r * r);
  }

  /** Gasto instalado (Anexo 3) y UEH (Anexo 5, clase 1) de un tramo según la red. */
  private static cargaSegmento(
    type: SanitaryNetworkType,
    seg: SanitarySegment,
  ): { qis: number[]; ueh: number } {
    const art = SANITARY_ARTIFACTS.find((a) => a.id === seg.artefactoId);
    const cant = Math.max(0, seg.cantidad);
    const u = uehArtefacto(seg.artefactoId, 1);
    const uehUnit = u ? u.ueh : art?.uehAlcantarillado ?? 0;
    if (type === "ALCANTARILLADO") {
      return { qis: [], ueh: uehUnit * cant };
    }
    const red = type === "AGUA_FRIA" ? "fria" : "caliente";
    const qi =
      gastoInstalado(seg.artefactoId, red) ??
      (red === "fria" ? art?.qiFria : art?.qiCaliente) ??
      0;
    const qis: number[] = [];
    for (let i = 0; i < cant; i++) if (qi > 0) qis.push(qi);
    return { qis, ueh: (type === "AGUA_FRIA" ? uehUnit : qi > 0 ? uehUnit : 0) * cant };
  }

  public static auditNetwork(
    type: SanitaryNetworkType,
    segments: SanitarySegment[],
    opciones: AuditOptions = {},
  ): NetworkAuditResult {
    const segmentsAudit: SegmentAuditResult[] = [];
    let isValid = true;
    const abastecimiento = opciones.abastecimiento ?? "MATRIZ";
    // Presión mínima que decide: solo la que está en el texto oficial (7 m.c.a.
    // con medios mecánicos). Desde la matriz la cifra está en blanco en el
    // Art. 52 d.a: se avisa «verificar» con la referencia, sin invalidar.
    const presionMinDecide = presionMinNormativaArtefactoMca(abastecimiento);
    const presionMinReferencia = presionMinArtefactoMca(abastecimiento);

    // Totales de la red: QI (Anexo 3) para agua; UEH (Anexo 5) para alcantarillado
    const qisRed: number[] = [];
    let totalUehNetwork = 0;
    for (const seg of segments) {
      const c = this.cargaSegmento(type, seg);
      qisRed.push(...c.qis);
      totalUehNetwork += c.ueh;
    }

    // Gasto máximo probable de la red completa (Art. 52 b.b)
    const redQ = qmpRIDAA(qisRed);
    const maxQmpLmin = redQ.qmp;
    const medidorMm = this.calculateMAP(maxQmpLmin);

    // Presión disponible tras la llave de paso del medidor (por defecto 15 m.c.a.)
    const presionBaseMatriz = opciones.presionRedMca ?? 15.0;
    const perdidaMAP =
      type === "AGUA_FRIA"
        ? this.calcularPerdidaMedidor(maxQmpLmin, 0, medidorMm)
        : 0;
    let presionAcumulada = presionBaseMatriz - perdidaMAP;

    const netWarnings: string[] = [];
    if (
      type !== "ALCANTARILLADO" &&
      abastecimiento === "MATRIZ" &&
      presionBaseMatriz < P_MIN_LLAVE_PASO_MCA
    ) {
      netWarnings.push(
        `Presión tras el medidor ${presionBaseMatriz} m.c.a. < ${P_MIN_LLAVE_PASO_MCA} m.c.a. (Art. 52 f): el prestador debe justificar la excepción.`,
      );
    }

    for (const seg of segments) {
      const carga = this.cargaSegmento(type, seg);
      const segUeh = carga.ueh;
      const qmpSeg = qmpRIDAA(carga.qis);
      const qmpLmin = qmpSeg.qmp;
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

      // Art. 52 a: cobre de 13 mm sólo para un artefacto; 19 mm si sirve a dos o más
      const esCobre = seg.material.startsWith("Cobre");
      const nArt = qmpSeg.nArtefactos;
      const dMinCobre = diametroMinimoCobreMm(nArt);
      const dIntMinCobre = this.diametroInterior("Cobre", dMinCobre);

      let dMmComercial: number;
      if (seg.diametroIngresadoMm && seg.diametroIngresadoMm > 0) {
        dMmComercial = seg.diametroIngresadoMm;
      } else if (type === "ALCANTARILLADO") {
        dMmComercial = this.getDiametroComercial(seg.material, dMmCalculated);
      } else {
        const lista = this.nominalesComerciales(seg.material);
        dMmComercial =
          lista.find((n) => {
            const dInt = this.diametroInterior(seg.material, n);
            return (
              this.velocidadMs(qM3s, dInt) <= designVelocity &&
              (nArt < 2 || dInt >= dIntMinCobre - 1e-9)
            );
          }) ?? lista[lista.length - 1];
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

      if (type !== "ALCANTARILLADO" && nArt >= 2 && dInterior < dIntMinCobre - 1e-9) {
        warnings.push(
          `Tramo con ${nArt} artefactos: diámetro hidráulicamente inferior a Ø${dMinCobre} mm de cobre (Art. 52 a).`,
        );
        segmentValid = false;
      }
      if (type !== "ALCANTARILLADO" && esCobre && nArt >= 2 && dMmComercial < 19) {
        warnings.push(`Cobre Ø${dMmComercial} mm sirviendo a ${nArt} artefactos: mínimo 19 mm (Art. 52 a).`);
        segmentValid = false;
      }

      let perdidaTramo = 0;
      if (type !== "ALCANTARILLADO") {
        perdidaTramo =
          this.perdidaUnitariaMcaPorM(qmpLmin, dInterior, seg.material) *
          (seg.longitudCm / 100);
        presionAcumulada -= perdidaTramo;
        if (presionMinDecide !== null && presionAcumulada < presionMinDecide) {
          warnings.push(
            `Presión residual muy baja (${presionAcumulada.toFixed(2)} m.c.a). Mínimo exigido ${presionMinDecide} m.c.a. (Art. 52 d.a).`,
          );
          segmentValid = false;
        } else if (presionMinDecide === null && presionAcumulada < presionMinReferencia) {
          warnings.push(
            `Verificar: presión residual ${presionAcumulada.toFixed(2)} m.c.a. bajo la referencia de ${presionMinReferencia} m.c.a. El Art. 52 d.a deja en blanco la cifra desde la matriz (depende de la NCh 2485): no se declara incumplimiento.`,
          );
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
      totalQiLmin: redQ.qi,
      maxQmpLmin,
      medidorSugeridoMm: this.calculateMAP(maxQmpLmin),
      segmentsAudit,
      isValid,
      ...(netWarnings.length ? { warnings: netWarnings } : {}),
    };
  }
}
