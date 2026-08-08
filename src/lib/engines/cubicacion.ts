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
  DENSIDAD_ACERO_KG_M3,
  ESPONJAMIENTO_DEFAULT,
  FACTOR_ESPONJAMIENTO,
  FACTOR_COMPACTACION,
  LADRILLOS_POR_ESPESOR,
  MERMA_ACERO_ESTRUCTURAL,
  MERMA_CERAMICO,
  MERMA_HORMIGON,
  MERMA_LADRILLO,
  MERMA_MINIMA_NCH353,
  UMBRAL_VANO_ALBANILERIA_M2,
  anguloAPendientePct,
  factorPendiente,
  type TipoTerreno,
  type TipoBase,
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
  factorMerma: number; // 0.05 = 5%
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
  | "moldaje"
  // ── Lote 1 — obras civiles (jul-2026) ──────────────────────────────────
  | "radier"
  | "muro_contencion"
  | "escalera_hormigon"
  | "excavacion_zanja"
  | "pavimento_capa"
  | "movimiento_tierra_perfiles"
  | "acero_estructural_perfil";

/** Sección transversal de un perfil topográfico (movimiento de tierras vial). */
export interface SeccionPerfil {
  /** Área de CORTE de la sección (m²). */
  corteM2: number;
  /** Área de RELLENO/terraplén de la sección (m²). */
  rellenoM2: number;
  /** Distancia (m) hasta la sección SIGUIENTE. La última sección puede ir en 0. */
  distM: number;
}

export interface ParametrosCubicacion {
  tipo: TipoElement;
  largo?: number; // m
  ancho?: number; // m
  alto?: number; // m
  anguloGrados?: number; // para techumbre
  // Albañilería
  areaVanos?: number; // m² de puertas/ventanas (NCh353: descuenta solo si > 3 m²)
  espesorCm?: number; // 12 o 20cm (determina ladrillo/m²)
  // Movimiento tierra
  factorEsponjamiento?: number; // default MOP tierra común 1.25
  tipoTerreno?: TipoTerreno; // selecciona esponjamiento por tipo (MOP §3.7)
  // Armadura
  calcularArmadura?: boolean;
  // Revestimientos / medición directa
  cantidadDirecta?: number; // m² directo sin L×A
  factorMerma?: number; // override merma por defecto
  // ── Lote 1 — obras civiles ──────────────────────────────────────────────
  espesorCapaM?: number; // radier / pavimento: espesor de la capa (m)
  cuantiaArmaduraKgM3?: number; // override cuantía de acero (kg/m³)
  mallaKgM2?: number; // radier: malla ACMA (kg/m²), ej. C92 ≈ 1.55
  // Muro de contención (pantalla + zapata)
  alturaPantallaM?: number; // altura de la pantalla del muro (m)
  espesorPantallaM?: number; // espesor medio de la pantalla (m)
  anchoZapataM?: number; // ancho de la zapata (m)
  altoZapataM?: number; // alto/espesor de la zapata (m)
  // Escalera de hormigón
  huellaM?: number; // huella del peldaño (m)
  contrahuellaM?: number; // contrahuella del peldaño (m)
  nPeldanos?: number; // número de peldaños
  anchoEscaleraM?: number; // ancho útil de la escalera (m)
  espesorLosaM?: number; // espesor de la losa inclinada de apoyo (m)
  // Excavación de zanja
  profundidadM?: number; // profundidad de la zanja (m)
  // Pavimento por capa
  tipoBase?: TipoBase; // base_granular | sub_base | carpeta_asfaltica | solado
  // Movimiento de tierras por perfiles
  secciones?: SeccionPerfil[]; // secciones transversales ordenadas
  // Acero estructural (perfil). Prioridad: pesoLinealKgM > areaSeccionCm2 >
  // (desarrolloM × espesorPerfilM). Todos derivan del mismo peso teórico.
  pesoLinealKgM?: number; // kg/m del catálogo (CINTAC/ICHA) si se conoce
  areaSeccionCm2?: number; // área de la sección transversal (cm²)
  desarrolloM?: number; // ancho desarrollado de la plancha (m) — perfiles plegados
  espesorPerfilM?: number; // espesor de la plancha (m) — perfiles plegados
  designacionPerfil?: string; // ej. "IPE 200", "Perfil C 100x50x2", "L 40x40x3"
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
    let subitems: { descripcion: string; unidad: string; cantidad: number }[] =
      [];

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
        {
          descripcion: `Armadura acero A630-420H (${armaduraTipo}, ${ARMADURA_KG_M3[armaduraTipo]} kg/m³ ref. NCh430)`,
          unidad: "kg",
          cantidad: Number(kgArmadura.toFixed(1)),
        },
      ];
    }

    return {
      tipo,
      descripcion: desc,
      unidad: "m³",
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
    const descuentoVanos = areaVanos > UMBRAL_VANO_ALBANILERIA_M2 ? areaVanos : 0;
    const areaNeta = Math.max(0, areaBruta - descuentoVanos);
    const ladrillosM2 =
      LADRILLOS_POR_ESPESOR[espesorCm] ?? LADRILLOS_POR_ESPESOR[12];
    const ladrillosTotal = areaNeta * ladrillosM2 * (1 + merma);

    const notaVano =
      areaVanos > 0 && areaVanos <= UMBRAL_VANO_ALBANILERIA_M2
        ? ` (vano ${areaVanos}m² ≤ ${UMBRAL_VANO_ALBANILERIA_M2}m² → sin descuento NCh353)`
        : "";

    const desc = `Albañilería Ladrillo ${espesorCm}cm${notaVano}`;
    return {
      tipo: params.tipo,
      descripcion: desc,
      unidad: "m²",
      cantidadNeta: Number(areaNeta.toFixed(2)),
      factorMerma: merma,
      cantidadTotal: Number((areaNeta * (1 + merma)).toFixed(2)),
      subitems: [
        {
          descripcion: `Ladrillos (${ladrillosM2} un/m² — NCh353)`,
          unidad: "un",
          cantidad: Math.ceil(ladrillosTotal),
        },
        {
          descripcion: "Mortero de pega (aprox. 0.04 m³/m²)",
          unidad: "m³",
          cantidad: Number((areaNeta * 0.04 * (1 + merma)).toFixed(3)),
        },
      ],
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // REVESTIMIENTOS
  // ────────────────────────────────────────────────────────────────────────────

  static calcRevestimiento(params: ParametrosCubicacion): ResultadoCubicacion {
    const {
      tipo,
      largo = 0,
      ancho = 0,
      alto = 0,
      areaVanos = 0,
      cantidadDirecta,
    } = params;
    const merma =
      tipo === "revestimiento_ceramico" ? MERMA_CERAMICO : MERMA_MINIMA_NCH353;

    let areaNeta =
      cantidadDirecta ??
      (largo > 0 && ancho > 0 ? largo * ancho : largo * alto);
    // En revestimientos el vano SÍ se descuenta siempre (no se reviste el hueco);
    // la ley de vanos NCh353 aplica a la cubicación del MURO, no del acabado.
    areaNeta = Math.max(0, areaNeta - (areaVanos ?? 0));
    const areaTotal = areaNeta * (1 + merma);

    const desc =
      tipo === "revestimiento_ceramico"
        ? `Revestimiento Cerámico`
        : `Pintura/Revestimiento`;

    return {
      tipo,
      descripcion: desc,
      unidad: "m²",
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
    const factorEsponjamiento =
      params.factorEsponjamiento ?? ESPONJAMIENTO_DEFAULT;
    const volNeto = largo * ancho * alto;
    const volEsponjado =
      tipo === "movimiento_tierra_excavacion"
        ? volNeto * factorEsponjamiento
        : volNeto;

    const desc =
      tipo === "movimiento_tierra_excavacion"
        ? `Excavación (esponjamiento ${factorEsponjamiento}× — MOP §3.7)`
        : "Relleno y Compactación";

    return {
      tipo,
      descripcion: desc,
      unidad: "m³",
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
    const factorReutilizacion = 1.1; // 10% pérdida por reutilización

    // Superficie en contacto con hormigón (simplificada — caras laterales + fondo)
    let superficieContacto = 0;
    if (params.tipo === "losa_hormigon") {
      superficieContacto = largo * ancho; // solo fondo
    } else if (params.tipo === "viga_hormigon") {
      superficieContacto = 2 * (alto * largo) + ancho * largo; // 3 caras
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
  // LOTE 1 — OBRAS CIVILES (jul-2026)
  // ────────────────────────────────────────────────────────────────────────────

  /** Radier / losa sobre terreno: volumen m³ + malla ACMA. */
  static calcRadier(params: ParametrosCubicacion): ResultadoCubicacion {
    const { largo = 0, ancho = 0, cantidadDirecta } = params;
    const espesor = params.espesorCapaM ?? 0.1; // 10 cm típico
    const merma = MERMA_HORMIGON;
    const area = cantidadDirecta ?? largo * ancho;
    const volNeto = area * espesor;
    const volTotal = volNeto * (1 + merma);

    // Malla electrosoldada ACMA — default C92 (≈1.55 kg/m²); +10% por traslapo.
    const mallaKgM2 = params.mallaKgM2 ?? 1.55;
    const mallaKg = area * mallaKgM2 * 1.1;

    return {
      tipo: "radier",
      descripcion: `Radier e=${(espesor * 100).toFixed(0)}cm`,
      unidad: "m³",
      cantidadNeta: Number(volNeto.toFixed(3)),
      factorMerma: merma,
      cantidadTotal: Number(volTotal.toFixed(3)),
      subitems: [
        {
          descripcion: `Malla ACMA (${mallaKgM2} kg/m² + 10% traslapo)`,
          unidad: "kg",
          cantidad: Number(mallaKg.toFixed(1)),
        },
      ],
    };
  }

  /**
   * Muro de contención de hormigón armado: pantalla + zapata.
   * Volumen = (altura_pantalla × espesor_pantalla + ancho_zapata × alto_zapata) × largo.
   * Armadura por cuantía de muro (~90 kg/m³ ref. NCh430, override disponible).
   */
  static calcMuroContencion(params: ParametrosCubicacion): ResultadoCubicacion {
    const { largo = 0 } = params;
    const hPant = params.alturaPantallaM ?? 0;
    const ePant = params.espesorPantallaM ?? 0.3;
    const bZap = params.anchoZapataM ?? 0;
    const hZap = params.altoZapataM ?? 0.4;
    const merma = MERMA_HORMIGON;

    const areaPantalla = hPant * ePant;
    const areaZapata = bZap * hZap;
    const volNeto = (areaPantalla + areaZapata) * largo;
    const volTotal = volNeto * (1 + merma);

    const cuantia = params.cuantiaArmaduraKgM3 ?? 90; // kg/m³ muro de contención
    const kgArmadura = volNeto * cuantia;

    return {
      tipo: "muro_contencion",
      descripcion: `Muro de contención H=${hPant}m (pantalla ${(ePant * 100).toFixed(0)}cm + zapata ${(bZap * 100).toFixed(0)}×${(hZap * 100).toFixed(0)}cm)`,
      unidad: "m³",
      cantidadNeta: Number(volNeto.toFixed(3)),
      factorMerma: merma,
      cantidadTotal: Number(volTotal.toFixed(3)),
      subitems: [
        {
          descripcion: `Armadura acero A630-420H (${cuantia} kg/m³ ref. NCh430)`,
          unidad: "kg",
          cantidad: Number(kgArmadura.toFixed(1)),
        },
      ],
    };
  }

  /**
   * Escalera de hormigón: losa inclinada de apoyo + peldaños (prismas triangulares).
   * Vol = losa_inclinada + Σ peldaños. Armadura por cuantía de losa.
   */
  static calcEscalera(params: ParametrosCubicacion): ResultadoCubicacion {
    const huella = params.huellaM ?? 0.28;
    const contra = params.contrahuellaM ?? 0.18;
    const n = params.nPeldanos ?? 0;
    const ancho = params.anchoEscaleraM ?? 1.0;
    const espLosa = params.espesorLosaM ?? 0.15;
    const merma = MERMA_HORMIGON;

    // Largo inclinado de la losa = hipotenusa del desarrollo total.
    const largoHoriz = n * huella;
    const alturaTotal = n * contra;
    const largoInclinado = Math.sqrt(
      largoHoriz * largoHoriz + alturaTotal * alturaTotal,
    );
    const volLosa = largoInclinado * ancho * espLosa;

    // Peldaños: prisma triangular por escalón = (huella × contrahuella / 2) × ancho.
    const volPeldanos = (huella * contra) / 2 * ancho * n;

    const volNeto = volLosa + volPeldanos;
    const volTotal = volNeto * (1 + merma);

    const cuantia = params.cuantiaArmaduraKgM3 ?? ARMADURA_KG_M3.losa;
    const kgArmadura = volNeto * cuantia;

    return {
      tipo: "escalera_hormigon",
      descripcion: `Escalera H/C ${(huella * 100).toFixed(0)}/${(contra * 100).toFixed(0)}cm, ${n} peldaños, ancho ${ancho}m`,
      unidad: "m³",
      cantidadNeta: Number(volNeto.toFixed(3)),
      factorMerma: merma,
      cantidadTotal: Number(volTotal.toFixed(3)),
      subitems: [
        {
          descripcion: `Armadura acero A630-420H (${cuantia} kg/m³ ref. NCh430)`,
          unidad: "kg",
          cantidad: Number(kgArmadura.toFixed(1)),
        },
      ],
    };
  }

  /** Excavación de zanja (fundaciones/instalaciones): L×ancho×profundidad × esponjamiento. */
  static calcExcavacionZanja(
    params: ParametrosCubicacion,
  ): ResultadoCubicacion {
    const { largo = 0, ancho = 0 } = params;
    const prof = params.profundidadM ?? params.alto ?? 0;
    const factor =
      params.factorEsponjamiento ??
      (params.tipoTerreno
        ? FACTOR_ESPONJAMIENTO[params.tipoTerreno]
        : ESPONJAMIENTO_DEFAULT);

    const volNeto = largo * ancho * prof;
    const volEsponjado = volNeto * factor;

    return {
      tipo: "excavacion_zanja",
      descripcion: `Excavación de zanja ${(ancho * 100).toFixed(0)}cm × prof ${prof}m (esponj. ${factor}× MOP §3.7)`,
      unidad: "m³",
      cantidadNeta: Number(volNeto.toFixed(3)),
      factorMerma: factor - 1,
      cantidadTotal: Number(volEsponjado.toFixed(3)),
      subitems: [
        {
          descripcion: "Volumen a retiro (esponjado)",
          unidad: "m³",
          cantidad: Number(volEsponjado.toFixed(3)),
        },
      ],
    };
  }

  /**
   * Pavimento por capa (base/subbase/carpeta): volumen compactado de diseño y
   * volumen de compra (afectado por factor de compactación MOP §3.703).
   */
  static calcPavimentoCapa(params: ParametrosCubicacion): ResultadoCubicacion {
    const { largo = 0, ancho = 0, cantidadDirecta } = params;
    const espesor = params.espesorCapaM ?? 0.2;
    const area = cantidadDirecta ?? largo * ancho;
    const tipoBase: TipoBase = params.tipoBase ?? "base_granular";
    const factorCompra = FACTOR_COMPACTACION[tipoBase];

    const volCompactado = area * espesor;
    const volCompra = volCompactado * factorCompra;

    return {
      tipo: "pavimento_capa",
      descripcion: `Pavimento ${tipoBase.replace(/_/g, " ")} e=${(espesor * 100).toFixed(0)}cm`,
      unidad: "m³",
      cantidadNeta: Number(volCompactado.toFixed(3)),
      factorMerma: factorCompra - 1,
      cantidadTotal: Number(volCompra.toFixed(3)),
      subitems: [
        {
          descripcion: `Material de compra (factor compactación ×${factorCompra} — MOP §3.703)`,
          unidad: "m³",
          cantidad: Number(volCompra.toFixed(3)),
        },
      ],
    };
  }

  /**
   * Movimiento de tierras por perfiles transversales (obra vial).
   * Método de las áreas medias: V = Σ Lᵢ · (Aᵢ + Aᵢ₊₁) / 2 entre secciones
   * consecutivas, por separado para corte y relleno (Manual MOP Vol.2).
   * Es una aproximación de anteproyecto; para proyecto definitivo se usa el
   * método del prismoide sobre superficies digitales (TIN).
   */
  static calcMovTierraPerfiles(
    params: ParametrosCubicacion,
  ): ResultadoCubicacion {
    const secciones = params.secciones ?? [];
    const factorEsp =
      params.factorEsponjamiento ??
      (params.tipoTerreno
        ? FACTOR_ESPONJAMIENTO[params.tipoTerreno]
        : ESPONJAMIENTO_DEFAULT);

    let volCorte = 0;
    let volRelleno = 0;
    for (let i = 0; i < secciones.length - 1; i++) {
      const L = secciones[i].distM;
      volCorte += (L * (secciones[i].corteM2 + secciones[i + 1].corteM2)) / 2;
      volRelleno +=
        (L * (secciones[i].rellenoM2 + secciones[i + 1].rellenoM2)) / 2;
    }

    const volCorteEsponjado = volCorte * factorEsp;

    return {
      tipo: "movimiento_tierra_perfiles",
      descripcion: `Mov. de tierras por perfiles (${secciones.length} secciones, áreas medias — MOP Vol.2)`,
      unidad: "m³",
      cantidadNeta: Number(volCorte.toFixed(2)),
      factorMerma: factorEsp - 1,
      cantidadTotal: Number(volCorteEsponjado.toFixed(2)),
      subitems: [
        {
          descripcion: "Corte a retiro (esponjado)",
          unidad: "m³",
          cantidad: Number(volCorteEsponjado.toFixed(2)),
        },
        {
          descripcion: "Relleno / terraplén (compactado)",
          unidad: "m³",
          cantidad: Number(volRelleno.toFixed(2)),
        },
        {
          descripcion: "Balance (corte neto − relleno)",
          unidad: "m³",
          cantidad: Number((volCorte - volRelleno).toFixed(2)),
        },
      ],
    };
  }

  /**
   * Acero estructural (perfil): peso en kg por su peso teórico.
   * peso_lineal = pesoLinealKgM (catálogo CINTAC/ICHA) ó área×densidad ó
   * desarrollo×espesor×densidad. kg_total = largo × peso_lineal × (1 + merma).
   * Fuente: densidad 7850 kg/m³ (NCh203). Ver DENSIDAD_ACERO_KG_M3.
   */
  static calcAceroPerfil(params: ParametrosCubicacion): ResultadoCubicacion {
    const { largo = 0 } = params;
    const merma = params.factorMerma ?? MERMA_ACERO_ESTRUCTURAL;

    let pesoLinealKgM = 0;
    let fuente = "";
    if (params.pesoLinealKgM && params.pesoLinealKgM > 0) {
      pesoLinealKgM = params.pesoLinealKgM;
      fuente = "catálogo";
    } else if (params.areaSeccionCm2 && params.areaSeccionCm2 > 0) {
      // cm² → m²: ÷10000; × densidad kg/m³ → kg/m.
      pesoLinealKgM = (params.areaSeccionCm2 / 10000) * DENSIDAD_ACERO_KG_M3;
      fuente = "área sección";
    } else if (
      params.desarrolloM &&
      params.espesorPerfilM &&
      params.desarrolloM > 0 &&
      params.espesorPerfilM > 0
    ) {
      pesoLinealKgM =
        params.desarrolloM * params.espesorPerfilM * DENSIDAD_ACERO_KG_M3;
      fuente = "desarrollo×espesor";
    }

    const kgNeto = largo * pesoLinealKgM;
    const kgTotal = kgNeto * (1 + merma);
    const desig = params.designacionPerfil ?? "Perfil de acero";

    return {
      tipo: "acero_estructural_perfil",
      descripcion: `${desig} (${pesoLinealKgM.toFixed(2)} kg/m · ${fuente || "sin datos"})`,
      unidad: "kg",
      cantidadNeta: Number(kgNeto.toFixed(2)),
      factorMerma: merma,
      cantidadTotal: Number(kgTotal.toFixed(2)),
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PLANTILLAS TIPOLÓGICAS
  // ────────────────────────────────────────────────────────────────────────────

  static plantillaVivienda1Piso(superficieM2: number): ParametrosCubicacion[] {
    const lado = Math.sqrt(superficieM2);
    return [
      {
        tipo: "movimiento_tierra_excavacion",
        largo: lado,
        ancho: lado,
        alto: 0.6,
      },
      {
        tipo: "fundacion_corrida",
        largo: lado * 4,
        ancho: 0.3,
        alto: 0.5,
        calcularArmadura: true,
      },
      {
        tipo: "losa_hormigon",
        largo: lado,
        ancho: lado,
        alto: 0.15,
        calcularArmadura: true,
      },
      {
        tipo: "albanileria_ladrillo",
        largo: lado * 4,
        alto: 2.8,
        espesorCm: 20,
        areaVanos: superficieM2 * 0.15,
      },
      {
        tipo: "techumbre_inclinada",
        largo: lado,
        ancho: lado,
        anguloGrados: 22,
      },
      {
        tipo: "revestimiento_ceramico",
        largo: 0,
        ancho: 0,
        cantidadDirecta: superficieM2 * 0.4,
      },
      {
        tipo: "revestimiento_pintura",
        largo: 0,
        ancho: 0,
        cantidadDirecta: lado * 4 * 2.8,
      },
    ];
  }

  static plantillaEdificioPisoTipo(
    superficiePisoM2: number,
  ): ParametrosCubicacion[] {
    const lado = Math.sqrt(superficiePisoM2);
    return [
      {
        tipo: "losa_hormigon",
        largo: lado,
        ancho: lado,
        alto: 0.2,
        calcularArmadura: true,
      },
      {
        tipo: "viga_hormigon",
        largo: lado * 2,
        ancho: 0.3,
        alto: 0.5,
        calcularArmadura: true,
      },
      {
        tipo: "pilar_hormigon",
        largo: 0.4,
        ancho: 0.4,
        alto: 2.8,
        calcularArmadura: true,
      },
      {
        tipo: "albanileria_ladrillo",
        largo: lado * 6,
        alto: 2.8,
        espesorCm: 12,
        areaVanos: superficiePisoM2 * 0.2,
      },
      {
        tipo: "revestimiento_ceramico",
        largo: 0,
        ancho: 0,
        cantidadDirecta: superficiePisoM2 * 0.3,
      },
    ];
  }

  static plantillaBodegaIndustrial(
    largo: number,
    ancho: number,
  ): ParametrosCubicacion[] {
    return [
      { tipo: "movimiento_tierra_excavacion", largo, ancho, alto: 0.3 },
      {
        tipo: "zapata",
        largo: 1.2,
        ancho: 1.2,
        alto: 0.6,
        calcularArmadura: true,
      },
      {
        tipo: "losa_hormigon",
        largo,
        ancho,
        alto: 0.15,
        calcularArmadura: false,
      },
      { tipo: "techumbre_inclinada", largo, ancho, anguloGrados: 10 },
      {
        tipo: "revestimiento_pintura",
        largo: 0,
        ancho: 0,
        cantidadDirecta: (largo + ancho) * 2 * 6.0,
      },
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
      case "radier":
        return this.calcRadier(params);
      case "muro_contencion":
        return this.calcMuroContencion(params);
      case "escalera_hormigon":
        return this.calcEscalera(params);
      case "excavacion_zanja":
        return this.calcExcavacionZanja(params);
      case "pavimento_capa":
        return this.calcPavimentoCapa(params);
      case "movimiento_tierra_perfiles":
        return this.calcMovTierraPerfiles(params);
      case "acero_estructural_perfil":
        return this.calcAceroPerfil(params);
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
