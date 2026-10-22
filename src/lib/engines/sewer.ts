/**
 * DETERMINISTIC ENGINEERING ENGINE: SEWER (RIDDA Chile & NCh 2702)
 * Standards: RIDDA compliance, sanitary sewer sizing, NCh 2702.
 * Includes: Topographic cascade, capacity validation (Anexo N°5), septic sizing.
 */

import {
  capacidadHorizontalUEH,
  uehArtefacto,
  idRIDAA,
  PEND_MIN_NORMAL,
  PEND_MIN_ESPECIAL,
  PEND_MAX,
  distanciaMaxCamarasM,
} from "@/lib/sanitario/ridaa";

export interface CamaraSewer {
  id: string;
  nombre: string; // e.g., "CI-1", "CI-2"
  longitudM: number; // Longitud del tramo hasta la siguiente cámara (m)
  pendientePercent: number; // Pendiente en porcentaje, e.g., 2 (%)
  cotaTerreno: number; // Cota de tapa/anillo de terreno (m)
  diametroMm?: number; // Diámetro del colector de salida (mm), e.g., 110 o 160
}

export interface CamaraSewerResult {
  camara: CamaraSewer;
  cotaRadierEntrada: number; // Cota radier de entrada (m)
  cotaRadierSalida: number; // Cota radier de salida (m)
  alturaMm: number; // Altura total de la cámara (mm)
  isValid: boolean;
  warnings: string[];
}

export interface SepticSizing {
  volumenLiters: number;
  anchoM: number;
  largoM: number;
  profundidadUtilM: number;
}

// ── SewerTramo: Input for tramo-level alcantarillado auditing ──
export interface SewerTramo {
  id: string;
  nudoOrigen: string;
  nudoDestino: string;
  longitudM: number;
  pendientePercent: number;
  diametroMm: number; // 50, 75, 110, 160
  uehAcumuladas: number; // UEH que pasan por este tramo
  cotaTerrenoOrigen: number;
  cotaTerrenoDestino: number;
  /** Anexo 6-B: colector principal (por defecto) o ramal secundario */
  tipo?: "PRINCIPAL" | "SECUNDARIA";
}

export interface SewerTramoResult {
  tramo: SewerTramo;
  capacidadUEH: number; // Max UEH from Anexo N°5 for this diameter/slope
  isCapacitySufficient: boolean;
  velocidadEstimada: number; // Manning estimate m/s
  isValid: boolean;
  warnings: string[];
}

export class SewerEngine {
  // ── TARGET 02: TOPOGRAPHIC FORMULAS ──

  /**
   * Audits a sequence of SewerTramos against RIDDA Anexo N°5 capacity tables.
   * Verifies that the pipe diameter can handle the UEH load at the given slope.
   */
  public static auditTramos(tramos: SewerTramo[]): SewerTramoResult[] {
    return tramos.map((t) => {
      const warnings: string[] = [];

      // Capacidad según Anexo 6-B RIDAA (pendiente redondeada hacia abajo)
      const cap = capacidadHorizontalUEH(
        t.diametroMm,
        t.pendientePercent,
        t.tipo ?? "PRINCIPAL",
      );
      const capacidadUEH = cap.capacidadUEH;
      if (cap.motivo) {
        warnings.push(`SIN_DATOS_NORMATIVOS: ${cap.motivo}`);
      }

      const isCapacitySufficient =
        capacidadUEH > 0 && t.uehAcumuladas <= capacidadUEH;
      if (!isCapacitySufficient && capacidadUEH > 0) {
        warnings.push(
          `CAPACIDAD_EXCEDIDA: UEH acumuladas (${t.uehAcumuladas}) superan capacidad de Ø${t.diametroMm}mm al ${t.pendientePercent}% (máx: ${capacidadUEH} UEH, Anexo 6-B).`,
        );
      }

      // Pendiente — RIDAA Art. 88: 3 % a 15 %; mínimo 1 % en losas/casos justificados
      if (t.pendientePercent < PEND_MIN_ESPECIAL) {
        warnings.push(
          `PENDIENTE_BAJA: Pendiente (${t.pendientePercent}%) es menor al 1% mínimo absoluto (Art. 88).`,
        );
      } else if (t.pendientePercent < PEND_MIN_NORMAL) {
        warnings.push(
          `JUSTIFICAR_PENDIENTE: Pendiente (${t.pendientePercent}%) menor al 3%: sólo admisible en losas o casos especiales justificados (Art. 88).`,
        );
      }
      if (t.pendientePercent > PEND_MAX) {
        warnings.push(
          `PENDIENTE_ALTA: Pendiente (${t.pendientePercent}%) excede el ${PEND_MAX}% máximo (Art. 88).`,
        );
      }

      // Simplified Manning velocity estimate for PVC (n=0.009)
      // V = (1/n) * R^(2/3) * S^(1/2), R = D/4 for full-flow circular pipe
      const n = 0.009; // PVC Manning roughness
      const dM = t.diametroMm / 1000;
      const R = dM / 4;
      const S = t.pendientePercent / 100;
      const velocidadEstimada =
        S > 0 ? (1 / n) * Math.pow(R, 2 / 3) * Math.pow(S, 0.5) : 0;

      if (velocidadEstimada > 0 && velocidadEstimada < 0.6) {
        warnings.push(
          `VEL_BAJA: Velocidad estimada (${velocidadEstimada.toFixed(2)} m/s) es menor a 0.6 m/s (autolimpieza).`,
        );
      }
      if (velocidadEstimada > 3.0) {
        warnings.push(
          `VEL_ALTA: Velocidad estimada (${velocidadEstimada.toFixed(2)} m/s) excede 3.0 m/s (erosión).`,
        );
      }

      return {
        tramo: t,
        capacidadUEH,
        isCapacitySufficient,
        velocidadEstimada: Number(velocidadEstimada.toFixed(3)),
        // "JUSTIFICAR_*" no invalida: es una condición que el proyectista debe fundamentar
        isValid: warnings.every((w) => w.startsWith("JUSTIFICAR_")),
        warnings,
      };
    });
  }

  public static calcularCaida(
    longitud: number,
    pendientePercent: number,
  ): number {
    return longitud * (pendientePercent / 100);
  }

  public static calcularCRE_nueva(
    cotaSalidaAnterior: number,
    caida: number,
    direction: "downstream" | "upstream" = "downstream",
  ): number {
    return direction === "downstream"
      ? cotaSalidaAnterior - caida
      : cotaSalidaAnterior + caida;
  }

  public static calcularCRS_con_Salto(
    CRE_mas_baja: number,
    salto: number = 0.02,
  ): number {
    return CRE_mas_baja - salto;
  }

  public static algoritmoConvergencia(array_CREs: number[]): number {
    if (array_CREs.length === 0) return 0;
    return Math.min(...array_CREs);
  }

  public static calcularExcavacion(cotaAnillo: number, CRS: number): number {
    return cotaAnillo - CRS;
  }

  // ── TARGET 01: COMPLIANCE DICTIONARIES & LOGIC ──

  /**
   * El RIDAA NO aplica un factor de mayoración por clase: la clase (1, 2, 3)
   * cambia las UEH de cada artefacto en el Anexo 5 (p. ej. inodoro 3 / 5 / 6).
   * Antes este método multiplicaba el total por 1,0 / 1,2 / 1,5 — invento sin
   * respaldo que además contaba dos veces la clase. Se conserva la firma por
   * compatibilidad y devuelve siempre 1.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public static getSewerClassFactor(_sewerClass: string): number {
    return 1.0;
  }

  /**
   * Diámetro de la descarga de cada artefacto — RIDAA Anexo 5 (inodoro 100 mm,
   * lavatorio 38 mm, tina/baño lluvia/bidet/lavaplatos/lavadero 50 mm...).
   * Los diámetros comerciales se leen contra el nominal (110 ≥ 100, 40 ≥ 38).
   */
  public static verifyDiameterCompliance(
    diametroMm: number,
    connectedArtifactIds: string[],
  ): { isValid: boolean; reason?: string } {
    for (const artId of connectedArtifactIds) {
      const u = uehArtefacto(artId, 1);
      const minD = u ? u.diametroDescargaMm : 38;
      if (diametroMm < minD) {
        const artName = idRIDAA(artId) === "inodoro" ? "Inodoro (WC)" : artId;
        return {
          isValid: false,
          reason: `DIAMETRO_INSUFICIENTE: Diámetro (${diametroMm}mm) menor al mínimo de descarga de ${artName} (${minD}mm, Anexo 5 RIDAA).`,
        };
      }
    }

    return { isValid: true };
  }

  /**
   * Ejecuta el bucle topográfico secuencial para Cámaras de Inspección (CI) en serie
   * - downstream: Entrada -> Salto (2cm) -> Salida -> Caída -> Siguiente
   * - upstream: Reconstruye cotas desde la última cámara (conexión pública) hacia atrás
   */
  public static auditChamberChain(
    camaras: CamaraSewer[],
    cotaInicial: number = 98.5,
    direction: "downstream" | "upstream" = "downstream",
    totalUEH: number = 0,
    sewerClass: string = "Clase 1: Domiciliaria Unifamiliar",
    connectedArtifactIds: string[] = [],
  ): CamaraSewerResult[] {
    if (camaras.length === 0) return [];

    const results: CamaraSewerResult[] = new Array(camaras.length);
    const factor = this.getSewerClassFactor(sewerClass);
    const majoratedUEH = totalUEH * factor;

    if (direction === "downstream") {
      let currentRadierEntrada = cotaInicial;

      for (let i = 0; i < camaras.length; i++) {
        const cam = camaras[i];
        const warnings: string[] = [];
        const diametro = cam.diametroMm || 110;

        // Salto de 2 cm
        const cotaRadierSalida = this.calcularCRS_con_Salto(
          currentRadierEntrada,
          0.02,
        );

        // Altura de cámara (Excavación)
        const alturaM = this.calcularExcavacion(
          cam.cotaTerreno,
          cotaRadierSalida,
        );
        const alturaMm = Math.round(alturaM * 1000);

        // Validaciones
        if (alturaM < 0.6) {
          warnings.push(
            `ALTURA_MINIMA: Altura de cámara (${alturaM.toFixed(2)} m) es menor al mínimo de 0.60 m.`,
          );
        }
        if (cam.pendientePercent < PEND_MIN_ESPECIAL) {
          warnings.push(
            `PENDIENTE_BAJA: Pendiente del tramo (${cam.pendientePercent}%) es menor al 1% mínimo (Art. 88).`,
          );
        } else if (cam.pendientePercent < PEND_MIN_NORMAL) {
          warnings.push(
            `JUSTIFICAR_PENDIENTE: Pendiente del tramo (${cam.pendientePercent}%) menor al 3%: sólo en losas o casos especiales justificados (Art. 88).`,
          );
        }
        if (cam.pendientePercent > PEND_MAX) {
          warnings.push(
            `PENDIENTE_ALTA: Pendiente del tramo (${cam.pendientePercent}%) excede el ${PEND_MAX}% máximo (Art. 88).`,
          );
        }

        // Validación de diámetro contra artefactos
        const compliance = this.verifyDiameterCompliance(
          diametro,
          connectedArtifactIds,
        );
        if (!compliance.isValid) {
          warnings.push(compliance.reason!);
        }

        // Capacidad según Anexo 6-B (colector principal, pendiente del tramo)
        if (majoratedUEH > 0) {
          const cap = capacidadHorizontalUEH(
            diametro,
            cam.pendientePercent,
            "PRINCIPAL",
          );
          if (cap.capacidadUEH > 0 && majoratedUEH > cap.capacidadUEH) {
            warnings.push(
              `CAPACIDAD_EXCEDIDA: Carga (${majoratedUEH.toFixed(1)} UEH) supera la capacidad de Ø${diametro}mm al ${cam.pendientePercent}% (${cap.capacidadUEH} UEH, Anexo 6-B).`,
            );
          }
        }
        if (cam.longitudM > distanciaMaxCamarasM(diametro)) {
          warnings.push(
            `DISTANCIA_CAMARAS: ${cam.longitudM} m supera ${distanciaMaxCamarasM(diametro)} m máximo entre cámaras para Ø${diametro} (Art. 92).`,
          );
        }

        results[i] = {
          camara: cam,
          cotaRadierEntrada: Number(currentRadierEntrada.toFixed(3)),
          cotaRadierSalida: Number(cotaRadierSalida.toFixed(3)),
          alturaMm,
          isValid: warnings.every((w) => w.startsWith("JUSTIFICAR_")),
          warnings,
        };

        // Preparar cota de entrada de la siguiente cámara
        const caida = this.calcularCaida(cam.longitudM, cam.pendientePercent);
        currentRadierEntrada = this.calcularCRE_nueva(
          cotaRadierSalida,
          caida,
          "downstream",
        );
      }
    } else {
      // UPSTREAM: Reconstrucción desde el final (descarga pública) hacia la vivienda
      let currentRadierSalida = cotaInicial;

      for (let i = camaras.length - 1; i >= 0; i--) {
        const cam = camaras[i];
        const warnings: string[] = [];
        const diametro = cam.diametroMm || 110;

        // Cota de entrada es más alta por el salto de 2 cm
        const cotaRadierEntrada = currentRadierSalida + 0.02;

        // Altura de excavación en base a la salida
        const alturaM = this.calcularExcavacion(
          cam.cotaTerreno,
          currentRadierSalida,
        );
        const alturaMm = Math.round(alturaM * 1000);

        // Validaciones
        if (alturaM < 0.6) {
          warnings.push(
            `ALTURA_MINIMA: Altura de cámara (${alturaM.toFixed(2)} m) es menor al mínimo de 0.60 m.`,
          );
        }
        if (cam.pendientePercent < PEND_MIN_ESPECIAL) {
          warnings.push(
            `PENDIENTE_BAJA: Pendiente del tramo (${cam.pendientePercent}%) es menor al 1% mínimo (Art. 88).`,
          );
        } else if (cam.pendientePercent < PEND_MIN_NORMAL) {
          warnings.push(
            `JUSTIFICAR_PENDIENTE: Pendiente del tramo (${cam.pendientePercent}%) menor al 3%: sólo en losas o casos especiales justificados (Art. 88).`,
          );
        }
        if (cam.pendientePercent > PEND_MAX) {
          warnings.push(
            `PENDIENTE_ALTA: Pendiente del tramo (${cam.pendientePercent}%) excede el ${PEND_MAX}% máximo (Art. 88).`,
          );
        }

        // Validación de diámetro contra artefactos
        const compliance = this.verifyDiameterCompliance(
          diametro,
          connectedArtifactIds,
        );
        if (!compliance.isValid) {
          warnings.push(compliance.reason!);
        }

        // Capacidad según Anexo 6-B (colector principal, pendiente del tramo)
        if (majoratedUEH > 0) {
          const cap = capacidadHorizontalUEH(
            diametro,
            cam.pendientePercent,
            "PRINCIPAL",
          );
          if (cap.capacidadUEH > 0 && majoratedUEH > cap.capacidadUEH) {
            warnings.push(
              `CAPACIDAD_EXCEDIDA: Carga (${majoratedUEH.toFixed(1)} UEH) supera la capacidad de Ø${diametro}mm al ${cam.pendientePercent}% (${cap.capacidadUEH} UEH, Anexo 6-B).`,
            );
          }
        }
        if (cam.longitudM > distanciaMaxCamarasM(diametro)) {
          warnings.push(
            `DISTANCIA_CAMARAS: ${cam.longitudM} m supera ${distanciaMaxCamarasM(diametro)} m máximo entre cámaras para Ø${diametro} (Art. 92).`,
          );
        }

        results[i] = {
          camara: cam,
          cotaRadierEntrada: Number(cotaRadierEntrada.toFixed(3)),
          cotaRadierSalida: Number(currentRadierSalida.toFixed(3)),
          alturaMm,
          isValid: warnings.every((w) => w.startsWith("JUSTIFICAR_")),
          warnings,
        };

        // Para la cámara anterior (i-1), su cota radier de salida es la cota de entrada de la actual más la caída
        if (i > 0) {
          const prevCam = camaras[i - 1];
          const caida = this.calcularCaida(
            prevCam.longitudM,
            prevCam.pendientePercent,
          );
          currentRadierSalida = this.calcularCRE_nueva(
            cotaRadierEntrada,
            caida,
            "upstream",
          );
        }
      }
    }

    return results;
  }

  /**
   * Calcula el volumen y dimensiones de la fosa séptica
   */
  public static calculateSepticTank(
    personas: number,
    dotacionLitersPerDay: number = 150,
  ): SepticSizing {
    const calculado = personas * dotacionLitersPerDay * 1.5;
    const volumenLiters = Math.max(2000, calculado);

    const volumenM3 = volumenLiters / 1000;
    const anchoM = Math.sqrt(volumenM3 / 3.0);
    const largoM = 2.0 * anchoM;
    const profundidadUtilM = 1.5;

    return {
      volumenLiters,
      anchoM: Number(anchoM.toFixed(2)),
      largoM: Number(largoM.toFixed(2)),
      profundidadUtilM,
    };
  }

  // ── TARGET 03: LINEAR INTERPOLATION FOR SOIL DRENES ──

  public static calcularCoeficienteAbsorcion(tiempo_ensayo: number): number {
    const tabla = [
      { t: 1, r: 120 },
      { t: 2, r: 95 },
      { t: 5, r: 70 },
      { t: 10, r: 50 },
      { t: 30, r: 25 },
      { t: 60, r: 15 },
    ];

    if (tiempo_ensayo <= tabla[0].t) return tabla[0].r;
    if (tiempo_ensayo >= tabla[tabla.length - 1].t) {
      return tiempo_ensayo > 60 ? 0 : tabla[tabla.length - 1].r;
    }

    // Buscar intervalo para interpolar
    for (let i = 0; i < tabla.length - 1; i++) {
      const p0 = tabla[i];
      const p1 = tabla[i + 1];

      if (tiempo_ensayo >= p0.t && tiempo_ensayo <= p1.t) {
        // Coef = Y0 + (((X - X0) / (X1 - X0)) * (Y1 - Y0))
        const x = tiempo_ensayo;
        const x0 = p0.t;
        const x1 = p1.t;
        const y0 = p0.r;
        const y1 = p1.r;

        const coef = y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
        return Number(coef.toFixed(2));
      }
    }

    return 0;
  }

  /**
   * Interpolación de absorción del terreno según el tiempo de descenso
   */
  public static interpolateAbsorption(tiempoMin: number): number {
    return this.calcularCoeficienteAbsorcion(tiempoMin);
  }
}
