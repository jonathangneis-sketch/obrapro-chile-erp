/**
 * Cuadros de carga y cuadros resumen del Anexo 18.4 de RIC N°18.
 *
 * Fuente: Pliego Técnico Normativo RIC N°18, «Presentación de proyectos»,
 * puntos 6.3.16 (cuadros de carga, figuras 18.4.1 a 18.4.3), 6.3.17 (cuadro
 * resumen de cargas, figura 18.4.4, exigible «cuando exista más de un cuadro
 * de carga») y 6.3.18 (cuadro resumen de alimentadores, figura 18.4.5).
 *
 * Las columnas de abajo están copiadas de las figuras del anexo, con sus
 * mismos rótulos y agrupaciones. Este módulo es la ÚNICA fuente de los cuadros:
 * la pantalla y la memoria PDF los dibujan desde aquí, para que no puedan
 * discrepar entre sí.
 *
 * Reglas de honestidad:
 * - Un dato que el proyectista no declaró sale como «Por declarar», nunca
 *   relleno con un valor supuesto (antes «Motor N°» valía 1 en todas las filas
 *   y el térmico salía como «-» sin que nadie lo hubiera declarado).
 * - La designación del tablero sale «Sin registro» si no se declaró.
 * - El cuadro de calefacción lleva el encabezado «TDA» porque así lo imprime
 *   la figura 18.4.3 del pliego, aunque el cuadro resumen (figura 18.4.4) use
 *   la columna «T.D.C.». La discrepancia es del pliego; aquí se respeta el
 *   texto oficial de cada figura.
 *
 * Módulo puro: no lee reloj, azar ni estado.
 */

import type { RICType, TableroAuditResult } from "@/lib/engines/electric";

export const FUENTE_ANEXO_184 = "RIC N°18 Anexo 18.4";

/** Valor que no declaró el proyectista. Nunca se sustituye por un supuesto. */
export const POR_DECLARAR = "Por declarar";
/** Designación de tablero no declarada. */
export const SIN_REGISTRO = "Sin registro";

export type FiguraCuadro = "18.4.1" | "18.4.2" | "18.4.3";

/** Fase a la que se conecta el circuito (columna «FASE» de las figuras). */
export type FaseAsignada = "R" | "S" | "T" | "R-S-T";

/**
 * Encabezado de una figura. Las figuras del anexo tienen dos filas de título:
 * columnas simples que ocupan ambas filas y grupos («PROTECCIONES»,
 * «CANALIZACION») que se subdividen.
 */
export type Encabezado =
  | { tipo: "simple"; titulo: string; id: string }
  | { tipo: "grupo"; titulo: string; hijos: { titulo: string; id: string }[] };

export interface FilaCuadro {
  /** Número de circuito en el orden del tablero (el mismo del unilineal). */
  numero: number;
  /** Valor por id de columna; «Por declarar» si el dato no está. */
  celdas: Record<string, string>;
}

export interface CuadroFigura {
  figura: FiguraCuadro;
  /** Título tal como lo imprime el anexo. */
  titulo: string;
  /** Encabezado de la primera columna según la figura: TDA o TDF. */
  columnaTablero: string;
  /** Designación del tablero declarada, o «Sin registro». */
  designacion: string;
  encabezados: Encabezado[];
  filas: FilaCuadro[];
  /** Fila TOTAL del anexo: solo las columnas que el anexo totaliza. */
  total: Record<string, string>;
  /** Nota al pie que imprime la figura, cuando la tiene. */
  nota?: string;
}

const NOTA_ALUMBRADO =
  "Este cuadro es básico; en función a las necesidades, podrán suprimirse o agregarse otras columnas para identificar otros consumos de alumbrado no detallados en este modelo.";
const NOTA_FUERZA =
  "Este cuadro de cargas es básico; en función a las necesidades podrán agregarse otras columnas o eventualmente suprimirse las innecesarias en planos muy simples.";
const NOTA_RESUMEN_CARGAS =
  "De acuerdo a las necesidades pueden suprimirse columnas innecesarias.";

/** Columnas de la figura 18.4.1 — Cuadro de cargas de alumbrado. */
const ENCABEZADOS_ALUMBRADO: Encabezado[] = [
  { tipo: "simple", titulo: "CTO N°", id: "cto" },
  { tipo: "simple", titulo: "PORT.", id: "port" },
  { tipo: "simple", titulo: "ENCH", id: "ench" },
  { tipo: "simple", titulo: "OTROS", id: "otros" },
  { tipo: "simple", titulo: "TOTAL CENTROS", id: "totalCentros" },
  { tipo: "simple", titulo: "POTENCIA W", id: "potenciaW" },
  { tipo: "simple", titulo: "FASE", id: "fase" },
  {
    tipo: "grupo",
    titulo: "PROTECCIONES",
    hijos: [
      { titulo: "DIF.", id: "dif" },
      { titulo: "DISY.", id: "disy" },
    ],
  },
  {
    tipo: "grupo",
    titulo: "CANALIZACION",
    hijos: [
      { titulo: "COND. mm", id: "cond" },
      { titulo: "DUCTO Ø", id: "ducto" },
    ],
  },
  { tipo: "simple", titulo: "UBICACION", id: "ubicacion" },
];

/** Columnas de la figura 18.4.2 — Cuadro de cargas de fuerza. */
const ENCABEZADOS_FUERZA: Encabezado[] = [
  { tipo: "simple", titulo: "CTO N°", id: "cto" },
  {
    tipo: "grupo",
    titulo: "CANALIZACION",
    hijos: [
      { titulo: "COND. mm", id: "cond" },
      { titulo: "DUCTO Ø", id: "ducto" },
    ],
  },
  {
    tipo: "grupo",
    titulo: "TAB. DE COMANDOS PROTEC.",
    hijos: [
      { titulo: "DIF.", id: "dif" },
      { titulo: "DISY.", id: "disy" },
      { titulo: "TERM.", id: "term" },
    ],
  },
  { tipo: "simple", titulo: "MOTOR N°", id: "motorN" },
  { tipo: "simple", titulo: "In A", id: "inA" },
  { tipo: "simple", titulo: "FASE", id: "fase" },
  {
    tipo: "grupo",
    titulo: "POTENCIA",
    hijos: [
      { titulo: "H.P.", id: "hp" },
      { titulo: "KW.", id: "kw" },
    ],
  },
  {
    tipo: "grupo",
    titulo: "PARTIDA",
    hijos: [
      { titulo: "DIRECTA", id: "directa" },
      { titulo: "INDIRECTA", id: "indirecta" },
    ],
  },
  { tipo: "simple", titulo: "TOTAL", id: "totalKw" },
  { tipo: "simple", titulo: "UBICACION", id: "ubicacion" },
];

/** Columnas de la figura 18.4.3 — Cuadro de cargas de calefacción. */
const ENCABEZADOS_CALEFACCION: Encabezado[] = [
  { tipo: "simple", titulo: "CIRCUITO N°", id: "cto" },
  { tipo: "simple", titulo: "ARTEFACTOS", id: "artefactos" },
  { tipo: "simple", titulo: "ENCH.", id: "ench" },
  { tipo: "simple", titulo: "TOTAL CENTROS", id: "totalCentros" },
  { tipo: "simple", titulo: "POTENCIA W", id: "potenciaW" },
  { tipo: "simple", titulo: "FASE", id: "fase" },
  {
    tipo: "grupo",
    titulo: "PROTECCIONES",
    hijos: [
      { titulo: "DIF.", id: "dif" },
      { titulo: "DISY.", id: "disy" },
    ],
  },
  {
    tipo: "grupo",
    titulo: "CANALIZACION",
    hijos: [
      { titulo: "COND. mm", id: "cond" },
      { titulo: "DUCTO Ø", id: "ducto" },
    ],
  },
  { tipo: "simple", titulo: "UBICACION", id: "ubicacion" },
];

export const DEFINICION_FIGURA: Record<
  FiguraCuadro,
  {
    titulo: string;
    columnaTablero: string;
    encabezados: Encabezado[];
    nota?: string;
  }
> = {
  "18.4.1": {
    titulo: "CUADRO DE CARGAS DE ALUMBRADO",
    columnaTablero: "TDA",
    encabezados: ENCABEZADOS_ALUMBRADO,
    nota: NOTA_ALUMBRADO,
  },
  "18.4.2": {
    titulo: "CUADRO DE CARGAS DE FUERZA",
    columnaTablero: "TDF",
    encabezados: ENCABEZADOS_FUERZA,
    nota: NOTA_FUERZA,
  },
  "18.4.3": {
    titulo: "CUADRO DE CARGAS DE CALEFACCION",
    // La figura 18.4.3 del pliego imprime «TDA» en esta columna.
    columnaTablero: "TDA",
    encabezados: ENCABEZADOS_CALEFACCION,
  },
};

/** Ids de las columnas de una figura, en orden de lectura. */
export function columnasDeFigura(figura: FiguraCuadro): string[] {
  return DEFINICION_FIGURA[figura].encabezados.flatMap((e) =>
    e.tipo === "simple" ? [e.id] : e.hijos.map((h) => h.id),
  );
}

// ── Figura 18.4.4 — Cuadro resumen de cargas ────────────────────────────────

export interface FilaResumenCargas {
  designacion: string;
  cantidad: number;
  potenciaKw: number;
}

export interface BloqueResumenCargas {
  /** «T.D.A.», «T.D.F.» o «T.D.C.», como los imprime la figura 18.4.4. */
  tablero: string;
  /** «CANTIDAD CTOS.» o «CANTIDAD MOTORES U OTROS». */
  etiquetaCantidad: string;
  filas: FilaResumenCargas[];
  totales: { cantidad: number; potenciaKw: number };
}

export interface ResumenCargas {
  bloques: BloqueResumenCargas[];
  potenciaTotalKw: number;
  /**
   * RIC N°18 6.3.17: el cuadro resumen se exige «cuando exista más de un
   * cuadro de carga». Con un solo cuadro no es obligatorio.
   */
  exigible: boolean;
  nota: string;
}

// ── Figura 18.4.5 — Cuadro de resumen de alimentadores ──────────────────────

export const ENCABEZADOS_ALIMENTADORES: Encabezado[] = [
  {
    tipo: "grupo",
    titulo: "ALIMENTADOR O SUB ALIMENTADOR",
    hijos: [
      { titulo: "NOMBRE", id: "nombre" },
      { titulo: "DESDE", id: "desde" },
      { titulo: "HASTA", id: "hasta" },
    ],
  },
  {
    tipo: "grupo",
    titulo: "CONDUCTORES",
    hijos: [
      { titulo: "FASE mm2", id: "faseMm2" },
      { titulo: "NEUTRO mm2", id: "neutroMm2" },
      { titulo: "T.P. mm2", id: "tpMm2" },
    ],
  },
  { tipo: "simple", titulo: "TIPO AISLACION", id: "aislacion" },
  { tipo: "simple", titulo: "LONG. (mts)", id: "largo" },
  { tipo: "simple", titulo: "POTENCIA (kW)", id: "potenciaKw" },
  { tipo: "simple", titulo: "PROTECCION ASIGNADA (A)", id: "proteccionA" },
  { tipo: "simple", titulo: "Vp (V)", id: "vp" },
  {
    tipo: "grupo",
    titulo: "CANALIZACION",
    hijos: [
      { titulo: "DUCTO", id: "ducto" },
      { titulo: "EPC.", id: "epc" },
    ],
  },
];

export interface ResumenAlimentadores {
  encabezados: Encabezado[];
  filas: Record<string, string>[];
}

export interface CuadrosAnexo184 {
  cuadros: CuadroFigura[];
  resumenCargas: ResumenCargas;
  resumenAlimentadores: ResumenAlimentadores;
}

// ── Entradas declaradas ─────────────────────────────────────────────────────

/** Designación de cada tablero, declarada por el proyectista. */
export interface DesignacionTableros {
  tda?: string;
  tdf?: string;
  tdc?: string;
  adicionales?: Array<{
    tablero: string;
    etiquetaCantidad?: string;
    filas: Array<{
      designacion: string;
      cantidad: number;
      potenciaKw: number;
    }>;
  }>;
}

/** Datos del alimentador ya calculados o declarados. */
export interface AlimentadorAnexo184 {
  nombre?: string;
  desde?: string;
  hasta?: string;
  seccionFaseMm2?: number;
  seccionNeutroMm2?: number;
  seccionPEMm2?: number;
  tipoAislacion?: string;
  largoM?: number;
  potenciaKw?: number;
  proteccionA?: number;
  /** Caída de tensión del alimentador, en volts. */
  caidaV?: number;
  ducto?: string;
  epc?: string;
}

export interface EntradaCuadros {
  audit: Pick<
    TableroAuditResult,
    | "computedTablero"
    | "potenciaTotalWatts"
    | "potenciaDemandadaWatts"
    | "corrienteTotalAmp"
  >;
  tableros?: DesignacionTableros;
  alimentador?: AlimentadorAnexo184;
}

// ── Clasificación por figura ────────────────────────────────────────────────

/**
 * Figura del anexo en que se presenta un circuito.
 *
 * El alumbrado, los enchufes y los consumos especiales de uso doméstico van al
 * cuadro de alumbrado (figura 18.4.1), que tiene columnas PORT./ENCH/OTROS. Al
 * cuadro de fuerza (18.4.2) solo van los circuitos de fuerza motriz: por eso
 * un circuito especial se presenta ahí únicamente si declara datos de motor
 * (HP, kW de motor, In o tipo de partida). Antes todo «Circuito Especial»
 * —enchufes de cocina incluidos— caía en el cuadro de fuerza.
 */
export function figuraDeCircuito(c: {
  type: RICType;
  motorHp?: number;
  motorKw?: number;
  motorIn?: number;
  partida?: "Directa" | "Indirecta";
  figuraAnexo?: FiguraCuadro;
}): FiguraCuadro {
  if (c.figuraAnexo) return c.figuraAnexo;
  if (c.type === "CLIMATIZACION") return "18.4.3";
  if (c.type === "FUERZA" || c.type === "IRVE") return "18.4.2";
  const esMotor =
    (c.motorHp ?? 0) > 0 ||
    (c.motorKw ?? 0) > 0 ||
    (c.motorIn ?? 0) > 0 ||
    c.partida !== undefined;
  if (c.type === "INDUSTRIAL" && esMotor) return "18.4.2";
  return "18.4.1";
}

// ── Utilidades de formato ───────────────────────────────────────────────────

const entero = (n: number) => String(Math.round(n));
const decimales = (n: number, d: number) => n.toFixed(d);
const positivo = (n: number | undefined) =>
  typeof n === "number" && Number.isFinite(n) && n > 0 ? n : 0;
const texto = (v: string | undefined, falta = POR_DECLARAR) => {
  const t = (v ?? "").trim();
  return t === "" ? falta : t;
};

function ductoDe(canalizacionId: string): string {
  const pvc = /^pvc_(\d+)$/.exec(canalizacionId);
  if (pvc) return `PVC ${pvc[1]}`;
  const emt = /^emt_(\d+)$/.exec(canalizacionId);
  if (emt) {
    const mapa: Record<string, string> = {
      "12": 'EMT 1/2"',
      "34": 'EMT 3/4"',
      "1": 'EMT 1"',
    };
    return mapa[emt[1]] ?? POR_DECLARAR;
  }
  return POR_DECLARAR;
}

function designacionDe(
  figura: FiguraCuadro,
  tableros: DesignacionTableros | undefined,
): string {
  if (figura === "18.4.2") return texto(tableros?.tdf, SIN_REGISTRO);
  if (figura === "18.4.3") return texto(tableros?.tdc, SIN_REGISTRO);
  return texto(tableros?.tda, SIN_REGISTRO);
}

// ── Armado de los cuadros ───────────────────────────────────────────────────

export function cuadrosAnexo184(entrada: EntradaCuadros): CuadrosAnexo184 {
  const { audit, tableros, alimentador } = entrada;
  const t = audit.computedTablero;

  const porFigura: Record<FiguraCuadro, FilaCuadro[]> = {
    "18.4.1": [],
    "18.4.2": [],
    "18.4.3": [],
  };
  const sumas: Record<
    FiguraCuadro,
    { centros: number; potenciaW: number; hp: number; kw: number }
  > = {
    "18.4.1": { centros: 0, potenciaW: 0, hp: 0, kw: 0 },
    "18.4.2": { centros: 0, potenciaW: 0, hp: 0, kw: 0 },
    "18.4.3": { centros: 0, potenciaW: 0, hp: 0, kw: 0 },
  };

  t.circuits.forEach((c, i) => {
    const figura = figuraDeCircuito(c);
    const numero = i + 1;
    const dif = t.diferenciales.find((d) => d.circuitIds.includes(c.id));
    const polos = c.phases === 3 ? 4 : 2;
    const difTexto = dif
      ? `${polos}×${dif.capacidadAmp} A ${dif.sensibilidadMa} mA`
      : "—";
    const disyTexto = `${c.phases}×${c.disyuntorAmp} A`;
    const cond = `${c.sectionMm2} ${c.conductorTipo}`;
    const ducto = ductoDe(c.canalizacionId);
    const fase = texto(c.faseAsignada, c.phases === 3 ? "R-S-T" : POR_DECLARAR);
    const ubicacion = texto(c.name, POR_DECLARAR);
    const port = positivo(c.centrosPort);
    const ench = positivo(c.centrosEnch);
    const otros = positivo(c.centrosOtros);
    const centros = port + ench + otros;

    if (figura === "18.4.2") {
      const hp = positivo(c.motorHp);
      const kw = positivo(c.motorKw) || c.powerWatts / 1000;
      sumas["18.4.2"].hp += hp;
      sumas["18.4.2"].kw += kw;
      sumas["18.4.2"].potenciaW += c.powerWatts;
      porFigura["18.4.2"].push({
        numero,
        celdas: {
          cto: String(numero),
          cond,
          ducto,
          dif: difTexto,
          disy: disyTexto,
          term: texto(c.termico),
          motorN: texto(c.motorNumero),
          inA: positivo(c.motorIn) ? decimales(c.motorIn!, 1) : POR_DECLARAR,
          fase,
          hp: hp ? decimales(hp, 1) : POR_DECLARAR,
          kw: decimales(kw, 2),
          directa: c.partida === "Directa" ? "X" : "",
          indirecta: c.partida === "Indirecta" ? "X" : "",
          totalKw: decimales(kw, 2),
          ubicacion,
        },
      });
      return;
    }

    sumas[figura].centros += centros;
    sumas[figura].potenciaW += c.powerWatts;

    if (figura === "18.4.3") {
      porFigura["18.4.3"].push({
        numero,
        celdas: {
          cto: String(numero),
          // «ARTEFACTOS» de la figura 18.4.3: los centros que no son enchufe.
          artefactos: entero(port + otros),
          ench: entero(ench),
          totalCentros: entero(centros),
          potenciaW: entero(c.powerWatts),
          fase,
          dif: difTexto,
          disy: disyTexto,
          cond,
          ducto,
          ubicacion,
        },
      });
      return;
    }

    porFigura["18.4.1"].push({
      numero,
      celdas: {
        cto: String(numero),
        port: entero(port),
        ench: entero(ench),
        otros: entero(otros),
        totalCentros: entero(centros),
        potenciaW: entero(c.powerWatts),
        fase,
        dif: difTexto,
        disy: disyTexto,
        cond,
        ducto,
        ubicacion,
      },
    });
  });

  const cuadros: CuadroFigura[] = (
    ["18.4.1", "18.4.2", "18.4.3"] as const
  ).map((figura) => {
    const def = DEFINICION_FIGURA[figura];
    const s = sumas[figura];
    const total: Record<string, string> =
      figura === "18.4.2"
        ? {
            hp: s.hp ? decimales(s.hp, 1) : "",
            kw: decimales(s.kw, 2),
            totalKw: decimales(s.kw, 2),
          }
        : {
            totalCentros: entero(s.centros),
            potenciaW: entero(s.potenciaW),
          };
    return {
      figura,
      titulo: def.titulo,
      columnaTablero: def.columnaTablero,
      designacion: designacionDe(figura, tableros),
      encabezados: def.encabezados,
      filas: porFigura[figura],
      total,
      ...(def.nota ? { nota: def.nota } : {}),
    };
  });

  return {
    cuadros,
    resumenCargas: resumenDeCargas(cuadros, audit, tableros),
    resumenAlimentadores: resumenDeAlimentadores(alimentador),
  };
}

/**
 * Figura 18.4.4. Un bloque por tablero (T.D.A., T.D.F., T.D.C. y adicionales) con la
 * designación, la cantidad y la potencia de cada grupo de circuitos. La
 * potencia total es la instalada del tablero.
 */
function resumenDeCargas(
  cuadros: CuadroFigura[],
  audit: EntradaCuadros["audit"],
  tableros?: DesignacionTableros,
): ResumenCargas {
  const de = (f: FiguraCuadro) => cuadros.find((c) => c.figura === f)!;
  const kwDe = (c: CuadroFigura, id: "potenciaW" | "totalKw") =>
    id === "potenciaW"
      ? c.filas.reduce((s, x) => s + Number(x.celdas.potenciaW || 0), 0) / 1000
      : c.filas.reduce((s, x) => s + Number(x.celdas.totalKw || 0), 0);

  const alumbrado = de("18.4.1");
  const fuerza = de("18.4.2");
  const clima = de("18.4.3");

  const bloque = (
    tablero: string,
    etiquetaCantidad: string,
    cuadro: CuadroFigura,
    kw: number,
  ): BloqueResumenCargas => {
    const filas: FilaResumenCargas[] = cuadro.filas.map((f) => ({
      designacion: f.celdas.ubicacion,
      cantidad: 1,
      potenciaKw:
        Number(f.celdas.totalKw ?? NaN) ||
        Number(f.celdas.potenciaW || 0) / 1000,
    }));
    return {
      tablero,
      etiquetaCantidad,
      filas,
      totales: { cantidad: filas.length, potenciaKw: kw },
    };
  };

  const bloques: BloqueResumenCargas[] = [
    bloque("T.D.A.", "CANTIDAD CTOS.", alumbrado, kwDe(alumbrado, "potenciaW")),
    bloque(
      "T.D.F.",
      "CANTIDAD MOTORES U OTROS",
      fuerza,
      kwDe(fuerza, "totalKw"),
    ),
    bloque("T.D.C.", "CANTIDAD CTOS.", clima, kwDe(clima, "potenciaW")),
  ];

  if (tableros?.adicionales) {
    for (const ad of tableros.adicionales) {
      const potenciaKw = ad.filas.reduce((s, f) => s + f.potenciaKw, 0);
      const cantidad = ad.filas.reduce((s, f) => s + f.cantidad, 0);
      bloques.push({
        tablero: ad.tablero,
        etiquetaCantidad: ad.etiquetaCantidad || "CANTIDAD CTOS.",
        filas: ad.filas,
        totales: { cantidad, potenciaKw },
      });
    }
  }

  const conCuadros =
    cuadros.filter((c) => c.filas.length > 0).length +
    (tableros?.adicionales?.length ?? 0);
  const potenciaAdicionalKw = (tableros?.adicionales ?? []).reduce(
    (acc, ad) => acc + ad.filas.reduce((s, f) => s + f.potenciaKw, 0),
    0,
  );

  return {
    bloques,
    potenciaTotalKw: audit.potenciaTotalWatts / 1000 + potenciaAdicionalKw,
    exigible: conCuadros > 1,
    nota: NOTA_RESUMEN_CARGAS,
  };
}

/** Figura 18.4.5. Sin alimentador declarado, la tabla va vacía (sin filas). */
function resumenDeAlimentadores(
  a: AlimentadorAnexo184 | undefined,
): ResumenAlimentadores {
  if (!a) return { encabezados: ENCABEZADOS_ALIMENTADORES, filas: [] };
  const num = (n: number | undefined, d = 0) =>
    typeof n === "number" && Number.isFinite(n) ? decimales(n, d) : POR_DECLARAR;
  return {
    encabezados: ENCABEZADOS_ALIMENTADORES,
    filas: [
      {
        nombre: texto(a.nombre, "Alimentador"),
        desde: texto(a.desde),
        hasta: texto(a.hasta),
        faseMm2: num(a.seccionFaseMm2, 1),
        neutroMm2: num(a.seccionNeutroMm2, 1),
        tpMm2: num(a.seccionPEMm2, 1),
        aislacion: texto(a.tipoAislacion),
        largo: num(a.largoM, 1),
        potenciaKw: num(a.potenciaKw, 2),
        proteccionA: num(a.proteccionA, 0),
        vp: num(a.caidaV, 2),
        ducto: texto(a.ducto),
        epc: texto(a.epc),
      },
    ],
  };
}
