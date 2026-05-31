/**
 * MOTOR DE CUBICACIONES — Medición de Obras
 * Módulos: Hormigón, Albañilería, Revestimientos, Movimiento de Tierra, Techumbre, Moldaje
 * Normativa: NCh 353 (mermas), NCh 1156 (estructura), manual INN
 */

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
  areaVanos?: number;   // m² de puertas/ventanas a descontar
  espesorCm?: number;   // 12 o 20cm (determina ladrillo/m²)
  // Movimiento tierra
  factorEsponjamiento?: number; // 1.20 por defecto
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

// ── Factores de armadura por elemento (kg/m³) ── NCh 430 / manual
const ARMADURA_KG_M3: Record<string, number> = {
  losa:      85,   // losa maciza bidireccional
  viga:      120,  // viga rectangular
  pilar:     150,  // pilar cuadrado
  fundacion: 80,
  zapata:    60,
};

// ── Ladrillos / m² por espesor ──
const LADRILLOS_M2: Record<number, number> = {
  12: 33,  // ladrillo 12cm
  20: 25,  // ladrillo 20cm
  25: 20,
};

export class CubicacionEngine {

  // ────────────────────────────────────────────────────────────────────────────
  // HORMIGÓN
  // ────────────────────────────────────────────────────────────────────────────

  static calcHormigon(params: ParametrosCubicacion): ResultadoCubicacion {
    const { tipo, largo = 0, ancho = 0, alto = 0 } = params;
    const merma = 0.05;
    let volM3 = 0;
    let desc = "";
    let armaduraTipo = "losa";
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
        { descripcion: `Armadura acero A630-420H (${armaduraTipo})`, unidad: "kg", cantidad: Number(kgArmadura.toFixed(1)) },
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
  // ALBAÑILERÍA
  // ────────────────────────────────────────────────────────────────────────────

  static calcAlbanileria(params: ParametrosCubicacion): ResultadoCubicacion {
    const { largo = 0, alto = 0, areaVanos = 0, espesorCm = 12 } = params;
    const merma = 0.05;

    const areaBruta = largo * alto;
    const areaNeta = Math.max(0, areaBruta - areaVanos);
    const ladrillosM2 = LADRILLOS_M2[espesorCm] ?? 33;
    const ladrillosNeto = areaNeta * ladrillosM2;
    const ladrillosTotal = ladrillosNeto * (1 + merma);

    const desc = `Albañilería Ladrillo ${espesorCm}cm`;
    return {
      tipo: params.tipo, descripcion: desc, unidad: "m²",
      cantidadNeta: Number(areaNeta.toFixed(2)),
      factorMerma: merma,
      cantidadTotal: Number((areaNeta * (1 + merma)).toFixed(2)),
      subitems: [
        { descripcion: `Ladrillos (${ladrillosM2} un/m²)`, unidad: "un", cantidad: Math.ceil(ladrillosTotal) },
        { descripcion: "Mortero de pega (aprox. 0.04 m³/m²)", unidad: "m³", cantidad: Number((areaNeta * 0.04 * (1 + merma)).toFixed(3)) },
      ],
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // REVESTIMIENTOS
  // ────────────────────────────────────────────────────────────────────────────

  static calcRevestimiento(params: ParametrosCubicacion): ResultadoCubicacion {
    const { tipo, largo = 0, ancho = 0, alto = 0, areaVanos = 0, cantidadDirecta } = params;
    const merma = tipo === "revestimiento_ceramico" ? 0.10 : 0.05;

    let areaNeta = cantidadDirecta ?? (largo > 0 && ancho > 0 ? largo * ancho : largo * alto);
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
  // MOVIMIENTO DE TIERRA
  // ────────────────────────────────────────────────────────────────────────────

  static calcMovTierra(params: ParametrosCubicacion): ResultadoCubicacion {
    const { tipo, largo = 0, ancho = 0, alto = 0, factorEsponjamiento = 1.20 } = params;
    const volNeto = largo * ancho * alto;
    const volEsponjado = tipo === "movimiento_tierra_excavacion"
      ? volNeto * factorEsponjamiento
      : volNeto;

    const desc = tipo === "movimiento_tierra_excavacion"
      ? `Excavación a mano (factor esp. ${factorEsponjamiento})`
      : "Relleno y Compactación";

    return {
      tipo, descripcion: desc, unidad: "m³",
      cantidadNeta: Number(volNeto.toFixed(3)),
      factorMerma: factorEsponjamiento - 1,
      cantidadTotal: Number(volEsponjado.toFixed(3)),
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // TECHUMBRE
  // ────────────────────────────────────────────────────────────────────────────

  static calcTechumbre(params: ParametrosCubicacion): ResultadoCubicacion {
    const { largo = 0, ancho = 0, anguloGrados = 20 } = params;
    const merma = 0.05;
    // Área proyectada en planta
    const areaPlanta = largo * ancho;
    // Corrección por pendiente: A_inclinado = A_planta / cos(ángulo)
    const cosAngulo = Math.cos((anguloGrados * Math.PI) / 180);
    const areaInclinada = cosAngulo > 0 ? areaPlanta / cosAngulo : areaPlanta;
    const areaTotal = areaInclinada * (1 + merma);

    return {
      tipo: "techumbre_inclinada",
      descripcion: `Cubierta inclinada ${anguloGrados}° (cos=${cosAngulo.toFixed(3)})`,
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
      { tipo: "movimiento_tierra_excavacion", largo: lado, ancho: lado, alto: 0.60, factorEsponjamiento: 1.20 },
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
      { tipo: "movimiento_tierra_excavacion", largo, ancho, alto: 0.30, factorEsponjamiento: 1.20 },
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
