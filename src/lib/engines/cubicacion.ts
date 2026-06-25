/**
 * MOTOR DE CUBICACIONES — Fachada legada (compatibilidad)
 * ============================================================================
 * ⚠ FUENTE DE VERDAD NORMATIVA: @/lib/kernel/normativa/cubicacionNCh
 *   Motor moderno por plantillas: @/lib/engines/cubicacionEngine
 *
 * Esta clase conserva la API histórica (`CubicacionEngine.calcular(params)`)
 * que consumen la página de Cubicaciones e itemizadoService, pero TODA la
 * física y las constantes provienen del kernel normativo compartido.
 *
 * Correcciones aplicadas en la unificación (jun 2026):
 *   1. Ley de vanos NCh353: vanos ≤ 3 m² ya NO se descuentan (antes se
 *      descontaba todo vano — subcubicaba albañilería).
 *   2. Esponjamiento default 1.25 (MOP §3.7 tierra común; antes 1.20 plano).
 *   3. Ladrillos/m² por espesor derivados de NCh353 Tabla 1 (12cm → 32 un/m²).
 *   4. Techumbre delega en factorPendiente (OGUC Art.5.7.5) — geometría idéntica
 *      a 1/cos(θ), una sola implementación.
 *
 * Normativa: NCh204 · NCh353 · NCh430 · NCh1156 · Manual MOP Vol.3 · OGUC 5.7.5
 */

import {
  ARMADURA_KG_M3,
  ESPONJAMIENTO_DEFAULT,
  LADRILLOS_POR_ESPESOR,
  MERMA_CERAMICO,
  MERMA_HORMIGON,
  MERMA_LADRILLO,
  MERMA_MINIMA_NCH353,
  UMBRAL_VANO_M2,
  anguloAPendientePct,
  factorPendiente,
} from "@/lib/kernel/normativa/cubicacionNCh";

/** @deprecated Preferir los tipos del motor moderno (@/lib/engines/cubicacionEngine). */
export interface ItemCubicacion {
  id: string;
  capitulo: string;
  descripcion: string;
  unidad: string;
  largo?: number;
  ancho?: number;
  alto?: number;
  cantidadDirecta?: number;
  factorMerma: number;   // 0.05 = 5%
  // Calculados
  cantidadNeta: number;
  cantidadTotal: number;
}

export type TipoElement =
  | "losa_hormigon"
  | "viga_hormigon"
  | "pilar_hormigon"
  | "fundacion_corrida"
  | "zapata"
  | "albanileria_ladrillo"
  | "albanileria_bloque"
  | "revestimiento_ceramico"
  | "revestimiento_pintura"
  | "movimiento_tierra_excavacion"
  | "movimiento_tierra_relleno"
  | "techumbre_inclinada"
  | "moldaje";

export interface ParametrosCubicacion {
  tipo: TipoElement;
  largo?: number;       // m
  ancho?: number;       // m
  alto?: number;        // m
  anguloGrados?: number; // para techumbre
  // Albañilería
  areaVanos?: number;   // m² de puertas/ventanas (NCh353: descuenta solo si > 3 m²)
  espesorCm?: number;   // 12 o 20cm (determina ladrillo/m²)
  // Movimiento tierra
  factorEsponjamiento?: number; // default MOP tierra común 1.25
  // Armadura
  calcularArmadura?: boolean;
  // Revestimientos / medición directa
  cantidadDirecta?: number; // m² directo sin L×A
  factorMerma?: number;     // override merma por defecto
}

export interface ResultadoCubicacion {
  tipo: TipoElement;
  descripcion: string;
  unidad: string;
  cantidadNeta: number;
  factorMerma: number;
  cantidadTotal: number;
  // Subítems
  subitems?: { descripcion: string; unidad: string; cantidad: number }[];
}

export class CubicacionEngine {

  // ────────────────────────────────────────────────────────────────────────────
  // HORMIGÓN
  // ────────────────────────────────────────────────────────────────────────────

  static calcHormigon(params: ParametrosCubicacion): ResultadoCubicacion {
    const { tipo, largo = 0, ancho = 0, alto = 0 } = params;
    const merma = MERMA_HORMIGON;
    let volM3 = 0;
    let desc = "";
    let armaduraTipo: keyof typeof ARMADURA_KG_M3 = "losa";
    let subitems: { descripcion: string; unidad: string; cantidad: number }[] = [];

    switch (tipo) {
      case "losa_hormigon":
        volM3 = largo * ancho * alto;
        desc = `Losa Maciza ${(alto * 100).toFixed(0)}cm`;
        armaduraTipo = "losa";
        break;
      case "viga_hormigon":
        volM3 = largo * ancho * alto;
        desc = `Viga ${(ancho * 100).toFixed(0)}×${(alto * 100).toFixed(0)}cm`;
        armaduraTipo = "viga";
        break;
      case "pilar_hormigon":
        volM3 = largo * ancho * alto; // alto = altura del pilar
        desc = `Pilar ${(largo * 100).toFixed(0)}×${(ancho * 100).toFixed(0)}cm`;
        armaduraTipo = "pilar";
        break;
      case "fundacion_corrida":
        volM3 = largo * ancho * alto;
        desc = `Fundación Corrida ${(ancho * 100).toFixed(0)}×${(alto * 100).toFixed(0)}cm`;
        armaduraTipo = "fundacion";
        break;
      case "zapata":
        volM3 = largo * ancho * alto;
        desc = `Zapata Aislada ${(largo * 100).toFixed(0)}×${(ancho * 100).toFixed(0)}cm`;
        armaduraTipo = "zapata";
        break;
      default:
        volM3 = largo * ancho * alto;
        desc = "Hormigón";
    }

    const volTotal = volM3 * (1 + merma);
    const kgArmadura = volM3 * (ARMADURA_KG_M3[armaduraTipo] ?? 80);

    if (params.calcularArmadura) {
      subitems = [
        { descripcion: `Armadura acero A630-420H (${armaduraTipo}, ${ARMADURA_KG_M3[armaduraTipo]} kg/m³ ref. NCh430)`, unidad: "kg", cantidad: Number(kgArmadura.toFixed(1)) },
      ];
    }

    return {
      tipo, descripcion: desc, unidad: "m³",
      cantidadNeta: Number(volM3.toFixed(3)),
      factorMerma: merma,
      cantidadTotal: Number(volTotal.toFixed(3)),
      subitems,
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // ALBAÑILERÍA — NCh353:2000 (ley de vanos)
  // ────────────────────────────────────────────────────────────────────────────

  static calcAlbanileria(params: ParametrosCubicacion): ResultadoCubicacion {
    const { largo = 0, alto = 0, areaVanos = 0, espesorCm = 12 } = params;
    const merma = MERMA_LADRILLO;

    const areaBruta = largo * alto;
    // Ley de vanos NCh353: se descuenta SOLO si el vano supera 3.0 m²
    const descuentoVanos = areaVanos > UMBRAL_VANO_M2 ? areaVanos : 0;
    const areaNeta = Math.max(0, areaBruta - descuentoVanos);
    const ladrillosM2 = LADRILLOS_POR_ESPESOR[espesorCm] ?? LADRILLOS_POR_ESPESOR[12];
    const ladrillosTotal = areaNeta * ladrillosM2 * (1 + merma);

    const notaVano = areaVanos > 0 && areaVanos <= UMBRAL_VANO_M2
      ? ` (vano ${areaVanos}m² ≤ ${UMBRAL_VANO_M2}m² → sin descuento NCh353)`
      : "";

    const desc = `Albañilería Ladrillo ${espesorCm}cm${notaVano}`;
    return {
      tipo: params.tipo, descripcion: desc, unidad: "m²",
      cantidadNeta: Number(areaNeta.toFixed(2)),
      factorMerma: merma,
      cantidadTotal: Number((areaNeta * (1 + merma)).toFixed(2)),
      subitems: [
        { descripcion: `Ladrillos (${ladrillosM2} un/m² — NCh353)`, unidad: "un", cantidad: Math.ceil(ladrillosTotal) },
        { descripcion: "Mortero de pega (aprox. 0.04 m³/m²)", unidad: "m³", cantidad: Number((areaNeta * 0.04 * (1 + merma)).toFixed(3)) },
      ],
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // REVESTIMIENTOS
  // ────────────────────────────────────────────────────────────────────────────

  static calcRevestimiento(params: ParametrosCubicacion): ResultadoCubicacion {
    const { tipo, largo = 0, ancho = 0, alto = 0, areaVanos = 0, cantidadDirecta } = params;
    const merma = tipo === "revestimiento_ceramico" ? MERMA_CERAMICO : MERMA_MINIMA_NCH353;

    let areaNeta = cantidadDirecta ?? (largo > 0 && ancho > 0 ? largo * ancho : largo * alto);
    // En revestimientos el vano SÍ se descuenta siempre (no se reviste el hueco);
    // la ley de vanos NCh353 aplica a la cubicación del MURO, no del acabado.
    areaNeta = Math.max(0, areaNeta - (areaVanos ?? 0));
    const areaTotal = areaNeta * (1 + merma);

    const desc = tipo === "revestimiento_ceramico"
      ? `Revestimiento Cerámico`
      : `Pintura/Revestimiento`;

    return {
      tipo, descripcion: desc, unidad: "m²",
      cantidadNeta: Number(areaNeta.toFixed(2)),
      factorMerma: merma,
      cantidadTotal: Number(areaTotal.toFixed(2)),
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // MOVIMIENTO DE TIERRA — Manual MOP Vol.3 §3.7
  // ────────────────────────────────────────────────────────────────────────────

  static calcMovTierra(params: ParametrosCubicacion): ResultadoCubicacion {
    const { tipo, largo = 0, ancho = 0, alto = 0 } = params;
    const factorEsponjamiento = params.factorEsponjamiento ?? ESPONJAMIENTO_DEFAULT;
    const volNeto = largo * ancho * alto;
    const volEsponjado = tipo === "movimiento_tierra_excavacion"
      ? volNeto * factorEsponjamiento
      : volNeto;

    const desc = tipo === "movimiento_tierra_excavacion"
      ? `Excavación (esponjamiento ${factorEsponjamiento}× — MOP §3.7)`
      : "Relleno y Compactación";

    return {
      tipo, descripcion: desc, unidad: "m³",
      cantidadNeta: Number(volNeto.toFixed(3)),
      factorMerma: factorEsponjamiento - 1,
      cantidadTotal: Number(volEsponjado.toFixed(3)),
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // TECHUMBRE — OGUC Art.5.7.5
  // ────────────────────────────────────────────────────────────────────────────

  static calcTechumbre(params: ParametrosCubicacion): ResultadoCubicacion {
    const { largo = 0, ancho = 0, anguloGrados = 20 } = params;
    const merma = MERMA_MINIMA_NCH353;
    // Área proyectada en planta → corrección por pendiente (kernel normativo).
    // factorPendiente(√(1+p²)) ≡ 1/cos(θ): una sola implementación geométrica.
    const areaPlanta = largo * ancho;
    const factor = factorPendiente(anguloAPendientePct(anguloGrados));
    const areaInclinada = areaPlanta * factor;
    const areaTotal = areaInclinada * (1 + merma);

    return {
      tipo: "techumbre_inclinada",
      descripcion: `Cubierta inclinada ${anguloGrados}° (factor ×${factor.toFixed(3)} OGUC 5.7.5)`,
      unidad: "m²",
      cantidadNeta: Number(areaInclinada.toFixed(2)),
      factorMerma: merma,
      cantidadTotal: Number(areaTotal.toFixed(2)),
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // MOLDAJE
  // ────────────────────────────────────────────────────────────────────────────

  static calcMoldaje(params: ParametrosCubicacion): ResultadoCubicacion {
    const { largo = 0, ancho = 0, alto = 0 } = params;
    const factorReutilizacion = 1.10; // 10% pérdida por reutilización

    // Superficie en contacto con hormigón (simplificada — caras laterales + fondo)
    let superficieContacto = 0;
    if (params.tipo === "losa_hormigon") {
      superficieContacto = largo * ancho; // solo fondo
    } else if (params.tipo === "viga_hormigon") {
      superficieContacto = 2 * (alto * largo) + (ancho * largo); // 3 caras
    } else if (params.tipo === "pilar_hormigon") {
      superficieContacto = 2 * (largo + ancho) * alto; // 4 caras
    } else {
      superficieContacto = 2 * ((largo + ancho) * alto);
    }

    const moldajeTotal = superficieContacto * factorReutilizacion;

    return {
      tipo: "moldaje",
      descripcion: `Moldaje madera (factor reu. ×${factorReutilizacion})`,
      unidad: "m²",
      cantidadNeta: Number(superficieContacto.toFixed(2)),
      factorMerma: factorReutilizacion - 1,
      cantidadTotal: Number(moldajeTotal.toFixed(2)),
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PLANTILLAS TIPOLÓGICAS
  // ────────────────────────────────────────────────────────────────────────────

  static plantillaVivienda1Piso(superficieM2: number): ParametrosCubicacion[] {
    const lado = Math.sqrt(superficieM2);
    return [
      { tipo: "movimiento_tierra_excavacion", largo: lado, ancho: lado, alto: 0.60 },
      { tipo: "fundacion_corrida", largo: lado * 4, ancho: 0.30, alto: 0.50, calcularArmadura: true },
      { tipo: "losa_hormigon", largo: lado, ancho: lado, alto: 0.15, calcularArmadura: true },
      { tipo: "albanileria_ladrillo", largo: lado * 4, alto: 2.80, espesorCm: 20, areaVanos: superficieM2 * 0.15 },
      { tipo: "techumbre_inclinada", largo: lado, ancho: lado, anguloGrados: 22 },
      { tipo: "revestimiento_ceramico", largo: 0, ancho: 0, cantidadDirecta: superficieM2 * 0.40 },
      { tipo: "revestimiento_pintura", largo: 0, ancho: 0, cantidadDirecta: lado * 4 * 2.80 },
    ];
  }

  static plantillaEdificioPisoTipo(superficiePisoM2: number): ParametrosCubicacion[] {
    const lado = Math.sqrt(superficiePisoM2);
    return [
      { tipo: "losa_hormigon", largo: lado, ancho: lado, alto: 0.20, calcularArmadura: true },
      { tipo: "viga_hormigon", largo: lado * 2, ancho: 0.30, alto: 0.50, calcularArmadura: true },
      { tipo: "pilar_hormigon", largo: 0.40, ancho: 0.40, alto: 2.80, calcularArmadura: true },
      { tipo: "albanileria_ladrillo", largo: lado * 6, alto: 2.80, espesorCm: 12, areaVanos: superficiePisoM2 * 0.20 },
      { tipo: "revestimiento_ceramico", largo: 0, ancho: 0, cantidadDirecta: superficiePisoM2 * 0.30 },
    ];
  }

  static plantillaBodegaIndustrial(largo: number, ancho: number): ParametrosCubicacion[] {
    return [
      { tipo: "movimiento_tierra_excavacion", largo, ancho, alto: 0.30 },
      { tipo: "zapata", largo: 1.20, ancho: 1.20, alto: 0.60, calcularArmadura: true },
      { tipo: "losa_hormigon", largo, ancho, alto: 0.15, calcularArmadura: false },
      { tipo: "techumbre_inclinada", largo, ancho, anguloGrados: 10 },
      { tipo: "revestimiento_pintura", largo: 0, ancho: 0, cantidadDirecta: (largo + ancho) * 2 * 6.0 },
    ];
  }

  // ────────────────────────────────────────────────────────────────────────────
  // DISPATCHER
  // ────────────────────────────────────────────────────────────────────────────

  static calcular(params: ParametrosCubicacion): ResultadoCubicacion {
    switch (params.tipo) {
      case "losa_hormigon":
      case "viga_hormigon":
      case "pilar_hormigon":
      case "fundacion_corrida":
      case "zapata":
        return this.calcHormigon(params);
      case "albanileria_ladrillo":
      case "albanileria_bloque":
        return this.calcAlbanileria(params);
      case "revestimiento_ceramico":
      case "revestimiento_pintura":
        return this.calcRevestimiento(params);
      case "movimiento_tierra_excavacion":
      case "movimiento_tierra_relleno":
        return this.calcMovTierra(params);
      case "techumbre_inclinada":
        return this.calcTechumbre(params);
      case "moldaje":
        return this.calcMoldaje(params);
      default:
        return {
          tipo: params.tipo,
          descripcion: `Partida no reconocida: ${params.tipo}`,
          unidad: "gl",
          cantidadNeta: 0,
          factorMerma: 0,
          cantidadTotal: 0,
        };
    }
}
}
