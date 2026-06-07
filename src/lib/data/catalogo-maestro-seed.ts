/**
 * catalogo-maestro-seed.ts — ObraPro Chile
 * Datos reales extraídos de la Biblioteca del Constructor (Tatan)
 *
 * Fuentes:
 *   - Rendimientos MO: Manual Referencial Académico (731 partidas, HD/Un)
 *   - Precios SC MO:   JPQ UTEM — Agosto 2024 (30 ítems)
 *   - APUs Reales:     Edificio Ñuñoa 2024 — Presto/EEPP (271 APUs)
 *
 * IMPORTANTE: Precios referenciales. Actualizar periódicamente.
 * Usar ResourceSnapshot al insertar recurso en APU.
 * @see src/lib/engines/apuEngine.ts
 */

// =============================================================================
// TIPOS
// =============================================================================

export type TipoRecurso = "MAT" | "MO" | "EQP" | "SC";

export interface RendimientoMO {
  codigo: string;
  descripcion: string;
  unidad: string;
  rendimientos: Array<{ cargo: string; HD_por_unidad: number }>;
  hdTotal: number;
}

export interface PrecioMO {
  item: string;
  capitulo: string;
  descripcion: string;
  unidad: string;
  precio_neto_clp: number;
  vigencia: string;
}

export interface RecursoCatalogo {
  codigo: string;
  descripcion: string;
  unidad: string;
  precio_referencial_clp: number;
  tipo: TipoRecurso;
  fuente: string;
}

export interface APUSeed {
  codigo: string;
  capitulo: string;
  subcapitulo: string;
  descripcion: string;
  unidad: string;
  precio_unitario_clp: number;
  recursos: Array<{
    codigo: string;
    descripcion: string;
    unidad: string;
    cantidad: number;
    precio_clp: number;
    tipo: TipoRecurso;
  }>;
  fuente: string;
}

export interface EEPPPartida {
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  pu_uf: number;
  total_uf: number;
  avance: {
    pct_acumulado: number;
    uf_acumulada: number;
    pct_anterior: number;
    uf_anterior: number;
    pct_actual: number;
    uf_actual: number;
  };
}

export interface EEPPOrdinario {
  numero: number;
  proyecto: string;
  fecha: string;
  uf_base_clp: number;
  oferta: {
    costo_directo_uf: number;
    gastos_generales_pct: number;
    utilidad_pct: number;
    iva_pct: number;
    total_uf: number;
  };
  condiciones: {
    anticipo_pct: number;
    retencion_pct: number;
  };
  partidas: EEPPPartida[];
  resumen: {
    ep_acumulado_uf: number;
    ep_anterior_uf: number;
    ep_actual_uf: number;
    devolucion_anticipo_uf: number;
    retencion_uf: number;
    total_a_pago_uf: number;
    iva_uf: number;
    total_con_iva_uf: number;
  };
}
// =============================================================================
// 1. RENDIMIENTOS DE MANO DE OBRA — REFERENCIALES (HD/Unidad)
//    duracion_dias = cubicacion / hdTotal  (para motor CPM/Gantt)
// =============================================================================

export const RENDIMIENTOS_MO_REFERENCIALES: RendimientoMO[] = [
  { codigo: "AB 00802", descripcion: "TRAZADOS Y NIVELES (2 USOS)", unidad: "mt", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.025 }, { cargo: "MAESTRO DE PRIMERA", HD_por_unidad: 0.05 }], hdTotal: 0.075 },
  { codigo: "AC 00796", descripcion: "CIERRO DE MADERA h=1.8 mt  (2 USOS)", unidad: "mt", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.136 }, { cargo: "CARPINTERO", HD_por_unidad: 0.073 }], hdTotal: 0.209 },
  { codigo: "AD 00299", descripcion: "POSTE DE LUZ (CUARTON PINO)", unidad: "uni", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.07 }], hdTotal: 0.07 },
  { codigo: "AD 00797", descripcion: "INSTAL.PROVISORIA DE AGUA (2 USOS)", unidad: "mt", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.01 }, { cargo: "GASFITER PRIMERA", HD_por_unidad: 0.02 }], hdTotal: 0.03 },
  { codigo: "AD 00850", descripcion: "CASETA PRE-FAB. CUIDADOR 2 m2", unidad: "uni", rendimientos: [{ cargo: "MAESTRO DE PRIMERA", HD_por_unidad: 2.0 }], hdTotal: 2.0 },
  { codigo: "AD 00851", descripcion: "GALPON-TALLER S/FORRAR 180M2 APROX.", unidad: "m2", rendimientos: [{ cargo: "MAESTRO DE PRIMERA", HD_por_unidad: 0.3 }], hdTotal: 0.3 },
  { codigo: "AD 00852", descripcion: "LETRINA 1.2X1 mts. (1 USO)", unidad: "uni", rendimientos: [{ cargo: "GASFITER PRIMERA", HD_por_unidad: 2.0 }], hdTotal: 2.0 },
  { codigo: "BA 00102", descripcion: "CAMA DE RIPIO 10 cm S/COMP.", unidad: "m2", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.022 }], hdTotal: 0.022 },
  { codigo: "BA 00117", descripcion: "EXCAVACION GRAL.A MANO TERR.SEMI-DURO", unidad: "m3", rendimientos: [{ cargo: "EXCAVADOR", HD_por_unidad: 0.4 }], hdTotal: 0.4 },
  { codigo: "BA 00139", descripcion: "EXCAVACION GRAL.A MANO TERR.BLANDO", unidad: "m3", rendimientos: [{ cargo: "EXCAVADOR", HD_por_unidad: 0.28 }], hdTotal: 0.28 },
  { codigo: "BA 00157", descripcion: "RELLENO CON BOLON", unidad: "m3", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.33 }], hdTotal: 0.33 },
  { codigo: "BA 00159", descripcion: "ACARREO CARRETILLA A 50 mt", unidad: "m3", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.184 }], hdTotal: 0.184 },
  { codigo: "BA 00163", descripcion: "RELLENO APISON. A MANO C/EMPR.E=20CM", unidad: "m2", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.043 }], hdTotal: 0.043 },
  { codigo: "BA 00164", descripcion: "CARGUIO CARRETILLA-CAMION 20 mt", unidad: "m3", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.3 }], hdTotal: 0.3 },
  { codigo: "BA 00166", descripcion: "ESPARCIMIENTO RELLENO HASTA 20CM ESP", unidad: "m2", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.011 }], hdTotal: 0.011 },
  { codigo: "BA 00169", descripcion: "APISONADO 10 cm A MANO", unidad: "m2", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.02 }], hdTotal: 0.02 },
  { codigo: "BA 00172", descripcion: "EMPAREJADO A MANO", unidad: "m2", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.03 }], hdTotal: 0.03 },
  { codigo: "BA 00190", descripcion: "CARGUIO A CAMION", unidad: "m3", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "BA 00258", descripcion: "EXCAV-CARGUIO A MANO TRANSP.BOTADERO", unidad: "m3", rendimientos: [{ cargo: "EXCAVADOR", HD_por_unidad: 0.411 }], hdTotal: 0.411 },
  { codigo: "BA 00531", descripcion: "PALEO MATERIAL 1-3MTS", unidad: "m3", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "BA 00532", descripcion: "ACARREO CARRETILLA A 10 mt", unidad: "m3", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.079 }], hdTotal: 0.079 },
  { codigo: "BA 00533", descripcion: "ACARREO CARRETILLA A 30 mt", unidad: "m3", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.131 }], hdTotal: 0.131 },
  { codigo: "BA 00963", descripcion: "ACARREO CARRETILLA A 20 mt", unidad: "m3", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.105 }], hdTotal: 0.105 },
  { codigo: "BA 00964", descripcion: "ACARREO CARRETILLA  A 100 mt", unidad: "m3", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.315 }], hdTotal: 0.315 },
  { codigo: "BA 00965", descripcion: "ESPARCIMIENTO RELLENOS E=10 CM", unidad: "m2", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.007 }], hdTotal: 0.007 },
  { codigo: "BA 00966", descripcion: "EXCAVACION TERR.BLANDO A=1MT H=0-2MT.", unidad: "m3", rendimientos: [{ cargo: "EXCAVADOR", HD_por_unidad: 0.21 }], hdTotal: 0.21 },
  { codigo: "BA 00967", descripcion: "EXCAVACION TERR.BLANDO A=1MT H=2-4MT.", unidad: "m3", rendimientos: [{ cargo: "EXCAVADOR", HD_por_unidad: 0.32 }], hdTotal: 0.32 },
  { codigo: "BA 00968", descripcion: "EXCAVACION TERR.SEMIDURO A=1M H=0-2MT.", unidad: "m3", rendimientos: [{ cargo: "EXCAVADOR", HD_por_unidad: 0.26 }], hdTotal: 0.26 },
  { codigo: "BA 00969", descripcion: "EXCAVACION TERR.SEMIDURO A=1M H=2-4MT", unidad: "m3", rendimientos: [{ cargo: "EXCAVADOR", HD_por_unidad: 0.44 }], hdTotal: 0.44 },
  { codigo: "BA 00970", descripcion: "EXCAVACION TERR.DURO A=1MT H=0-2MT.", unidad: "m3", rendimientos: [{ cargo: "EXCAVADOR", HD_por_unidad: 0.37 }], hdTotal: 0.37 },
  { codigo: "BA 00971", descripcion: "EXCAVACION TERR.DURO A=1MT H=2-4MT.", unidad: "m3", rendimientos: [{ cargo: "EXCAVADOR", HD_por_unidad: 0.59 }], hdTotal: 0.59 },
  { codigo: "BA 00973", descripcion: "EXCAVACION TERR.MUY DURO A=1M H=0-2M", unidad: "m3", rendimientos: [{ cargo: "EXCAVADOR", HD_por_unidad: 0.8 }], hdTotal: 0.8 },
  { codigo: "BA 00975", descripcion: "ESPARCIMIENTOS RELLENOS E=30 CM.", unidad: "m2", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.014 }], hdTotal: 0.014 },
  { codigo: "CA 00100", descripcion: "EMPLANTILLADO 42KG/C/M3", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 0.8 }], hdTotal: 0.8 },
  { codigo: "CA 00200", descripcion: "HORMIG. 170KG/C/M3 S/B. DESP.", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 0.9 }], hdTotal: 0.9 },
  { codigo: "CA 00203", descripcion: "HORMIG. 300 KG/C/M3 VIG/LOSA", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 0.95 }], hdTotal: 0.95 },
  { codigo: "CA 00204", descripcion: "HORMIG. 340 KG/C/M3 VIG/LOSA", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 1.0 }], hdTotal: 1.0 },
  { codigo: "CA 00205", descripcion: "HORMIG. 170KG/C/M3 0.2 B/D.", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 0.85 }], hdTotal: 0.85 },
  { codigo: "CA 00206", descripcion: "HORMIG. 170KG/C/M3 0.3 B/D.", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 0.8 }], hdTotal: 0.8 },
  { codigo: "CA 00207", descripcion: "HORMIG. 140 KG/C/M3", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 0.9 }], hdTotal: 0.9 },
  { codigo: "CA 00208", descripcion: "RADIER DE 0.10 212 KG/C/M3", unidad: "m2", rendimientos: [{ cargo: "ALBAÑIL + 1 AYUD", HD_por_unidad: 0.06 }], hdTotal: 0.06 },
  { codigo: "CA 00209", descripcion: "RADIER DE 0.10 170 KG/C/M3", unidad: "m2", rendimientos: [{ cargo: "ALBAÑIL + 1 AYUD", HD_por_unidad: 0.06 }], hdTotal: 0.06 },
  { codigo: "CA 00210", descripcion: "RADIER DE 0.07 212 KG/C/M3", unidad: "m2", rendimientos: [{ cargo: "ALBAÑIL + 1 AYUD", HD_por_unidad: 0.05 }], hdTotal: 0.05 },
  { codigo: "CA 00211", descripcion: "RADIER DE 0.07 170 KG/C/M3", unidad: "m2", rendimientos: [{ cargo: "ALBAÑIL + 1 AYUD", HD_por_unidad: 0.05 }], hdTotal: 0.05 },
  { codigo: "CA 00212", descripcion: "HORMIG. 450 KG/C/M3", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 1.0 }], hdTotal: 1.0 },
  { codigo: "CA 00213", descripcion: "HORMIG. 400 KG/C/M3", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 1.0 }], hdTotal: 1.0 },
  { codigo: "CA 00219", descripcion: "HORMIG. 225 KG/C/M3", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 0.95 }], hdTotal: 0.95 },
  { codigo: "CA 00279", descripcion: "HORMIG. 255 KG/C/M3", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 0.95 }], hdTotal: 0.95 },
  { codigo: "CA 00357", descripcion: "PAVIMENTO e=15 CM, HORMIGON P42", unidad: "m3", rendimientos: [{ cargo: "INSTALACION HORM. PAVIM. e=15", HD_por_unidad: 1.0 }], hdTotal: 1.0 },
  { codigo: "CA 00457", descripcion: "HORMIG. 212 KG/C/M3", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 0.95 }], hdTotal: 0.95 },
  { codigo: "CA 00678", descripcion: "HORMIG. 127KG/C/M3", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 0.9 }], hdTotal: 0.9 },
  { codigo: "CA 03042", descripcion: "HORMIGON LIVIANO 14kg/cm2", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 1.2 }], hdTotal: 1.2 },
  { codigo: "CA 03043", descripcion: "HORMIGON LIVIANO 20kg/cm2", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 1.2 }], hdTotal: 1.2 },
  { codigo: "CA 03044", descripcion: "HORMIGON LIVIANO 23kg/cm2", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 1.2 }], hdTotal: 1.2 },
  { codigo: "CA 03045", descripcion: "HORMIGON LIVIANO 59kg/cm2", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 1.2 }], hdTotal: 1.2 },
  { codigo: "CA 03047", descripcion: "HORMIGON LIVIANO 33kg/cm2", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 1.2 }], hdTotal: 1.2 },
  { codigo: "CA 03048", descripcion: "HORMIGON LIVIANO 38kg/cm2", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 1.2 }], hdTotal: 1.2 },
  { codigo: "CA 03049", descripcion: "HORMIGON LIVIANO 48kg/cm2", unidad: "m3", rendimientos: [{ cargo: "CONCRETERO", HD_por_unidad: 1.2 }], hdTotal: 1.2 },
  { codigo: "CC 00355", descripcion: "PUENTE DE ADHERENCIA", unidad: "m2", rendimientos: [{ cargo: "AYUD. ALBAÑIL", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "DA 00101", descripcion: "DESCIMBRE MOLDAJE", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO", HD_por_unidad: 0.02 }], hdTotal: 0.02 },
  { codigo: "DA 00280", descripcion: "MOLD.SOBREC.30CM(3USOS)", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1/2 AYUD", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "DA 00282", descripcion: "MOLD.SOBREC. 50CM (3USOS)", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1/2 AYUD", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "DA 00285", descripcion: "MOLD.PILAR-ESQ 20CM (3USOS)", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1/2 AYUD", HD_por_unidad: 0.12 }], hdTotal: 0.12 },
  { codigo: "DA 00287", descripcion: "MOLD.PILAR-TER 20CM (3USOS)", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1/2 AYUD", HD_por_unidad: 0.11 }], hdTotal: 0.11 },
  { codigo: "DA 00289", descripcion: "MOLD.PILAR-ENC-2MUR 20CM(3 USOS)", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1/2 AYUD", HD_por_unidad: 0.11 }], hdTotal: 0.11 },
  { codigo: "DA 00291", descripcion: "MOLD.PILAR-ENC-3MUR 20CM(3 USOS)", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1/2 AYUD", HD_por_unidad: 0.13 }], hdTotal: 0.13 },
  { codigo: "DA 00293", descripcion: "MOLD.PILAR-ENC-4MUR 20CM(3 USOS)", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1/2 AYUD", HD_por_unidad: 0.14 }], hdTotal: 0.14 },
  { codigo: "DA 00295", descripcion: "MOLD.PILAR-AISLADO 20CM(3USOS)", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1/2 AYUD", HD_por_unidad: 0.12 }], hdTotal: 0.12 },
  { codigo: "DA 00978", descripcion: "DESMOLDANTE PARA MADERA SIKA FORM", unidad: "m2", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.03 }], hdTotal: 0.03 },
  { codigo: "DA 01030", descripcion: "MOLDAJE CADENA 20x30cm(2,5 uso FABR.", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1/2 AYUD", HD_por_unidad: 0.12 }], hdTotal: 0.12 },
  { codigo: "DA 01033", descripcion: "MOLDAJE VIGAS  15x30cm2,5 uso FABR.", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1/2 AYUD", HD_por_unidad: 0.14 }], hdTotal: 0.14 },
  { codigo: "DA 01036", descripcion: "MOLDAJE DE LOSAS (2,5 usos)", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1/2 AYUD", HD_por_unidad: 0.14 }], hdTotal: 0.14 },
  { codigo: "DA 01053", descripcion: "APLICACION DESMOLDANTE SOBRE MADERA", unidad: "m2", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.03 }], hdTotal: 0.03 },
  { codigo: "DA 03880", descripcion: "MOLDAJE INTERIOR CAMARA INSPECC.CIRCULAR", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.33 }], hdTotal: 0.33 },
  { codigo: "DA 03881", descripcion: "MOLDAJE DOS CARAS CAMARA INSPEC.CIRCULAR", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 1.1 }], hdTotal: 1.1 },
  { codigo: "DB 00803", descripcion: "CARRERAS CIMIENTOS (5 USOS)", unidad: "mt", rendimientos: [{ cargo: "MAESTRO DE PRIMERA", HD_por_unidad: 0.06 }], hdTotal: 0.06 },
  { codigo: "DB 00807", descripcion: "CARRERAS SOBRECIMIENTO (5 USOS)", unidad: "mt", rendimientos: [{ cargo: "MAESTRO DE PRIMERA", HD_por_unidad: 0.06 }], hdTotal: 0.06 },
  { codigo: "DB 00808", descripcion: "CARRERAS MUROS,VIGAS Y LOSAS 5 USOS", unidad: "mt", rendimientos: [{ cargo: "MAESTRO DE PRIMERA", HD_por_unidad: 0.08 }], hdTotal: 0.08 },
  { codigo: "EA 00848", descripcion: "ENFIERRADURA D=25mm A 44-28", unidad: "kg", rendimientos: [{ cargo: "ENFIERRADOR + AYUD", HD_por_unidad: 0.007 }], hdTotal: 0.007 },
  { codigo: "EA 00958", descripcion: "ENFIERRADURA D=8 MM. A 44-28", unidad: "kg", rendimientos: [{ cargo: "ENFIERRADOR + AYUD", HD_por_unidad: 0.014 }], hdTotal: 0.014 },
  { codigo: "EA 00959", descripcion: "ENFIERRADURA D=10 MM. A 44-28", unidad: "kg", rendimientos: [{ cargo: "ENFIERRADOR + AYUD", HD_por_unidad: 0.012 }], hdTotal: 0.012 },
  { codigo: "EA 00960", descripcion: "ENFIERRADURA D=12 MM. A 44-28", unidad: "kg", rendimientos: [{ cargo: "ENFIERRADOR + AYUD", HD_por_unidad: 0.011 }], hdTotal: 0.011 },
  { codigo: "EA 00961", descripcion: "ENFIERRADURA D=16 MM. A 44-28", unidad: "kg", rendimientos: [{ cargo: "ENFIERRADOR + AYUD", HD_por_unidad: 0.01 }], hdTotal: 0.01 },
  { codigo: "EA 00962", descripcion: "ENFIERRADURA D=18 MM. A 44-28", unidad: "kg", rendimientos: [{ cargo: "ENFIERRADOR + AYUD", HD_por_unidad: 0.01 }], hdTotal: 0.01 },
  { codigo: "EA 01023", descripcion: "ENFIERRADURA D=6mm  A 44-28", unidad: "kg", rendimientos: [{ cargo: "ENFIERRADOR + AYUD", HD_por_unidad: 0.016 }], hdTotal: 0.016 },
  { codigo: "EA 02124", descripcion: "ENFIERRADURA D=22mm A-44-28", unidad: "Kg", rendimientos: [{ cargo: "ENFIERRADOR + AYUD", HD_por_unidad: 0.008 }], hdTotal: 0.008 },
  { codigo: "EB 00353", descripcion: "PERFORACIONES EN FUNDACIONES", unidad: "uni", rendimientos: [{ cargo: "AYUD. CARPINTERO", HD_por_unidad: 0.125 }], hdTotal: 0.125 },
  { codigo: "EB 00354", descripcion: "INSTALACION ANCLAJES", unidad: "uni", rendimientos: [{ cargo: "MAESTRO DE PRIMERA", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "FA 00080", descripcion: "ALBANILERIA(L.MURALLA) e=20 cm", unidad: "m2", rendimientos: [{ cargo: "ALBANIL + 1/2 AYUD", HD_por_unidad: 0.12 }], hdTotal: 0.12 },
  { codigo: "FA 00081", descripcion: "ALBANILERIA(L.FISCAL) e=15", unidad: "m2", rendimientos: [{ cargo: "ALBANIL + 1/2 AYUD", HD_por_unidad: 0.11 }], hdTotal: 0.11 },
  { codigo: "FA 00082", descripcion: "ALBANILERIA PANDERETA", unidad: "m2", rendimientos: [{ cargo: "ALBANIL + 1/2 AYUD", HD_por_unidad: 0.12 }], hdTotal: 0.12 },
  { codigo: "FA 00084", descripcion: "ALBANILERIA REJILLA STAND.CANTE.1/C", unidad: "m2", rendimientos: [{ cargo: "ALBANIL + 1/2 AYUD", HD_por_unidad: 0.13 }], hdTotal: 0.13 },
  { codigo: "FA 00085", descripcion: "ALBANILERIA REJILLA STAND CANTE.2/C", unidad: "m2", rendimientos: [{ cargo: "ALBANIL + 1/2 AYUD", HD_por_unidad: 0.16 }], hdTotal: 0.16 },
  { codigo: "FA 00087", descripcion: "ALBANILERIA LAD.REJILLA SUPER FLACO", unidad: "m2", rendimientos: [{ cargo: "ALBANIL + 1/2 AYUD", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "FA 00096", descripcion: "ALBANILERIA(BLOQUE DE CEM) e=19 cm", unidad: "m2", rendimientos: [{ cargo: "ALBANIL + 1/2 AYUD", HD_por_unidad: 0.13 }], hdTotal: 0.13 },
  { codigo: "FA 00097", descripcion: "ALBANILERIA(BLOQUE DE CEM) e=9 cm", unidad: "m2", rendimientos: [{ cargo: "ALBANIL + 1/2 AYUD", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "FA 00098", descripcion: "ALBANILERIA(BLOQUE DE CEM) e=14 cm", unidad: "m2", rendimientos: [{ cargo: "ALBANIL + 1/2 AYUD", HD_por_unidad: 0.12 }], hdTotal: 0.12 },
  { codigo: "FA 00099", descripcion: "ALBANILERIA(BLOQUE DE CEM) e=19 cm", unidad: "m2", rendimientos: [{ cargo: "ALBANIL + 1/2 AYUD", HD_por_unidad: 0.14 }], hdTotal: 0.14 },
  { codigo: "FA 00979", descripcion: "ALBANILERIA LADRILLO TITAN", unidad: "m2", rendimientos: [{ cargo: "ALBANIL + 1/2 AYUD", HD_por_unidad: 0.115 }], hdTotal: 0.115 },
  { codigo: "FA 01068", descripcion: "PAND.LAD.MUR.PIL.DE LAD.Y BARDA 2.2", unidad: "ml", rendimientos: [{ cargo: "ALBANIL + 1/2 AYUD", HD_por_unidad: 0.3 }], hdTotal: 0.3 },
  { codigo: "FA 01069", descripcion: "PAND.LAD.FISC.PIL.DE LAD.Y BARDA 2.2", unidad: "ml", rendimientos: [{ cargo: "ALBANIL + 1/2 AYUD", HD_por_unidad: 0.3 }], hdTotal: 0.3 },
  { codigo: "FB 00809", descripcion: "MURO DE PIEDRA NATURAL d= 10 cms.", unidad: "m2", rendimientos: [{ cargo: "ALBANIL + 1/2 AYUD", HD_por_unidad: 0.5 }], hdTotal: 0.5 },
  { codigo: "FC 02129", descripcion: "L.TRALIX L=3MT SC. 250Kg/M2 EE=72cms", unidad: "m2", rendimientos: [{ cargo: "MAESTRO DE SEGUNDA", HD_por_unidad: 0.02 }, { cargo: "AYUD. ALBAÑIL", HD_por_unidad: 0.04 }], hdTotal: 0.06 },
  { codigo: "FC 02130", descripcion: "L.TRALIX L=3MT SC 250Kg/M2 EE=44cms", unidad: "m2", rendimientos: [{ cargo: "MAESTRO DE SEGUNDA", HD_por_unidad: 0.02 }, { cargo: "AYUD. ALBAÑIL", HD_por_unidad: 0.04 }], hdTotal: 0.06 },
  { codigo: "GA 00527", descripcion: "ESTRUCTURA METALICA SEMIPESADA", unidad: "kg", rendimientos: [{ cargo: "SOLDADOR EST.METALICA", HD_por_unidad: 0.01 }], hdTotal: 0.01 },
  { codigo: "GA 00528", descripcion: "ESTRUCTURA METALICA LIVIANA", unidad: "kg", rendimientos: [{ cargo: "SOLDADOR EST.METALICA", HD_por_unidad: 0.018 }], hdTotal: 0.018 },
  { codigo: "GB 00113", descripcion: "PUERTA METALICA 0,85x2,15", unidad: "uni", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.14 }, { cargo: "ALBAÑIL", HD_por_unidad: 0.26 }, { cargo: "CERRAJERO ACERO", HD_por_unidad: 0.45 }], hdTotal: 0.85 },
  { codigo: "HA 00328", descripcion: "TABIQUERIA PIE/DER A 0.5MT", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.06 }], hdTotal: 0.06 },
  { codigo: "HA 00329", descripcion: "TABIQUERIA PIE/DER A 0.60MT", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.06 }], hdTotal: 0.06 },
  { codigo: "HA 00330", descripcion: "TABIQUERIA PIE/DER A 1MT", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.05 }], hdTotal: 0.05 },
  { codigo: "HA 00331", descripcion: "TABIQUE TRIPLEX(VOLCANITA)", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO TERMINACION+AYUD", HD_por_unidad: 0.04 }], hdTotal: 0.04 },
  { codigo: "HA 00332", descripcion: "TABIQUE REAL VOLCANITA", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO TERMINACION+AYUD", HD_por_unidad: 0.05 }], hdTotal: 0.05 },
  { codigo: "HA 00334", descripcion: "TABIQUE DUPLEX LAMINADO", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO TERMINACION+AYUD", HD_por_unidad: 0.07 }], hdTotal: 0.07 },
  { codigo: "HA 01001", descripcion: "TABIQUE DE MASISA TIPO PANEL 24mm", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "HA 01002", descripcion: "TABIQUE DE MASISA TIPO PANEL 32mm", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.09 }], hdTotal: 0.09 },
  { codigo: "HA 01003", descripcion: "TABIQUE DE MASISA TIPO PANEL 45mm", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "HA 01048", descripcion: "TABIQUE ISOMUR", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO TERMINACION+AYUD", HD_por_unidad: 0.07 }], hdTotal: 0.07 },
  { codigo: "HA 02029", descripcion: "TABIQUE BEPOLITA HL 70mm", unidad: "m2", rendimientos: [{ cargo: "SOLDADOR + AYUD 1°", HD_por_unidad: 0.022 }], hdTotal: 0.022 },
  { codigo: "HA 02033", descripcion: "TABIQUE ERACLIT", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "HA 02060", descripcion: "TABIQUE VOLCOMETAL C/VOLC.RH 1 CARA E=90", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "HB 00054", descripcion: "CORNISA 1/2 CAÑA DESN", unidad: "mt", rendimientos: [{ cargo: "JORNALERO", HD_por_unidad: 0.02 }, { cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.03 }], hdTotal: 0.05 },
  { codigo: "HB 00168", descripcion: "CORNISA AMERICANA 12x56", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.03 }], hdTotal: 0.03 },
  { codigo: "HB 00174", descripcion: "GUARDAPOLVO PINO, 1x3''", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "HB 00278", descripcion: "GUARDAPOLVO EUCALIPTUS 1''x5''", unidad: "ml", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "HB 00300", descripcion: "PILAR DE ROBLE 5''x5''", unidad: "uni", rendimientos: [{ cargo: "CARPINTERO TERMINACION+AYUD", HD_por_unidad: 0.3 }], hdTotal: 0.3 },
  { codigo: "HB 00301", descripcion: "PILAR DE RAULI 5''x5''", unidad: "uni", rendimientos: [{ cargo: "CARPINTERO TERMINACION+AYUD", HD_por_unidad: 0.3 }], hdTotal: 0.3 },
  { codigo: "HB 00302", descripcion: "PILAR DE COIGUE 5''x5''", unidad: "uni", rendimientos: [{ cargo: "CARPINTERO TERMINACION+AYUD", HD_por_unidad: 0.3 }], hdTotal: 0.3 },
  { codigo: "HB 00440", descripcion: "GUARDAPOLVO MAD.LAUREL c/CUARTO RODO", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.03 }], hdTotal: 0.03 },
  { codigo: "HB 00458", descripcion: "GUARDAPOLVO MAD.RAULI c/CUARTO RODON", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.04 }, { cargo: "AYUD. CARPINTERO TERMI.", HD_por_unidad: 0.04 }], hdTotal: 0.08 },
  { codigo: "HB 00666", descripcion: "CUBREJUNTA DE BRONCE PULIDO", unidad: "uni", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.09 }], hdTotal: 0.09 },
  { codigo: "HB 00672", descripcion: "PASAMANO ESCALA 100X50 CINTAC", unidad: "mt", rendimientos: [{ cargo: "CERRAJERO ACERO", HD_por_unidad: 0.2 }], hdTotal: 0.2 },
  { codigo: "HB 00800", descripcion: "CUBREJUNTA C/CHAFLAN 9x30mm.", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "HB 00821", descripcion: "CUBREJUNTA COLLERIN 9x16mm.", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.02 }], hdTotal: 0.02 },
  { codigo: "HB 00841", descripcion: "CUBREJUNTA COLLERIN 9x20mm", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.02 }], hdTotal: 0.02 },
  { codigo: "HB 00842", descripcion: "CUBREJUNTA PILASTRA 12x45mm", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "HB 00843", descripcion: "JUNQUILLO 1/2 CANA 20x20mm", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "HB 00844", descripcion: "JUNQUILLO 1/2 CANA 28x28mm", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "HB 00845", descripcion: "JUNQUILLO 1/4 RODON 15x15mm.", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "HB 00846", descripcion: "JUNQUILLO 1/4 RODON 20x20mm", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "HB 00910", descripcion: "CUBREJUNTA C/RODON 9x30mm.", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "HB 00954", descripcion: "CUARTO RODON 3/4'' LAUREL", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO", HD_por_unidad: 0.01 }], hdTotal: 0.01 },
  { codigo: "HB 00955", descripcion: "CUARTO RODON 3/4'' RAULI", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO", HD_por_unidad: 0.01 }], hdTotal: 0.01 },
  { codigo: "HB 00956", descripcion: "CUARTO RODON 1'' LAUREL", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO", HD_por_unidad: 0.01 }], hdTotal: 0.01 },
  { codigo: "HB 00957", descripcion: "CUARTO RODON 1'' RAULI", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO", HD_por_unidad: 0.01 }], hdTotal: 0.01 },
  { codigo: "HB 03001", descripcion: "GUARDAPOLVO RODON 12x45mm.", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "HB 03002", descripcion: "GUARDAPOLVO RODON 12x70mm.", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "HB 03027", descripcion: "GUARDAPOLVO CHAFLAN 12x45mm.", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "HB 03028", descripcion: "GUARDAPOLVO CHAFLAN 12x70mm.", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "HB 03029", descripcion: "GUARDAPOLVO CHAFLAN CANTERIA 12x45mm.", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "HB 03030", descripcion: "GUARDAPOLVO CHAFLAN CANTERIA 12x70mm.", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "IA 00126", descripcion: "ENVIGADO 2X4 60CM S/ANC.", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.05 }], hdTotal: 0.05 },
  { codigo: "IA 00127", descripcion: "ENVIGADO 2X5 60CM S/ANC.", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.06 }], hdTotal: 0.06 },
  { codigo: "IA 00128", descripcion: "ENVIGADO 2X6 60CM S/ANC.", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.06 }], hdTotal: 0.06 },
  { codigo: "IA 00129", descripcion: "ENVIGADO 2X7 60CM S/ANC.", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.07 }], hdTotal: 0.07 },
  { codigo: "IA 00130", descripcion: "ENVIGADO 2X8 60CM S/ANC.", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.07 }], hdTotal: 0.07 },
  { codigo: "IA 00131", descripcion: "ENVIGADO 2X10 60cm. S/ANC.", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "IA 00303", descripcion: "LIMATON 2''x8'' UNION TABLA CLAVO", unidad: "ml", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "IA 00306", descripcion: "LIMAHOYA 2''x8'', PINO TABLA CLAVO", unidad: "ml", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.12 }], hdTotal: 0.12 },
  { codigo: "IA 00308", descripcion: "VIGA CUMBRERA 2''x10'', RAULI", unidad: "ml", rendimientos: [{ cargo: "CARPINTERO TERMINACION+AYUD", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "IA 00309", descripcion: "VIGA CUMBRERA 2x8, RAULI S/PILAR", unidad: "ml", rendimientos: [{ cargo: "CARPINTERO TERMINACION+AYUD", HD_por_unidad: 0.08 }], hdTotal: 0.08 },
  { codigo: "IA 00310", descripcion: "VIGA PINO OREGON 2''x5'' VISTA", unidad: "ml", rendimientos: [{ cargo: "CARPINTERO TERMINACION+AYUD", HD_por_unidad: 0.07 }], hdTotal: 0.07 },
  { codigo: "IA 00311", descripcion: "VIGA PINO OREGON 2''x6'' VISTA", unidad: "ml", rendimientos: [{ cargo: "CARPINTERO TERMINACION+AYUD", HD_por_unidad: 0.07 }], hdTotal: 0.07 },
  { codigo: "IA 00312", descripcion: "VIGA PINO OREGON 2''x8'' VISTA", unidad: "ml", rendimientos: [{ cargo: "CARPINTERO TERMINACION+AYUD", HD_por_unidad: 0.08 }], hdTotal: 0.08 },
  { codigo: "IA 00313", descripcion: "VIGA PINO OREGON 3''x10'' VISTA", unidad: "ml", rendimientos: [{ cargo: "CARPINTERO TERMINACION+AYUD", HD_por_unidad: 0.09 }], hdTotal: 0.09 },
  { codigo: "IA 00314", descripcion: "VIGA VISTA 2x8 ROBLE SOBRE PILAR", unidad: "uni", rendimientos: [{ cargo: "CARPINTERO TERMINACION+AYUD", HD_por_unidad: 0.08 }], hdTotal: 0.08 },
  { codigo: "IA 00315", descripcion: "VIGA VISTA 2x8 COIGUE S/PILAR", unidad: "uni", rendimientos: [{ cargo: "CARPINTERO TERMINACION+AYUD", HD_por_unidad: 0.08 }], hdTotal: 0.08 },
  { codigo: "IA 00316", descripcion: "LIMATON GALV. D=40cms #26", unidad: "mt", rendimientos: [{ cargo: "HOJALATERO + AYUD", HD_por_unidad: 0.05 }], hdTotal: 0.05 },
  { codigo: "IA 00317", descripcion: "LIMATON GALV. D=30cms #26", unidad: "ml", rendimientos: [{ cargo: "HOJALATERO + AYUD", HD_por_unidad: 0.05 }], hdTotal: 0.05 },
  { codigo: "IA 00336", descripcion: "COSTANERAS PINO 2''x2''", unidad: "ml", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.013 }], hdTotal: 0.013 },
  { codigo: "IA 00337", descripcion: "COSTANERAS PINO 2''x3''", unidad: "ml", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.013 }], hdTotal: 0.013 },
  { codigo: "IA 00338", descripcion: "SOLERA PINO 2''x4'' SOBRE CADENA", unidad: "ml", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.025 }], hdTotal: 0.025 },
  { codigo: "IA 00481", descripcion: "ENMAD.TECH PEND. 10% TIJ=45CM", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "IA 00482", descripcion: "ENMAD.TECH. PEND 25% TIJ=120CM", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.05 }], hdTotal: 0.05 },
  { codigo: "IA 00483", descripcion: "ENMA.TECH PEN. 40% TIJ=90 CM", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.07 }], hdTotal: 0.07 },
  { codigo: "IA 00484", descripcion: "ENMA.TECH PEN. 100% TIJ=90 CM", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.17 }], hdTotal: 0.17 },
  { codigo: "IA 00485", descripcion: "ENMA.TECH ENCERCHADOS A 130 CM", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.04 }], hdTotal: 0.04 },
  { codigo: "IA 00504", descripcion: "ALERO MADERA 60 cm VOL. CAN-FAL", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "IA 00505", descripcion: "ALERO MAD 60 cm VOLADO CAN-FALSO FO", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.25 }], hdTotal: 0.25 },
  { codigo: "IA 00782", descripcion: "TINGLADO INTERNIT SIN SOMBRA", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.06 }], hdTotal: 0.06 },
  { codigo: "IA 00785", descripcion: "TINGLADO INTERNIT CON SOMBRA", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.07 }], hdTotal: 0.07 },
  { codigo: "IA 00813", descripcion: "TAPACANES DE ALERCE 1x5'", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO TERMINACION+AYUD", HD_por_unidad: 0.03 }], hdTotal: 0.03 },
  { codigo: "IA 00902", descripcion: "LIMAHOYA A.LLUVIA 70cms #26", unidad: "ml", rendimientos: [{ cargo: "HOJALATERO + AYUD", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "IA 01024", descripcion: "TAPACANES DE PINO 1x5'", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO", HD_por_unidad: 0.03 }], hdTotal: 0.03 },
  { codigo: "IA 01025", descripcion: "TAPACANES DE PINO 1x6'", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO", HD_por_unidad: 0.03 }], hdTotal: 0.03 },
  { codigo: "IA 01026", descripcion: "TAPACANES DE PINO 1x8'", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO", HD_por_unidad: 0.03 }], hdTotal: 0.03 },
  { codigo: "IA 01027", descripcion: "TAPACANES DE ALERCE 1x8'", unidad: "mt", rendimientos: [{ cargo: "CARPINTERO", HD_por_unidad: 0.03 }], hdTotal: 0.03 },
  { codigo: "IA 03022", descripcion: "LIMAHOYA A.LLUVIA 45cms #24", unidad: "ml", rendimientos: [{ cargo: "HOJALATERO + AYUD", HD_por_unidad: 0.09 }], hdTotal: 0.09 },
  { codigo: "IA 03023", descripcion: "LIMAHOYA A.LLUVIA 70cms #24", unidad: "ml", rendimientos: [{ cargo: "HOJALATERO + AYUD", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "IA 03024", descripcion: "LIMAHOYA DE 45cms #26", unidad: "ml", rendimientos: [{ cargo: "HOJALATERO + AYUD", HD_por_unidad: 0.09 }], hdTotal: 0.09 },
  { codigo: "IB 00019", descripcion: "CUBIERTA CANOA PIZ.CTE. 3.60 mt", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.04 }], hdTotal: 0.04 },
  { codigo: "IB 00025", descripcion: "CUBIERTA CANOA PIZ.CTE. 4 mt", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.04 }], hdTotal: 0.04 },
  { codigo: "IB 00026", descripcion: "CUBIERTA TEJA COLONIAL CHILENA", unidad: "m2", rendimientos: [{ cargo: "TEJERO + AYUD", HD_por_unidad: 0.15 }], hdTotal: 0.15 },
  { codigo: "IB 00030", descripcion: "CUBIERTA CANOA PIZ. SELLADA 4 mt", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.04 }], hdTotal: 0.04 },
  { codigo: "IB 00056", descripcion: "CUBIERTA DE CANOA PIZ.CTE. 4.88 mt", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.04 }], hdTotal: 0.04 },
  { codigo: "IB 00057", descripcion: "CUBIERTA CANOA PIZ.SELLADA 3.6 mt", unidad: "m2", rendimientos: [{ cargo: "CARPINTERO + 1 AYUD", HD_por_unidad: 0.04 }], hdTotal: 0.04 },
  { codigo: "IB 00059", descripcion: "CUBIERTA TEJA CHILENA PIZ.", unidad: "m2", rendimientos: [{ cargo: "TEJERO + AYUD", HD_por_unidad: 0.1 }], hdTotal: 0.1 },
  { codigo: "IB 00112", descripcion: "CUBIERTA TEJUELA PEINETA", unidad: "m2", rendimientos: [{ cargo: "TEJERO + AYUD", HD_por_unidad: 0.07 }], hdTotal: 0.07 },
  { codigo: "IB 00153", descripcion: "CUBIERTA INSTAPANEL PREPINT.0.4 mm", unidad: "m2", rendimientos: [{ cargo: "INST. PANEL PV4", HD_por_unidad: 1.0 }], hdTotal: 1.0 },
  { codigo: "IB 00155", descripcion: "CUBIERTA INSTAPANEL GALV. 0.4 mm", unidad: "m2", rendimientos: [{ cargo: "INST. PANEL PV4", HD_por_unidad: 1.0 }], hdTotal: 1.0 },
  { codigo: "IB 00161", descripcion: "CUBIERTA COLORDEK-500 PRE/PINT.", unidad: "m2", rendimientos: [{ cargo: "INST. PLANCHA COLORDEK", HD_por_unidad: 1.0 }], hdTotal: 1.0 },
];

// =============================================================================
// 2. PRECIOS SC MANO DE OBRA — AGOSTO 2024 (Netos, sin IVA)
// =============================================================================

export const PRECIOS_SC_MO_AGO2024: PrecioMO[] = [
  { item: "1.1", capitulo: "Obra Gruesa", descripcion: "Instalación de moldaje", unidad: "m2", precio_neto_clp: 5500, vigencia: "Agosto 2024" },
  { item: "1.2", capitulo: "Obra Gruesa", descripcion: "Descimbre de moldaje", unidad: "m2", precio_neto_clp: 1500, vigencia: "Agosto 2024" },
  { item: "1.3", capitulo: "Obra Gruesa", descripcion: "Fabricación de enfierradura", unidad: "kg", precio_neto_clp: 550, vigencia: "Agosto 2024" },
  { item: "", capitulo: "Obra Gruesa", descripcion: "Instalación de enfierradura", unidad: "kg", precio_neto_clp: 400, vigencia: "Agosto 2024" },
  { item: "1.4", capitulo: "Obra Gruesa", descripcion: "Colocación de Hormigón de planta", unidad: "m3", precio_neto_clp: 5000, vigencia: "Agosto 2024" },
  { item: "1.5", capitulo: "Obra Gruesa", descripcion: "Base estabilizada radier", unidad: "m2", precio_neto_clp: 6500, vigencia: "Agosto 2024" },
  { item: "1.6", capitulo: "Obra Gruesa", descripcion: "Confección de radier", unidad: "m2", precio_neto_clp: 3000, vigencia: "Agosto 2024" },
  { item: "1.7", capitulo: "Obra Gruesa", descripcion: "Albañilería", unidad: "m2", precio_neto_clp: 15000, vigencia: "Agosto 2024" },
  { item: "1.8", capitulo: "Obra Gruesa", descripcion: "Confección instalación de muros Metalcon estructural (perímetro)", unidad: "m2", precio_neto_clp: 13000, vigencia: "Agosto 2024" },
  { item: "1.9.1", capitulo: "Techumbre", descripcion: "Confección de cerchas estructura Metalcon", unidad: "kgr", precio_neto_clp: 1900, vigencia: "Agosto 2024" },
  { item: "1.9.2", capitulo: "Techumbre", descripcion: "Instalación Fieltro, placa OSB", unidad: "m2", precio_neto_clp: 4500, vigencia: "Agosto 2024" },
  { item: "1.9.3", capitulo: "Techumbre", descripcion: "Instalación Teja Asfáltica", unidad: "m2", precio_neto_clp: 7500, vigencia: "Agosto 2024" },
  { item: "2.1.1", capitulo: "Tabiquería", descripcion: "Estructura Tabique Metalcon", unidad: "m2", precio_neto_clp: 4500, vigencia: "Agosto 2024" },
  { item: "2.1.2", capitulo: "Tabiquería", descripcion: "Instalación Aislante", unidad: "m2", precio_neto_clp: 1000, vigencia: "Agosto 2024" },
  { item: "2.1.2", capitulo: "Tabiquería", descripcion: "Revestimiento Plancha Yeso Cartón + Huincha", unidad: "m2", precio_neto_clp: 2800, vigencia: "Agosto 2024" },
  { item: "2.1.3", capitulo: "Tabiquería", descripcion: "Empastado", unidad: "m2", precio_neto_clp: 3000, vigencia: "Agosto 2024" },
  { item: "2.1.4", capitulo: "Tabiquería", descripcion: "Pintura", unidad: "m2", precio_neto_clp: 6500, vigencia: "Agosto 2024" },
  { item: "2.2.1", capitulo: "Revestimientos", descripcion: "Cerámica de Piso", unidad: "m2", precio_neto_clp: 7500, vigencia: "Agosto 2024" },
  { item: "2.2.2", capitulo: "Revestimientos", descripcion: "Cerámica de Muro", unidad: "m2", precio_neto_clp: 6500, vigencia: "Agosto 2024" },
  { item: "2.2.3", capitulo: "Revestimientos", descripcion: "Piso Flotante", unidad: "m2", precio_neto_clp: 11000, vigencia: "Agosto 2024" },
  { item: "2.2.4", capitulo: "Revestimientos", descripcion: "Alfombra", unidad: "m2", precio_neto_clp: 4000, vigencia: "Agosto 2024" },
  { item: "2.2.5", capitulo: "Revestimientos", descripcion: "Estuco", unidad: "m2", precio_neto_clp: 3000, vigencia: "Agosto 2024" },
  { item: "2.2.6", capitulo: "Revestimientos", descripcion: "Piso vinílico", unidad: "m2", precio_neto_clp: 16000, vigencia: "Agosto 2024" },
  { item: "2.3.1", capitulo: "Molduras", descripcion: "Guardapolvos", unidad: "ml", precio_neto_clp: 3000, vigencia: "Agosto 2024" },
  { item: "2.3.2", capitulo: "Molduras", descripcion: "Cornizas", unidad: "ml", precio_neto_clp: 2500, vigencia: "Agosto 2024" },
  { item: "2.4", capitulo: "Molduras", descripcion: "Instalación de Puerta (incluye cerrajería)", unidad: "unidad", precio_neto_clp: 20000, vigencia: "Agosto 2024" },
  { item: "2.5", capitulo: "Molduras", descripcion: "Instalación ventana", unidad: "unidad", precio_neto_clp: 55000, vigencia: "Agosto 2024" },
  { item: "2.6.1", capitulo: "Cielos", descripcion: "Entramado Cielo Metalcon", unidad: "m2", precio_neto_clp: 5000, vigencia: "Agosto 2024" },
  { item: "2.6.2", capitulo: "Cielos", descripcion: "Instalación Plancha Yeso Cartón + Huincha", unidad: "m2", precio_neto_clp: 3500, vigencia: "Agosto 2024" },
  { item: "2.7", capitulo: "Cielos", descripcion: "Remate de Rasgos Vanos", unidad: "ml", precio_neto_clp: 9000, vigencia: "Agosto 2024" },
];

// =============================================================================
// 3. CATÁLOGO DE RECURSOS — Edificio Ñuñoa 2024
// =============================================================================

export const CATALOGO_RECURSOS: RecursoCatalogo[] = [
  { codigo: "300123", descripcion: "Excavación de pilas", unidad: "ml", precio_referencial_clp: 33000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CMOVSO01", descripcion: "SC Excavación pilas de entibación", unidad: "ml", precio_referencial_clp: 33000, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "202206", descripcion: "Fierro de pilas", unidad: "kg", precio_referencial_clp: 607, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MENFAC01", descripcion: "Acero A63-42H", unidad: "kg", precio_referencial_clp: 500, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MMOLSM001", descripcion: "Separadores de Moldaje", unidad: "un", precio_referencial_clp: 26, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MENFAL018", descripcion: "Alambre negro n° 18", unidad: "kg", precio_referencial_clp: 700, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CMOVSO02", descripcion: "SC enfierradura de pilas", unidad: "kg", precio_referencial_clp: 70, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "125001", descripcion: "Hormigón de pilas", unidad: "m3", precio_referencial_clp: 104484, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MHORHI01", descripcion: "Aditivo hidrófugo en premezclados", unidad: "m3", precio_referencial_clp: 4193, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MHORAD010", descripcion: "Intraplast", unidad: "kg", precio_referencial_clp: 1045, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MHORENPRM1", descripcion: "Muestras  hormigon 3 probetas a compresion", unidad: "un", precio_referencial_clp: 69000, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MHORPR06", descripcion: "Hormigón HB40 90 20/10", unidad: "m3", precio_referencial_clp: 60658, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MHORSB01", descripcion: "Servicio de Bombeo", unidad: "m3", precio_referencial_clp: 9783, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CMOVSO04", descripcion: "SC Hormigonado de pilas", unidad: "m3", precio_referencial_clp: 1900, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "202207", descripcion: "Moldaje de pilas", unidad: "m2", precio_referencial_clp: 7437, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MMOLTE01", descripcion: "Terciado moldaje", unidad: "m2", precio_referencial_clp: 7286, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MMOLPE15", descripcion: "Pino bruto Moldaje para pilas", unidad: "plg", precio_referencial_clp: 2350, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MMOLDE01", descripcion: "Desmoldante", unidad: "lit", precio_referencial_clp: 500, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CMOVSO03", descripcion: "SC Moldaje de pilas", unidad: "ml", precio_referencial_clp: 3000, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "202210", descripcion: "Anclajes", unidad: "un", precio_referencial_clp: 517600, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SMOVAN01", descripcion: "Anclajes de pilas", unidad: "un", precio_referencial_clp: 517600, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "202211", descripcion: "Pasadas PVC hidráulico", unidad: "un", precio_referencial_clp: 5560, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MCANPVC03", descripcion: "Cañería PVC HIDR. 160mm", unidad: "ml", precio_referencial_clp: 5560, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "305226", descripcion: "Entibación para pilas", unidad: "ml", precio_referencial_clp: 27400, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CMOVSO05", descripcion: "Entibación", unidad: "ml", precio_referencial_clp: 18000, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "202060", descripcion: "Lechada de cemento en taludes", unidad: "m2", precio_referencial_clp: 3180, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MREVCC01", descripcion: "Cemento corriente", unidad: "saco", precio_referencial_clp: 3050, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", precio_referencial_clp: 28000, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "106101", descripcion: "NIVELETAS", unidad: "ml", precio_referencial_clp: 3482, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MMOLMA02", descripcion: "Pino Bruto", unidad: "plg", precio_referencial_clp: 2350, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", precio_referencial_clp: 839, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", precio_referencial_clp: 50000, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "106102", descripcion: "MATERIALES DE TRAZADO", unidad: "gl", precio_referencial_clp: 2000000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MINFTR01", descripcion: "Materiales de trazado", unidad: "gl", precio_referencial_clp: 2000000, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "101105", descripcion: "OSB 2.40", unidad: "ml", precio_referencial_clp: 38002, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MMOL009", descripcion: "OSB 18mm", unidad: "m2", precio_referencial_clp: 4740, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MMETCM01", descripcion: "Insumos Carpintería Metálica", unidad: "kg", precio_referencial_clp: 1300, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CMETCM01", descripcion: "Instalación Carpintería metálica", unidad: "kg", precio_referencial_clp: 1200, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "101104", descripcion: "Malla Rashell sobre cierres", unidad: "ml", precio_referencial_clp: 29316, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MINFIP02", descripcion: "Malla raschel const 80% verde 4,20x100mts (rollo)", unidad: "roll", precio_referencial_clp: 85000, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MINFIP12", descripcion: "Broche para malla raschel", unidad: "un", precio_referencial_clp: 65, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "222233", descripcion: "Instalaciones Eléctricas Construcciones Provisorias", unidad: "gl", precio_referencial_clp: 6000000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MINFEL09", descripcion: "Materiales Redes eléctricas provisorias", unidad: "gl", precio_referencial_clp: 3500000, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CINFEL01", descripcion: "Subc instalación eléctrica redes provisorias", unidad: "hd", precio_referencial_clp: 50000, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "222131", descripcion: "Instalaciones provisorias de Agua Potable y Alc", unidad: "gl", precio_referencial_clp: 4500000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MINFPROV03", descripcion: "Materiales Instalaciones provisorias AP y Alc", unidad: "gl", precio_referencial_clp: 2000000, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CINFSA01", descripcion: "Subcontrato instalaciones sanitarias I Faenas", unidad: "hd", precio_referencial_clp: 50000, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "222021", descripcion: "Oficinas Técnicas y Administrativas", unidad: "m2", precio_referencial_clp: 85000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MINFIP07", descripcion: "Materiales construcción de oficinas", unidad: "m2", precio_referencial_clp: 50000, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "222024", descripcion: "Talleres deTrabajo", unidad: "m2", precio_referencial_clp: 40000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MINFIP09", descripcion: "Materiales construcción de talleres", unidad: "m2", precio_referencial_clp: 15000, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "222025", descripcion: "Bodegas de Materiales", unidad: "m2", precio_referencial_clp: 50000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MINFIP04", descripcion: "Materiales Construcción de bodegas", unidad: "m2", precio_referencial_clp: 25000, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "222022", descripcion: "Vestuario Personal", unidad: "m2", precio_referencial_clp: 58000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MINFIP08", descripcion: "Materiales construcción vestuarios", unidad: "m2", precio_referencial_clp: 40000, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "1110001", descripcion: "Letrero de obra", unidad: "un", precio_referencial_clp: 550000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MINFIP01", descripcion: "LETRERO DE LA OBRA", unidad: "gl", precio_referencial_clp: 300000, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "203011", descripcion: "Hormigón  H25-90 Fundaciones", unidad: "m3", precio_referencial_clp: 63969, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MHORPR14", descripcion: "Hormigón HN-25 20/10", unidad: "m3", precio_referencial_clp: 46399, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "OHORCO01", descripcion: "Concretero", unidad: "hd", precio_referencial_clp: 43100, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "2040101", descripcion: "Provisión  y colocacion fierro", unidad: "kg", precio_referencial_clp: 901, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CENFAC01", descripcion: "Fierro prep. y colocacion", unidad: "kg", precio_referencial_clp: 350, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "2020301", descripcion: "Excavación masiva c/retiro", unidad: "m3", precio_referencial_clp: 5951, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SMOVEX01", descripcion: "Excavación masiva c/retiro", unidad: "m3", precio_referencial_clp: 5951, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "351203", descripcion: "Grúa torre", unidad: "mes", precio_referencial_clp: 6143752, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "2020303", descripcion: "Excavaciones a máquina fundaciones", unidad: "m2", precio_referencial_clp: 5951, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "2020302", descripcion: "Excavaciones a mano", unidad: "m3", precio_referencial_clp: 14000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "2020405", descripcion: "Rellenos compactados c/mat estab", unidad: "m3", precio_referencial_clp: 15026, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "2020404", descripcion: "Rellenos compactados c/mat excav", unidad: "m3", precio_referencial_clp: 7876, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "202072", descripcion: "Retiro de Escombros", unidad: "m3", precio_referencial_clp: 10800, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SMOVEX03", descripcion: "Flete escombros", unidad: "m3", precio_referencial_clp: 8000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "205101", descripcion: "Encintado de fundaciones", unidad: "m2", precio_referencial_clp: 3994, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "2050102", descripcion: "Moldaje Muros", unidad: "m2", precio_referencial_clp: 9528, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", precio_referencial_clp: 15, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "2050104", descripcion: "Moldaje Losas", unidad: "m2", precio_referencial_clp: 10710, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "2631", descripcion: "Moldaje Vigas", unidad: "m2", precio_referencial_clp: 13520, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "264", descripcion: "Moldajes escaleras", unidad: "m2", precio_referencial_clp: 13648, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "262120", descripcion: "Moldaje contra terreno", unidad: "m2", precio_referencial_clp: 15808, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "326669", descripcion: "Preparación de la rasante", unidad: "m2", precio_referencial_clp: 813, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "330187", descripcion: "Malla Acma C-188", unidad: "m2", precio_referencial_clp: 2623, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MENFMA03", descripcion: "Malla Acma C-188       3.00 kg/m2", unidad: "m2", precio_referencial_clp: 1875, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "203073", descripcion: "Muestras de hormigon", unidad: "m3", precio_referencial_clp: 69000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "2431", descripcion: "Radieres e=12  H-25", unidad: "m2", precio_referencial_clp: 11752, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MHORPR01", descripcion: "Hormigón HB-25-90-20-10", unidad: "m3", precio_referencial_clp: 69883, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "24101", descripcion: "Radieres e=12 HF-5", unidad: "m2", precio_referencial_clp: 11847, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MHORHF01", descripcion: "Hormigón HF50", unidad: "m3", precio_referencial_clp: 67920, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "234322", descripcion: "Film polietileno 0.2 mm", unidad: "m2", precio_referencial_clp: 995, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MIMPPOL20", descripcion: "Polietileno 0.2 mm", unidad: "m2", precio_referencial_clp: 650, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "606020", descripcion: "Aserrado y Sello juntas", unidad: "ml", precio_referencial_clp: 2700, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPAVHOR52", descripcion: "Sellado Juntas Pavimento", unidad: "ml", precio_referencial_clp: 1800, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPAVHOR59", descripcion: "Aserrado de Juntas", unidad: "ml", precio_referencial_clp: 900, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "253002", descripcion: "hormigón emplantillado 170 kg cem./m3", unidad: "m3", precio_referencial_clp: 76418, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MHORPR04", descripcion: "Hormigón 4 sacos 40/06", unidad: "m3", precio_referencial_clp: 49315, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "203012", descripcion: "Hormigón  H40-90 Fundaciones", unidad: "m3", precio_referencial_clp: 104503, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "203070", descripcion: "Hidrófugo en hormigón", unidad: "m3", precio_referencial_clp: 4403, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "2030120", descripcion: "Hormigón  H40-90 Muros, losas, vigas", unidad: "m3", precio_referencial_clp: 86893, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "2030121", descripcion: "Hormigón  H30-90 Muros, losas, vigas", unidad: "m3", precio_referencial_clp: 80435, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MHORPR07", descripcion: "Hormigón HB30 90 20/10", unidad: "m3", precio_referencial_clp: 54508, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "2030125", descripcion: "Hormigón  H40-90 Muros Perimetrales", unidad: "m3", precio_referencial_clp: 104503, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "259001", descripcion: "Sobrelosas de homigón liviano", unidad: "m2", precio_referencial_clp: 8516, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MHORPR17", descripcion: "Hormigón liviano 1200 10-110", unidad: "m3", precio_referencial_clp: 77953, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MHORSL04", descripcion: "Sika látex", unidad: "kg", precio_referencial_clp: 1955, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "OHORAL01", descripcion: "Albañil de primera", unidad: "hd", precio_referencial_clp: 43100, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "522225", descripcion: "Afinado helicóptero", unidad: "m2", precio_referencial_clp: 1500, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPAVAF01", descripcion: "Afinado helicóptero", unidad: "m2", precio_referencial_clp: 1500, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "206122", descripcion: "Estructura metalica metalcon", unidad: "kg", precio_referencial_clp: 2090, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MMETCU02", descripcion: "Materiales estructura metalcon", unidad: "kg", precio_referencial_clp: 908, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CMETME12", descripcion: "Instalacion estructura metalcon", unidad: "kg", precio_referencial_clp: 1000, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "207455a", descripcion: "Entablado cubierta OSB 15 mm", unidad: "m2", precio_referencial_clp: 8382, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "293001", descripcion: "Fieltro asfáltico", unidad: "m2", precio_referencial_clp: 2010, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MFIJCOR002", descripcion: "Corchetes", unidad: "m2", precio_referencial_clp: 50, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABFI01", descripcion: "Fieltro asfáltico", unidad: "m2", precio_referencial_clp: 800, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SCUBHO78", descripcion: "Forros de atraque pp 0.5", unidad: "ml", precio_referencial_clp: 11037, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "2101", descripcion: "Canales aguas lluvia", unidad: "ml", precio_referencial_clp: 19610, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SCUBHO01", descripcion: "Canal des 1000 za 0,5", unidad: "ml", precio_referencial_clp: 15000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABTE03", descripcion: "Terciado 20mm", unidad: "m2", precio_referencial_clp: 8550, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "264001", descripcion: "Cubierta emballetada", unidad: "m2", precio_referencial_clp: 11329, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SCUBME005", descripcion: "Provisión e instalacion cubierta embaletada 0,4mm", unidad: "m2", precio_referencial_clp: 11329, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "2101001", descripcion: "SOMBRERETES", unidad: "un", precio_referencial_clp: 90000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SCUBHO81", descripcion: "SOMBRERETES", unidad: "un", precio_referencial_clp: 90000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "376001", descripcion: "Gárgolas terrazas", unidad: "un", precio_referencial_clp: 5282, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MCANPVC01", descripcion: "Cañería PVC 50mm", unidad: "ml", precio_referencial_clp: 564, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "31101", descripcion: "Techumbre: poliestireno expandido", unidad: "m2", precio_referencial_clp: 7780, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MIMPPO01", descripcion: "Poliestireno expandido 80mm 30kg/m3", unidad: "m2", precio_referencial_clp: 4800, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "312008", descripcion: "Tabique volcometal T1 seco seco 90mm", unidad: "m2", precio_referencial_clp: 13246, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVO24", descripcion: "Montante tabigal normal 60x38x0,5  0,56Kg/m2", unidad: "ml", precio_referencial_clp: 420, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVO67", descripcion: "Canal normal 61*20*0.5 0.39 k/ml", unidad: "ml", precio_referencial_clp: 438, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", precio_referencial_clp: 171, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MIMPAI010", descripcion: "Banda acústica sonoglass 75mm", unidad: "ml", precio_referencial_clp: 80, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", precio_referencial_clp: 845, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", precio_referencial_clp: 10, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", precio_referencial_clp: 2600, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", precio_referencial_clp: 900, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", precio_referencial_clp: 5933, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVO27", descripcion: "Volcanita 15 mm  ST", unidad: "m2", precio_referencial_clp: 1217, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MIMPAI007", descripcion: "Lana de vidrio 50mm R-122", unidad: "m2", precio_referencial_clp: 1250, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CTABVO06", descripcion: "Subcontrato tabique volcometal 90mm 2 planchas", unidad: "m2", precio_referencial_clp: 4500, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", precio_referencial_clp: 700, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "312011", descripcion: "Tabique volcometal T1 húmedo húmedo 90mm", unidad: "m2", precio_referencial_clp: 15612, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVO29", descripcion: "Volcanita 15mm RH", unidad: "m2", precio_referencial_clp: 2424, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "312001", descripcion: "Tabique volcometal T1 seco seco 70mm", unidad: "m2", precio_referencial_clp: 12331, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVO23", descripcion: "Montante económico 38*38*6*0.5 0.48 k/ml", unidad: "ml", precio_referencial_clp: 360, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVO66", descripcion: "Canal económica 39*20*0.5 0.31 k/ml", unidad: "ml", precio_referencial_clp: 232, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MIMPAI009", descripcion: "Aislan glass R-94 40mm", unidad: "m2", precio_referencial_clp: 1100, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CTABVO01", descripcion: "Subcontrato tabique volcometal 2 planchas", unidad: "m2", precio_referencial_clp: 3800, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "311201", descripcion: "Tabique volcometal T1 seco húmedo 70mm", unidad: "m2", precio_referencial_clp: 13878, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "311221", descripcion: "Tabique volcometal T2 húmedo húmedo 70mm", unidad: "m2", precio_referencial_clp: 15000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "STABSU01", descripcion: "Tabiques subterráneo (sin eett)", unidad: "m2", precio_referencial_clp: 16000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "312004", descripcion: "Tabique shaft volcometal T3 hh 40mm", unidad: "m2", precio_referencial_clp: 11485, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVO28", descripcion: "Volcanita 10mm ST", unidad: "m2", precio_referencial_clp: 893, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CTABVO04", descripcion: "Subcontrato shaft volcometal", unidad: "m2", precio_referencial_clp: 4800, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "312005", descripcion: "Tabique shaft volcometal T4 hh 80mm", unidad: "m2", precio_referencial_clp: 19312, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "312012", descripcion: "Tabique volcometal T5 seco seco 100mm", unidad: "m2", precio_referencial_clp: 15941, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CTABVO09", descripcion: "Subcontrato tabique volcometal 4 planchas", unidad: "m2", precio_referencial_clp: 6000, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "312013", descripcion: "Tabique volcometal T5 seco húmedo 105mm", unidad: "m2", precio_referencial_clp: 17548, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "312014", descripcion: "Tabique volcometal T6 108mm", unidad: "m2", precio_referencial_clp: 24518, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVG29", descripcion: "Volcoglass 12.7mm", unidad: "m2", precio_referencial_clp: 6000, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "312022", descripcion: "Tabique volcometal T7 seco seco 90mm", unidad: "m2", precio_referencial_clp: 17616, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVO34", descripcion: "Volcanita 12.5mm RF", unidad: "m2", precio_referencial_clp: 1343, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "312023", descripcion: "Tabique volcometal T7 seco húmedo 90mm", unidad: "m2", precio_referencial_clp: 18116, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVO31", descripcion: "Volcanita 12,5mm RH", unidad: "m2", precio_referencial_clp: 1820, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "312024", descripcion: "Tabique volcometal T8 seco seco 120mm", unidad: "m2", precio_referencial_clp: 18351, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVO33", descripcion: "Volcanita 15mm RF", unidad: "m2", precio_referencial_clp: 1467, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "312025", descripcion: "Tabique volcometal T8 seco húmedo 120mm", unidad: "m2", precio_referencial_clp: 19356, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "312027", descripcion: "Tabique volcometal T8 húmedo húmedo 120mm", unidad: "m2", precio_referencial_clp: 20361, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "312029", descripcion: "Tabique volcometal puertas seco seco", unidad: "m2", precio_referencial_clp: 20000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CTABVO19", descripcion: "Subcontrato tabique volcometal 4 planchas", unidad: "m2", precio_referencial_clp: 7649, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "3120001", descripcion: "ZÓCALOS Y VIGONES", unidad: "ml", precio_referencial_clp: 9060, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MIMPAI008", descripcion: "Aislan glass R-94 40mm p1c", unidad: "m2", precio_referencial_clp: 782, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CTABVO89", descripcion: "Subcontrato zócalos de volcometal", unidad: "hd", precio_referencial_clp: 40000, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "291301", descripcion: "Faldones de tina", unidad: "m2", precio_referencial_clp: 10949, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVO025", descripcion: "Canal economico 39x20x0,5   0,31Kg/m", unidad: "ml", precio_referencial_clp: 214, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVO026", descripcion: "Montante tabigal economico 38x38x0,5  0,48Kg/m2", unidad: "ml", precio_referencial_clp: 336, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABTO30", descripcion: "Tornillos Volcanita", unidad: "CU", precio_referencial_clp: 7, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABAI02", descripcion: "Aislan Glass R-94", unidad: "m2", precio_referencial_clp: 800, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CTABVOL02", descripcion: "Trato Juntura", unidad: "ml", precio_referencial_clp: 750, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CTABVOL03", descripcion: "Subcontrato tabique volcometal", unidad: "m2", precio_referencial_clp: 4500, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "STABCU01", descripcion: "Tabiques en cubierta sin detalle", unidad: "m2", precio_referencial_clp: 20000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "321001", descripcion: "Cielos falsos", unidad: "m2", precio_referencial_clp: 9245, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVO031", descripcion: "Perfil AT cielos", unidad: "ml", precio_referencial_clp: 168, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABOM40", descripcion: "Portante omega 40x18x10x0,5  0,38 kg/ml", unidad: "ml", precio_referencial_clp: 266, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MMOLHIL03", descripcion: "Fulminante para clavo Hilti", unidad: "un", precio_referencial_clp: 40, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CTABVO11", descripcion: "SC rev cielo volcanita", unidad: "m2", precio_referencial_clp: 2500, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CTABVO20", descripcion: "Subcontrato inst.estr.cielo", unidad: "m2", precio_referencial_clp: 2500, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "311226", descripcion: "Descarachado de muros y cielos", unidad: "m2", precio_referencial_clp: 1400, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "311275", descripcion: "Puente adherente", unidad: "m2", precio_referencial_clp: 640, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MREVPA01", descripcion: "Puente adherente", unidad: "lt", precio_referencial_clp: 400, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "311033", descripcion: "Recorrido a yeso cielos y muros", unidad: "m2", precio_referencial_clp: 4810, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MREVYE01", descripcion: "Yeso corriente saco 30 kg", unidad: "saco", precio_referencial_clp: 2700, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CREVYE03", descripcion: "Recorrido a yeso cielos", unidad: "m2", precio_referencial_clp: 4000, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "3111032", descripcion: "Recorrido huinchas de yeso muros y cielos", unidad: "m2", precio_referencial_clp: 4810, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "OREVYE01", descripcion: "Yesero", unidad: "hd", precio_referencial_clp: 50000, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "3111033", descripcion: "Remates de rasgo yeso", unidad: "ml", precio_referencial_clp: 3375, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CREVRE03", descripcion: "Remate rasgo yesos", unidad: "ml", precio_referencial_clp: 2700, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "311104", descripcion: "Remates de rasgo mortero", unidad: "ml", precio_referencial_clp: 4111, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MREVES01", descripcion: "Presec estucos", unidad: "saco", precio_referencial_clp: 2734, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MREVRE01", descripcion: "Regla de aluminio", unidad: "un", precio_referencial_clp: 23232, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "2040103", descripcion: "Reparación fachadas", unidad: "m2", precio_referencial_clp: 5808, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MREVC01", descripcion: "Bemezcla CEM", unidad: "kg", precio_referencial_clp: 502, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CREVFA01", descripcion: "Recorrido pasticem", unidad: "m2", precio_referencial_clp: 3800, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "311117", descripcion: "Estucos interiores", unidad: "m2", precio_referencial_clp: 7778, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MHORAD001", descripcion: "Sika 1 Hidrófugo", unidad: "kg", precio_referencial_clp: 306, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CREVES01", descripcion: "Estucos", unidad: "m2", precio_referencial_clp: 4500, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "3432001", descripcion: "Gradas de buque", unidad: "ml", precio_referencial_clp: 8502, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "300703", descripcion: "LAMINA DRENANTE", unidad: "m2", precio_referencial_clp: 4855, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SIMPTEC24", descripcion: "Sistema Danodren H 15 Plus", unidad: "m2", precio_referencial_clp: 4855, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "300701", descripcion: "SELLO BENTONITICO DE JUNTAS", unidad: "mt", precio_referencial_clp: 9618, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SIMPTEC01", descripcion: "Sistema cordón Superstop tratamiento juntas frías de hormigonado", unidad: "mt", precio_referencial_clp: 9618, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "300704", descripcion: "IMPERMEABILIZACION ESTANQUE DE AGUA", unidad: "m2", precio_referencial_clp: 11500, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SIMPTEC07", descripcion: "IMPERMEABILIZACION ESTANQUE DE AGUA", unidad: "m2", precio_referencial_clp: 11500, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "300711", descripcion: "IMPERMEABILIZACION RECINTOS HÚMEDOS", unidad: "m2", precio_referencial_clp: 6000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SIMPTEC18", descripcion: "Sistema cementicio bi componente en 2 capas cruzadas", unidad: "m2", precio_referencial_clp: 6000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "341112", descripcion: "PREPARACION DE SUPERFICIES", unidad: "m2", precio_referencial_clp: 2975, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "300710", descripcion: "IMPERMEABILIZACION RAMPAS", unidad: "m2", precio_referencial_clp: 28500, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SIMPTEC25", descripcion: "IMPERMEABILIZACION RAMPAS", unidad: "m2", precio_referencial_clp: 28500, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "159002", descripcion: "Imp. losa vehicular", unidad: "M2", precio_referencial_clp: 22442, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SIMPTEC15", descripcion: "Imp. losa vehicular", unidad: "m2", precio_referencial_clp: 22442, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "330157", descripcion: "Mortero proteccion 3cm", unidad: "m2", precio_referencial_clp: 4568, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MHORMO08", descripcion: "Mortero sobrelosas", unidad: "m3", precio_referencial_clp: 70000, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "159008", descripcion: "Imp. jardines", unidad: "M2", precio_referencial_clp: 12977, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SIMPTEC85", descripcion: "Imp. jardines", unidad: "m2", precio_referencial_clp: 12977, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "359008", descripcion: "LAMINA ASFÁLTICA 1 CAPA", unidad: "m2", precio_referencial_clp: 10000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SIMPTEC16", descripcion: "LAMINA ASFÁLTICA 1 CAPA", unidad: "m2", precio_referencial_clp: 10000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "159001", descripcion: "IMP. BICAPA ASFÁLTICA", unidad: "M2", precio_referencial_clp: 16650, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SIMPTEC13", descripcion: "IMP. BICAPA ASFÁLTICA", unidad: "m2", precio_referencial_clp: 16650, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "22012", descripcion: "Volcapol 30mm zonas secas", unidad: "m2", precio_referencial_clp: 9806, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MFIJCL03", descripcion: "Clavo hilti c/fulminante", unidad: "un", precio_referencial_clp: 42, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABPE01", descripcion: "Imprimante belastic", unidad: "kg", precio_referencial_clp: 652, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABPE02", descripcion: "Adhesivo bemix", unidad: "kg", precio_referencial_clp: 233, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVOP01", descripcion: "Plancha volcapol 20mm poliest+volc.10mm", unidad: "m2", precio_referencial_clp: 2373, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CTABVO05", descripcion: "Subcontrato colocacion volcapol", unidad: "m2", precio_referencial_clp: 4470, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "220122", descripcion: "Volcapol 30mm zonas húmedas", unidad: "m2", precio_referencial_clp: 11028, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MTABVOP02", descripcion: "Plancha volcapol 20mm poliest+volc.10mm RH", unidad: "m2", precio_referencial_clp: 3484, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "300332", descripcion: "Aislación piso ventilado", unidad: "m2", precio_referencial_clp: 23418, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MIMPAI0646", descripcion: "Aislapol 50mm 30kg/m3", unidad: "m2", precio_referencial_clp: 3000, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MREVMO02", descripcion: "Mortero de pega EIFS", unidad: "sc", precio_referencial_clp: 10866, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MREVMA09", descripcion: "Malla de refuerzo", unidad: "m2", precio_referencial_clp: 1091, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CREVES06", descripcion: "Subcontrato instalación EIFS", unidad: "m2", precio_referencial_clp: 10320, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "331601", descripcion: "PAV. GRES DISTRICT WHITE 15X60", unidad: "m2", precio_referencial_clp: 16394, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MPAVPOR29", descripcion: "GRES DISTRICT WHITE 15X60", unidad: "m2", precio_referencial_clp: 7770, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MPAVCE07", descripcion: "Bekrón DA", unidad: "saco", precio_referencial_clp: 4900, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MREVCE08", descripcion: "Befrague (garri) sacos 5 kg", unidad: "kg", precio_referencial_clp: 300, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CPAVPO01", descripcion: "Instalación de Porcelanato", unidad: "m2", precio_referencial_clp: 6000, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "331611", descripcion: "PAV. GRES NEW SAND 30X60", unidad: "m2", precio_referencial_clp: 17027, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MPAVPOR35", descripcion: "PAV. GRES NEW SAND 30X60", unidad: "m2", precio_referencial_clp: 8362, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "331603", descripcion: "PORCELANATO TECTONIQUE 60X120", unidad: "", precio_referencial_clp: 24057, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MPAVPOR31", descripcion: "PORCELANATO TECTONIQUE 60X120", unidad: "m2", precio_referencial_clp: 14932, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "260115", descripcion: "Retapes de piso", unidad: "m2", precio_referencial_clp: 3205, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MPAVBM01", descripcion: "Bemezcla nivelación y retape", unidad: "saco", precio_referencial_clp: 3500, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "260116", descripcion: "PAV. VINILICO IGUAZU DE MK", unidad: "m2", precio_referencial_clp: 20015, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MPAVVIN01", descripcion: "PAV. VINILICO IGUAZU DE MK", unidad: "m2", precio_referencial_clp: 14318, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CPAVPI006", descripcion: "Instalación Piso vinílico", unidad: "un", precio_referencial_clp: 4200, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MPAVLA01", descripcion: "Cartón corrugado de protección", unidad: "m2", precio_referencial_clp: 450, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "331501", descripcion: "PAV. CERAMICO NEVADA 40x40", unidad: "m2", precio_referencial_clp: 11959, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MPAVCE20", descripcion: "PAV. CERAMICO NEVADA 40x40", unidad: "m2", precio_referencial_clp: 4747, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CREVCE02", descripcion: "Instalacion ceramica de pisos y muros", unidad: "m2", precio_referencial_clp: 4800, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPAVCA01", descripcion: "PAVIMENTO CAUCHO KID ZONE", unidad: "m2", precio_referencial_clp: 60000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "351141", descripcion: "PORCELANATO KING DECK SOBRE PLOTS", unidad: "m2", precio_referencial_clp: 61234, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MPAVPL01", descripcion: "Plots regulables c/accesorios", unidad: "m2", precio_referencial_clp: 25834, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MPAVMG01", descripcion: "PORCELANATO KING DECK SOBRE PLOTS", unidad: "m2", precio_referencial_clp: 20000, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPAVPL01", descripcion: "Instalación de plots + porcelanato", unidad: "m2", precio_referencial_clp: 14400, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPAVCS01", descripcion: "Sello concret seal", unidad: "m2", precio_referencial_clp: 2000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPINMAO1", descripcion: "PINTURA MATAPOLVO GRIS EN CAJA ESCALERA", unidad: "m2", precio_referencial_clp: 7000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "362201", descripcion: "Ranurado de rampas vehiculares", unidad: "m2", precio_referencial_clp: 4310, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPINTE01", descripcion: "FRANJA TEXTURADA ESCALERAS", unidad: "m2", precio_referencial_clp: 7000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "31007", descripcion: "Empastado", unidad: "m2", precio_referencial_clp: 1600, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPINEM01", descripcion: "Empaste cielos y muros", unidad: "m2", precio_referencial_clp: 1600, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "3123123", descripcion: "Esmalte al agua", unidad: "m2", precio_referencial_clp: 3500, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPINES03", descripcion: "Esmalte al agua blanco semibrillo", unidad: "m2", precio_referencial_clp: 3500, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "310012", descripcion: "Oleo", unidad: "m2", precio_referencial_clp: 3500, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPINOL34", descripcion: "Óleo", unidad: "m2", precio_referencial_clp: 3500, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "352003", descripcion: "Pintura en cornisas", unidad: "ml", precio_referencial_clp: 1200, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPINCOR01", descripcion: "Pintura en cornisas", unidad: "ml", precio_referencial_clp: 1200, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "340271", descripcion: "Martelina grano azúcar", unidad: "m2", precio_referencial_clp: 6500, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPINMA01", descripcion: "Martelina grano azúcar", unidad: "m2", precio_referencial_clp: 6500, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "340272", descripcion: "Martelina grano 30 exterior", unidad: "m2", precio_referencial_clp: 6000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPINMA02", descripcion: "Martelina grano 30 exterior", unidad: "m2", precio_referencial_clp: 6000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "3123125", descripcion: "Esmalte al agua puertas", unidad: "m2", precio_referencial_clp: 4500, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPINES12", descripcion: "Esmalte al agua puertas", unidad: "m2", precio_referencial_clp: 4500, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPINLO01", descripcion: "Pintura Losalín Cajas Escalas", unidad: "m2", precio_referencial_clp: 4500, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "3123144", descripcion: "Pintura demarcación", unidad: "ML", precio_referencial_clp: 2800, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPINCO02", descripcion: "Pintura demarcación", unidad: "ML", precio_referencial_clp: 2800, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "312401", descripcion: "Esmalte sintético", unidad: "m2", precio_referencial_clp: 5000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPINESM02", descripcion: "Esmalte de metales", unidad: "m2", precio_referencial_clp: 5000, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "330376", descripcion: "Gres Porcelanico District White 15x60", unidad: "m2", precio_referencial_clp: 16882, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MREVCER13", descripcion: "Bekron AC", unidad: "kg", precio_referencial_clp: 306, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CREVPO01", descripcion: "Instalación revestimiento porcelanato", unidad: "m2", precio_referencial_clp: 6000, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "330377", descripcion: "Gres Porcelanico Dansk Light Grey 20x120", unidad: "m2", precio_referencial_clp: 26997, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MPAVPOR42", descripcion: "Gres Porcelanico Dansk Light Grey 20x120", unidad: "m2", precio_referencial_clp: 15540, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MPAVAL01", descripcion: "Terminal de aluminio mate 12mm", unidad: "tira", precio_referencial_clp: 7202, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "3303743", descripcion: "Cerámica Nevada Blanco mate 30x45", unidad: "M2", precio_referencial_clp: 13563, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MREVCE831", descripcion: "Cerámica Nevada Blanco mate 30x45", unidad: "m2", precio_referencial_clp: 6342, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CREVCER88", descripcion: "Biselado", unidad: "ml", precio_referencial_clp: 3200, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "CREVCER02", descripcion: "Instalacion ceramica de muros y pisos", unidad: "m2", precio_referencial_clp: 4500, tipo: "MO", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "3131701", descripcion: "Preparación muros para recibir papel mural", unidad: "m2", precio_referencial_clp: 1200, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPINPA01", descripcion: "Preparación para papel", unidad: "M2", precio_referencial_clp: 1200, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "31318001", descripcion: "Papel mural Oxford White Soft 280 gr. Carpenter", unidad: "m2", precio_referencial_clp: 2602, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MPINPA01", descripcion: "Pegamento papel mural", unidad: "m2", precio_referencial_clp: 139, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "MREVPA11", descripcion: "Papel mural Oxford White Soft 280 gr. Carpenter", unidad: "m2", precio_referencial_clp: 900, tipo: "MAT", fuente: "Edificio Ñuñoa 2024" },
  { codigo: "SPINEMP01", descripcion: "EMPAPELADO MUROS", unidad: "M2", precio_referencial_clp: 1500, tipo: "SC", fuente: "Edificio Ñuñoa 2024" },
];

// =============================================================================
// 4. APUs REALES — Edificio Ñuñoa 2024 (muestra representativa)
// =============================================================================

export const APUS_NUÑOA_2024: APUSeed[] = [
  {
    codigo: "1.1.1", capitulo: "Obras provisorias", subcapitulo: "Socalzado",
    descripcion: "Excavación de Pilas", unidad: "ml", precio_unitario_clp: 36630, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "300123", descripcion: "Excavación de pilas", unidad: "ml", cantidad: 1.11, precio_clp: 33000, tipo: "SC" },
    { codigo: "CMOVSO01", descripcion: "SC Excavación pilas de entibación", unidad: "ml", cantidad: 1.0, precio_clp: 33000, tipo: "MO" }
    ],
  },
  {
    codigo: "1.1.2", capitulo: "Obras provisorias", subcapitulo: "Socalzado",
    descripcion: "Enfierradura de Pilas", unidad: "Kg", precio_unitario_clp: 607, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "202206", descripcion: "Fierro de pilas", unidad: "kg", cantidad: 1.0, precio_clp: 607, tipo: "SC" },
    { codigo: "MENFAC01", descripcion: "Acero A63-42H", unidad: "kg", cantidad: 1.05, precio_clp: 500, tipo: "MAT" },
    { codigo: "MMOLSM001", descripcion: "Separadores de Moldaje", unidad: "un", cantidad: 0.2, precio_clp: 26, tipo: "MAT" },
    { codigo: "MENFAL018", descripcion: "Alambre negro n° 18", unidad: "kg", cantidad: 0.01, precio_clp: 700, tipo: "MAT" },
    { codigo: "CMOVSO02", descripcion: "SC enfierradura de pilas", unidad: "kg", cantidad: 1.0, precio_clp: 70, tipo: "MO" }
    ],
  },
  {
    codigo: "1.1.3", capitulo: "Obras provisorias", subcapitulo: "Socalzado",
    descripcion: "Hormigón de Pilas", unidad: "m3", precio_unitario_clp: 104484, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "125001", descripcion: "Hormigón de pilas", unidad: "m3", cantidad: 1.0, precio_clp: 104484, tipo: "SC" },
    { codigo: "MHORHI01", descripcion: "Aditivo hidrófugo en premezclados", unidad: "m3", cantidad: 1.3, precio_clp: 4193, tipo: "MAT" },
    { codigo: "MHORAD010", descripcion: "Intraplast", unidad: "kg", cantidad: 4.0, precio_clp: 1045, tipo: "MAT" },
    { codigo: "MHORENPRM1", descripcion: "Muestras  hormigon 3 probetas a compresion", unidad: "un", cantidad: 0.02, precio_clp: 69000, tipo: "MAT" },
    { codigo: "MHORPR06", descripcion: "Hormigón HB40 90 20/10", unidad: "m3", cantidad: 1.3, precio_clp: 60658, tipo: "MAT" },
    { codigo: "MHORSB01", descripcion: "Servicio de Bombeo", unidad: "m3", cantidad: 1.3, precio_clp: 9783, tipo: "MAT" },
    { codigo: "CMOVSO04", descripcion: "SC Hormigonado de pilas", unidad: "m3", cantidad: 1.0, precio_clp: 1900, tipo: "MO" }
    ],
  },
  {
    codigo: "1.1.4", capitulo: "Obras provisorias", subcapitulo: "Socalzado",
    descripcion: "Moldaje de Pilas", unidad: "ml", precio_unitario_clp: 7437, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "202207", descripcion: "Moldaje de pilas", unidad: "m2", cantidad: 1.0, precio_clp: 7437, tipo: "SC" },
    { codigo: "MMOLTE01", descripcion: "Terciado moldaje", unidad: "m2", cantidad: 0.2, precio_clp: 7286, tipo: "MAT" },
    { codigo: "MMOLPE15", descripcion: "Pino bruto Moldaje para pilas", unidad: "plg", cantidad: 1.0, precio_clp: 2350, tipo: "MAT" },
    { codigo: "MMOLDE01", descripcion: "Desmoldante", unidad: "lit", cantidad: 0.06, precio_clp: 500, tipo: "MAT" },
    { codigo: "CMOVSO03", descripcion: "SC Moldaje de pilas", unidad: "ml", cantidad: 1.2, precio_clp: 3000, tipo: "MO" }
    ],
  },
  {
    codigo: "1.1.5", capitulo: "Obras provisorias", subcapitulo: "Socalzado",
    descripcion: "Anclajes de Pilas", unidad: "uni", precio_unitario_clp: 523160, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "202210", descripcion: "Anclajes", unidad: "un", cantidad: 1.0, precio_clp: 517600, tipo: "SC" },
    { codigo: "SMOVAN01", descripcion: "Anclajes de pilas", unidad: "un", cantidad: 1.0, precio_clp: 517600, tipo: "SC" },
    { codigo: "202211", descripcion: "Pasadas PVC hidráulico", unidad: "un", cantidad: 1.0, precio_clp: 5560, tipo: "SC" },
    { codigo: "MCANPVC03", descripcion: "Cañería PVC HIDR. 160mm", unidad: "ml", cantidad: 1.0, precio_clp: 5560, tipo: "MAT" }
    ],
  },
  {
    codigo: "1.1.6", capitulo: "Obras provisorias", subcapitulo: "Socalzado",
    descripcion: "Entibación de pilas", unidad: "ml", precio_unitario_clp: 27400, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "305226", descripcion: "Entibación para pilas", unidad: "ml", cantidad: 1.0, precio_clp: 27400, tipo: "SC" },
    { codigo: "MMOLPE15", descripcion: "Pino bruto Moldaje para pilas", unidad: "plg", cantidad: 4.0, precio_clp: 2350, tipo: "MAT" },
    { codigo: "CMOVSO05", descripcion: "Entibación", unidad: "ml", cantidad: 1.0, precio_clp: 18000, tipo: "MO" }
    ],
  },
  {
    codigo: "1.1.7", capitulo: "Obras provisorias", subcapitulo: "Socalzado",
    descripcion: "Lecchada de cemento", unidad: "m2", precio_unitario_clp: 3180, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "202060", descripcion: "Lechada de cemento en taludes", unidad: "m2", cantidad: 1.0, precio_clp: 3180, tipo: "SC" },
    { codigo: "MREVCC01", descripcion: "Cemento corriente", unidad: "saco", cantidad: 0.4, precio_clp: 3050, tipo: "MAT" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.07, precio_clp: 28000, tipo: "MO" }
    ],
  },
  {
    codigo: "1.2.1", capitulo: "Obras provisorias", subcapitulo: "Trazados y Niveles",
    descripcion: "Niveletas", unidad: "gl", precio_unitario_clp: 522300, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "106101", descripcion: "NIVELETAS", unidad: "ml", cantidad: 150.0, precio_clp: 3482, tipo: "SC" },
    { codigo: "MMOLMA02", descripcion: "Pino Bruto", unidad: "plg", cantidad: 0.4, precio_clp: 2350, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.05, precio_clp: 839, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.05, precio_clp: 50000, tipo: "MO" }
    ],
  },
  {
    codigo: "1.2.2", capitulo: "Obras provisorias", subcapitulo: "Trazados y Niveles",
    descripcion: "Trazado y Niveles Generales", unidad: "gl", precio_unitario_clp: 2000000, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "106102", descripcion: "MATERIALES DE TRAZADO", unidad: "gl", cantidad: 1.0, precio_clp: 2000000, tipo: "SC" },
    { codigo: "MINFTR01", descripcion: "Materiales de trazado", unidad: "gl", cantidad: 1.0, precio_clp: 2000000, tipo: "MAT" }
    ],
  },
  {
    codigo: "1.3.1.1", capitulo: "Obras provisorias", subcapitulo: "Instalación de Faenas",
    descripcion: "OSB", unidad: "ml", precio_unitario_clp: 38002, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "101105", descripcion: "OSB 2.40", unidad: "ml", cantidad: 1.0, precio_clp: 38002, tipo: "SC" },
    { codigo: "MMOL009", descripcion: "OSB 18mm", unidad: "m2", cantidad: 2.4, precio_clp: 4740, tipo: "MAT" },
    { codigo: "MMOLMA02", descripcion: "Pino Bruto", unidad: "plg", cantidad: 3.33, precio_clp: 2350, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.12, precio_clp: 50000, tipo: "MO" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.1, precio_clp: 28000, tipo: "MO" },
    { codigo: "MMETCM01", descripcion: "Insumos Carpintería Metálica", unidad: "kg", cantidad: 4.0, precio_clp: 1300, tipo: "MAT" },
    { codigo: "CMETCM01", descripcion: "Instalación Carpintería metálica", unidad: "kg", cantidad: 4.0, precio_clp: 1200, tipo: "MO" }
    ],
  },
  {
    codigo: "1.3.1.2", capitulo: "Obras provisorias", subcapitulo: "Instalación de Faenas",
    descripcion: "Malla Rashel", unidad: "ml", precio_unitario_clp: 29316, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "101104", descripcion: "Malla Rashell sobre cierres", unidad: "ml", cantidad: 1.0, precio_clp: 29316, tipo: "SC" },
    { codigo: "MINFIP02", descripcion: "Malla raschel const 80% verde 4,20x100mts (rollo)", unidad: "roll", cantidad: 0.024, precio_clp: 85000, tipo: "MAT" },
    { codigo: "MINFIP12", descripcion: "Broche para malla raschel", unidad: "un", cantidad: 10.0, precio_clp: 65, tipo: "MAT" },
    { codigo: "MMOLMA02", descripcion: "Pino Bruto", unidad: "plg", cantidad: 3.33, precio_clp: 2350, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.12, precio_clp: 50000, tipo: "MO" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.1, precio_clp: 28000, tipo: "MO" },
    { codigo: "MMETCM01", descripcion: "Insumos Carpintería Metálica", unidad: "kg", cantidad: 4.0, precio_clp: 1300, tipo: "MAT" },
    { codigo: "CMETCM01", descripcion: "Instalación Carpintería metálica", unidad: "kg", cantidad: 4.0, precio_clp: 1200, tipo: "MO" }
    ],
  },
  {
    codigo: "1.3.2", capitulo: "Obras provisorias", subcapitulo: "Instalación de Faenas",
    descripcion: "Instalaciones Provisorias", unidad: "gl", precio_unitario_clp: 10500000, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "222233", descripcion: "Instalaciones Eléctricas Construcciones Provisorias", unidad: "gl", cantidad: 1.0, precio_clp: 6000000, tipo: "SC" },
    { codigo: "MINFEL09", descripcion: "Materiales Redes eléctricas provisorias", unidad: "gl", cantidad: 1.0, precio_clp: 3500000, tipo: "MAT" },
    { codigo: "CINFEL01", descripcion: "Subc instalación eléctrica redes provisorias", unidad: "hd", cantidad: 50.0, precio_clp: 50000, tipo: "MO" },
    { codigo: "222131", descripcion: "Instalaciones provisorias de Agua Potable y Alc", unidad: "gl", cantidad: 1.0, precio_clp: 4500000, tipo: "SC" },
    { codigo: "MINFPROV03", descripcion: "Materiales Instalaciones provisorias AP y Alc", unidad: "gl", cantidad: 1.0, precio_clp: 2000000, tipo: "MAT" },
    { codigo: "CINFSA01", descripcion: "Subcontrato instalaciones sanitarias I Faenas", unidad: "hd", cantidad: 50.0, precio_clp: 50000, tipo: "MO" }
    ],
  },
  {
    codigo: "1.3.3", capitulo: "Obras provisorias", subcapitulo: "Instalación de Faenas",
    descripcion: "Oficinas y Bodegas", unidad: "gl", precio_unitario_clp: 13600000, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "222021", descripcion: "Oficinas Técnicas y Administrativas", unidad: "m2", cantidad: 160.0, precio_clp: 85000, tipo: "SC" },
    { codigo: "MINFIP07", descripcion: "Materiales construcción de oficinas", unidad: "m2", cantidad: 1.0, precio_clp: 50000, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.7, precio_clp: 50000, tipo: "MO" }
    ],
  },
  {
    codigo: "1.3.4", capitulo: "Obras provisorias", subcapitulo: "Instalación de Faenas",
    descripcion: "Baños y Comedores", unidad: "gl", precio_unitario_clp: 26400000, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "222024", descripcion: "Talleres deTrabajo", unidad: "m2", cantidad: 100.0, precio_clp: 40000, tipo: "SC" },
    { codigo: "MINFIP09", descripcion: "Materiales construcción de talleres", unidad: "m2", cantidad: 1.0, precio_clp: 15000, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.5, precio_clp: 50000, tipo: "MO" },
    { codigo: "222025", descripcion: "Bodegas de Materiales", unidad: "m2", cantidad: 100.0, precio_clp: 50000, tipo: "SC" },
    { codigo: "MINFIP04", descripcion: "Materiales Construcción de bodegas", unidad: "m2", cantidad: 1.0, precio_clp: 25000, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.5, precio_clp: 50000, tipo: "MO" },
    { codigo: "222022", descripcion: "Vestuario Personal", unidad: "m2", cantidad: 300.0, precio_clp: 58000, tipo: "SC" },
    { codigo: "MINFIP08", descripcion: "Materiales construcción vestuarios", unidad: "m2", cantidad: 1.0, precio_clp: 40000, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.36, precio_clp: 50000, tipo: "MO" }
    ],
  },
  {
    codigo: "1.3.5", capitulo: "Obras provisorias", subcapitulo: "Instalación de Faenas",
    descripcion: "Letreros", unidad: "uni", precio_unitario_clp: 550000, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "1110001", descripcion: "Letrero de obra", unidad: "un", cantidad: 1.0, precio_clp: 550000, tipo: "SC" },
    { codigo: "MINFIP01", descripcion: "LETRERO DE LA OBRA", unidad: "gl", cantidad: 1.0, precio_clp: 300000, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 5.0, precio_clp: 50000, tipo: "MO" }
    ],
  },
  {
    codigo: "1.3.6", capitulo: "Obras provisorias", subcapitulo: "Instalación de Faenas",
    descripcion: "Instalación Grúa torre", unidad: "un", precio_unitario_clp: 6075138, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "203011", descripcion: "Hormigón  H25-90 Fundaciones", unidad: "m3", cantidad: 37.5, precio_clp: 63969, tipo: "SC" },
    { codigo: "MHORPR14", descripcion: "Hormigón HN-25 20/10", unidad: "m3", cantidad: 1.1, precio_clp: 46399, tipo: "MAT" },
    { codigo: "OHORCO01", descripcion: "Concretero", unidad: "hd", cantidad: 0.3, precio_clp: 43100, tipo: "MO" },
    { codigo: "2040101", descripcion: "Provisión  y colocacion fierro", unidad: "kg", cantidad: 3750.0, precio_clp: 901, tipo: "SC" },
    { codigo: "MENFAC01", descripcion: "Acero A63-42H", unidad: "kg", cantidad: 1.05, precio_clp: 500, tipo: "MAT" },
    { codigo: "MENFAL018", descripcion: "Alambre negro n° 18", unidad: "kg", cantidad: 0.023, precio_clp: 700, tipo: "MAT" },
    { codigo: "MMOLSM001", descripcion: "Separadores de Moldaje", unidad: "un", cantidad: 0.4, precio_clp: 26, tipo: "MAT" },
    { codigo: "CENFAC01", descripcion: "Fierro prep. y colocacion", unidad: "kg", cantidad: 1.0, precio_clp: 350, tipo: "MO" },
    { codigo: "2020301", descripcion: "Excavación masiva c/retiro", unidad: "m3", cantidad: 50.0, precio_clp: 5951, tipo: "SC" },
    { codigo: "SMOVEX01", descripcion: "Excavación masiva c/retiro", unidad: "m3", cantidad: 1.0, precio_clp: 5951, tipo: "SC" }
    ],
  },
  {
    codigo: "1.3.7", capitulo: "Obras provisorias", subcapitulo: "Instalación de Faenas",
    descripcion: "Grúa torre", unidad: "mes", precio_unitario_clp: 6143752, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "351203", descripcion: "Grúa torre", unidad: "mes", cantidad: 1.0, precio_clp: 6143752, tipo: "SC" }
    ],
  },
  {
    codigo: "2.1.1", capitulo: "Obra Gruesa", subcapitulo: "Movimientos de Tierra",
    descripcion: "Excavación Masiva con Retiro", unidad: "m3", precio_unitario_clp: 5951, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2020301", descripcion: "Excavación masiva c/retiro", unidad: "m3", cantidad: 1.0, precio_clp: 5951, tipo: "SC" },
    { codigo: "SMOVEX01", descripcion: "Excavación masiva c/retiro", unidad: "m3", cantidad: 1.0, precio_clp: 5951, tipo: "SC" }
    ],
  },
  {
    codigo: "2.1.2", capitulo: "Obra Gruesa", subcapitulo: "Movimientos de Tierra",
    descripcion: "Excavación de Fundaciones", unidad: "m3", precio_unitario_clp: 9976, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2020303", descripcion: "Excavaciones a máquina fundaciones", unidad: "m2", cantidad: 0.5, precio_clp: 5951, tipo: "SC" },
    { codigo: "SMOVEX01", descripcion: "Excavación masiva c/retiro", unidad: "m3", cantidad: 1.0, precio_clp: 5951, tipo: "SC" },
    { codigo: "2020302", descripcion: "Excavaciones a mano", unidad: "m3", cantidad: 0.5, precio_clp: 14000, tipo: "SC" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.5, precio_clp: 28000, tipo: "MO" }
    ],
  },
  {
    codigo: "2.1.3", capitulo: "Obra Gruesa", subcapitulo: "Movimientos de Tierra",
    descripcion: "Rellenos de taludes", unidad: "m3", precio_unitario_clp: 15026, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2020405", descripcion: "Rellenos compactados c/mat estab", unidad: "m3", cantidad: 1.0, precio_clp: 15026, tipo: "SC" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.15, precio_clp: 28000, tipo: "MO" }
    ],
  },
  {
    codigo: "2.1.4", capitulo: "Obra Gruesa", subcapitulo: "Movimientos de Tierra",
    descripcion: "Rellenos Laterales Fundaciones", unidad: "m3", precio_unitario_clp: 7876, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2020404", descripcion: "Rellenos compactados c/mat excav", unidad: "m3", cantidad: 1.0, precio_clp: 7876, tipo: "SC" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.15, precio_clp: 28000, tipo: "MO" }
    ],
  },
  {
    codigo: "2.1.5", capitulo: "Obra Gruesa", subcapitulo: "Movimientos de Tierra",
    descripcion: "Retiro General de Escombros", unidad: "m3", precio_unitario_clp: 10800, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "202072", descripcion: "Retiro de Escombros", unidad: "m3", cantidad: 1.0, precio_clp: 10800, tipo: "SC" },
    { codigo: "SMOVEX03", descripcion: "Flete escombros", unidad: "m3", cantidad: 1.0, precio_clp: 8000, tipo: "SC" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.1, precio_clp: 28000, tipo: "MO" }
    ],
  },
  {
    codigo: "2.2.1", capitulo: "Obra Gruesa", subcapitulo: "Moldajes",
    descripcion: "Moldaje de Fundaciones", unidad: "m2", precio_unitario_clp: 3994, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "205101", descripcion: "Encintado de fundaciones", unidad: "m2", cantidad: 1.0, precio_clp: 3994, tipo: "SC" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.1, precio_clp: 839, tipo: "MAT" },
    { codigo: "MMOLMA02", descripcion: "Pino Bruto", unidad: "plg", cantidad: 0.6, precio_clp: 2350, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.05, precio_clp: 50000, tipo: "MO" }
    ],
  },
  {
    codigo: "2.2.2", capitulo: "Obra Gruesa", subcapitulo: "Moldajes",
    descripcion: "Moldaje de Muros", unidad: "m2", precio_unitario_clp: 9528, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2050102", descripcion: "Moldaje Muros", unidad: "m2", cantidad: 1.0, precio_clp: 9528, tipo: "SC" },
    { codigo: "MMOLDE01", descripcion: "Desmoldante", unidad: "lit", cantidad: 0.065, precio_clp: 500, tipo: "MAT" },
    { codigo: "MMOLMA02", descripcion: "Pino Bruto", unidad: "plg", cantidad: 0.05, precio_clp: 2350, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 1.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.05, precio_clp: 839, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.12, precio_clp: 50000, tipo: "MO" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.04, precio_clp: 28000, tipo: "MO" }
    ],
  },
  {
    codigo: "2.2.3", capitulo: "Obra Gruesa", subcapitulo: "Moldajes",
    descripcion: "Moldaje de Losas", unidad: "m2", precio_unitario_clp: 10710, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2050104", descripcion: "Moldaje Losas", unidad: "m2", cantidad: 1.0, precio_clp: 10710, tipo: "SC" },
    { codigo: "MMOLTE01", descripcion: "Terciado moldaje", unidad: "m2", cantidad: 0.2, precio_clp: 7286, tipo: "MAT" },
    { codigo: "MMOLDE01", descripcion: "Desmoldante", unidad: "lit", cantidad: 0.03, precio_clp: 500, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.2, precio_clp: 839, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.1, precio_clp: 50000, tipo: "MO" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.04, precio_clp: 28000, tipo: "MO" }
    ],
  },
  {
    codigo: "2.2.4", capitulo: "Obra Gruesa", subcapitulo: "Moldajes",
    descripcion: "Moldaje de Vigas", unidad: "m2", precio_unitario_clp: 13520, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2631", descripcion: "Moldaje Vigas", unidad: "m2", cantidad: 1.0, precio_clp: 13520, tipo: "SC" },
    { codigo: "MMOLTE01", descripcion: "Terciado moldaje", unidad: "m2", cantidad: 0.2, precio_clp: 7286, tipo: "MAT" },
    { codigo: "MMOLDE01", descripcion: "Desmoldante", unidad: "lit", cantidad: 0.03, precio_clp: 500, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.2, precio_clp: 839, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.12, precio_clp: 50000, tipo: "MO" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.06, precio_clp: 28000, tipo: "MO" }
    ],
  },
  {
    codigo: "2.2.5", capitulo: "Obra Gruesa", subcapitulo: "Moldajes",
    descripcion: "Moldaje escalas", unidad: "m2", precio_unitario_clp: 13648, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "264", descripcion: "Moldajes escaleras", unidad: "m2", cantidad: 1.0, precio_clp: 13648, tipo: "SC" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.2, precio_clp: 839, tipo: "MAT" },
    { codigo: "MMOLTE01", descripcion: "Terciado moldaje", unidad: "m2", cantidad: 0.25, precio_clp: 7286, tipo: "MAT" },
    { codigo: "MMOLMA02", descripcion: "Pino Bruto", unidad: "plg", cantidad: 0.7, precio_clp: 2350, tipo: "MAT" },
    { codigo: "MMOLDE01", descripcion: "Desmoldante", unidad: "lit", cantidad: 0.01, precio_clp: 500, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.2, precio_clp: 50000, tipo: "MO" }
    ],
  },
  {
    codigo: "2.2.6", capitulo: "Obra Gruesa", subcapitulo: "Moldajes",
    descripcion: "Moldaje de muros contraterreno", unidad: "m2", precio_unitario_clp: 15808, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "262120", descripcion: "Moldaje contra terreno", unidad: "m2", cantidad: 1.0, precio_clp: 15808, tipo: "SC" },
    { codigo: "MMOLDE01", descripcion: "Desmoldante", unidad: "lit", cantidad: 0.065, precio_clp: 500, tipo: "MAT" },
    { codigo: "MMOLMA02", descripcion: "Pino Bruto", unidad: "plg", cantidad: 0.05, precio_clp: 2350, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 1.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.05, precio_clp: 839, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.18, precio_clp: 50000, tipo: "MO" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.05, precio_clp: 28000, tipo: "MO" }
    ],
  },
  {
    codigo: "2.3.1", capitulo: "Obra Gruesa", subcapitulo: "Enfierraduras",
    descripcion: "Enfierradura de Fundaciones", unidad: "Kg", precio_unitario_clp: 901, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2040101", descripcion: "Provisión  y colocacion fierro", unidad: "kg", cantidad: 1.0, precio_clp: 901, tipo: "SC" },
    { codigo: "MENFAC01", descripcion: "Acero A63-42H", unidad: "kg", cantidad: 1.05, precio_clp: 500, tipo: "MAT" },
    { codigo: "MENFAL018", descripcion: "Alambre negro n° 18", unidad: "kg", cantidad: 0.023, precio_clp: 700, tipo: "MAT" },
    { codigo: "MMOLSM001", descripcion: "Separadores de Moldaje", unidad: "un", cantidad: 0.4, precio_clp: 26, tipo: "MAT" },
    { codigo: "CENFAC01", descripcion: "Fierro prep. y colocacion", unidad: "kg", cantidad: 1.0, precio_clp: 350, tipo: "MO" }
    ],
  },
  {
    codigo: "2.3.2", capitulo: "Obra Gruesa", subcapitulo: "Enfierraduras",
    descripcion: "Enfierradura de Muros", unidad: "Kg", precio_unitario_clp: 901, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2040101", descripcion: "Provisión  y colocacion fierro", unidad: "kg", cantidad: 1.0, precio_clp: 901, tipo: "SC" },
    { codigo: "MENFAC01", descripcion: "Acero A63-42H", unidad: "kg", cantidad: 1.05, precio_clp: 500, tipo: "MAT" },
    { codigo: "MENFAL018", descripcion: "Alambre negro n° 18", unidad: "kg", cantidad: 0.023, precio_clp: 700, tipo: "MAT" },
    { codigo: "MMOLSM001", descripcion: "Separadores de Moldaje", unidad: "un", cantidad: 0.4, precio_clp: 26, tipo: "MAT" },
    { codigo: "CENFAC01", descripcion: "Fierro prep. y colocacion", unidad: "kg", cantidad: 1.0, precio_clp: 350, tipo: "MO" }
    ],
  },
  {
    codigo: "2.3.3", capitulo: "Obra Gruesa", subcapitulo: "Enfierraduras",
    descripcion: "Enfierradura de Losas", unidad: "Kg", precio_unitario_clp: 901, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2040101", descripcion: "Provisión  y colocacion fierro", unidad: "kg", cantidad: 1.0, precio_clp: 901, tipo: "SC" },
    { codigo: "MENFAC01", descripcion: "Acero A63-42H", unidad: "kg", cantidad: 1.05, precio_clp: 500, tipo: "MAT" },
    { codigo: "MENFAL018", descripcion: "Alambre negro n° 18", unidad: "kg", cantidad: 0.023, precio_clp: 700, tipo: "MAT" },
    { codigo: "MMOLSM001", descripcion: "Separadores de Moldaje", unidad: "un", cantidad: 0.4, precio_clp: 26, tipo: "MAT" },
    { codigo: "CENFAC01", descripcion: "Fierro prep. y colocacion", unidad: "kg", cantidad: 1.0, precio_clp: 350, tipo: "MO" }
    ],
  },
  {
    codigo: "2.3.4", capitulo: "Obra Gruesa", subcapitulo: "Enfierraduras",
    descripcion: "Enfierradura de Vigas", unidad: "Kg", precio_unitario_clp: 901, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2040101", descripcion: "Provisión  y colocacion fierro", unidad: "kg", cantidad: 1.0, precio_clp: 901, tipo: "SC" },
    { codigo: "MENFAC01", descripcion: "Acero A63-42H", unidad: "kg", cantidad: 1.05, precio_clp: 500, tipo: "MAT" },
    { codigo: "MENFAL018", descripcion: "Alambre negro n° 18", unidad: "kg", cantidad: 0.023, precio_clp: 700, tipo: "MAT" },
    { codigo: "MMOLSM001", descripcion: "Separadores de Moldaje", unidad: "un", cantidad: 0.4, precio_clp: 26, tipo: "MAT" },
    { codigo: "CENFAC01", descripcion: "Fierro prep. y colocacion", unidad: "kg", cantidad: 1.0, precio_clp: 350, tipo: "MO" }
    ],
  },
  {
    codigo: "2.3.5", capitulo: "Obra Gruesa", subcapitulo: "Enfierraduras",
    descripcion: "Enfierradura escalas", unidad: "Kg", precio_unitario_clp: 901, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2040101", descripcion: "Provisión  y colocacion fierro", unidad: "kg", cantidad: 1.0, precio_clp: 901, tipo: "SC" },
    { codigo: "MENFAC01", descripcion: "Acero A63-42H", unidad: "kg", cantidad: 1.05, precio_clp: 500, tipo: "MAT" },
    { codigo: "MENFAL018", descripcion: "Alambre negro n° 18", unidad: "kg", cantidad: 0.023, precio_clp: 700, tipo: "MAT" },
    { codigo: "MMOLSM001", descripcion: "Separadores de Moldaje", unidad: "un", cantidad: 0.4, precio_clp: 26, tipo: "MAT" },
    { codigo: "CENFAC01", descripcion: "Fierro prep. y colocacion", unidad: "kg", cantidad: 1.0, precio_clp: 350, tipo: "MO" }
    ],
  },
  {
    codigo: "2.3.6", capitulo: "Obra Gruesa", subcapitulo: "Enfierraduras",
    descripcion: "Enfierradura de muros contraterreno", unidad: "Kg", precio_unitario_clp: 901, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2040101", descripcion: "Provisión  y colocacion fierro", unidad: "kg", cantidad: 1.0, precio_clp: 901, tipo: "SC" },
    { codigo: "MENFAC01", descripcion: "Acero A63-42H", unidad: "kg", cantidad: 1.05, precio_clp: 500, tipo: "MAT" },
    { codigo: "MENFAL018", descripcion: "Alambre negro n° 18", unidad: "kg", cantidad: 0.023, precio_clp: 700, tipo: "MAT" },
    { codigo: "MMOLSM001", descripcion: "Separadores de Moldaje", unidad: "un", cantidad: 0.4, precio_clp: 26, tipo: "MAT" },
    { codigo: "CENFAC01", descripcion: "Fierro prep. y colocacion", unidad: "kg", cantidad: 1.0, precio_clp: 350, tipo: "MO" }
    ],
  },
  {
    codigo: "2.4.1", capitulo: "Obra Gruesa", subcapitulo: "Hormigones",
    descripcion: "Hormigón de Radieres", unidad: "m2", precio_unitario_clp: 17196, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "326669", descripcion: "Preparación de la rasante", unidad: "m2", cantidad: 1.0, precio_clp: 813, tipo: "SC" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.02, precio_clp: 28000, tipo: "MO" },
    { codigo: "2020404", descripcion: "Rellenos compactados c/mat excav", unidad: "m3", cantidad: 0.2, precio_clp: 7876, tipo: "SC" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.15, precio_clp: 28000, tipo: "MO" },
    { codigo: "330187", descripcion: "Malla Acma C-188", unidad: "m2", cantidad: 0.2, precio_clp: 2623, tipo: "SC" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.02, precio_clp: 28000, tipo: "MO" },
    { codigo: "MENFMA03", descripcion: "Malla Acma C-188       3.00 kg/m2", unidad: "m2", cantidad: 1.1, precio_clp: 1875, tipo: "MAT" },
    { codigo: "203073", descripcion: "Muestras de hormigon", unidad: "m3", cantidad: 0.002, precio_clp: 69000, tipo: "SC" },
    { codigo: "MHORENPRM1", descripcion: "Muestras  hormigon 3 probetas a compresion", unidad: "un", cantidad: 1.0, precio_clp: 69000, tipo: "MAT" },
    { codigo: "2431", descripcion: "Radieres e=12  H-25", unidad: "m2", cantidad: 0.5, precio_clp: 11752, tipo: "SC" },
    { codigo: "MHORPR01", descripcion: "Hormigón HB-25-90-20-10", unidad: "m3", cantidad: 0.125, precio_clp: 69883, tipo: "MAT" },
    { codigo: "OHORCO01", descripcion: "Concretero", unidad: "hd", cantidad: 0.07, precio_clp: 43100, tipo: "MO" },
    { codigo: "24101", descripcion: "Radieres e=12 HF-5", unidad: "m2", cantidad: 0.5, precio_clp: 11847, tipo: "SC" },
    { codigo: "MHORHF01", descripcion: "Hormigón HF50", unidad: "m3", cantidad: 0.13, precio_clp: 67920, tipo: "MAT" },
    { codigo: "OHORCO01", descripcion: "Concretero", unidad: "hd", cantidad: 0.07, precio_clp: 43100, tipo: "MO" },
    { codigo: "234322", descripcion: "Film polietileno 0.2 mm", unidad: "m2", cantidad: 1.0, precio_clp: 995, tipo: "SC" },
    { codigo: "MIMPPOL20", descripcion: "Polietileno 0.2 mm", unidad: "m2", cantidad: 1.1, precio_clp: 650, tipo: "MAT" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.01, precio_clp: 28000, tipo: "MO" },
    { codigo: "606020", descripcion: "Aserrado y Sello juntas", unidad: "ml", cantidad: 0.5, precio_clp: 2700, tipo: "SC" },
    { codigo: "SPAVHOR52", descripcion: "Sellado Juntas Pavimento", unidad: "ml", cantidad: 1.0, precio_clp: 1800, tipo: "SC" },
    { codigo: "SPAVHOR59", descripcion: "Aserrado de Juntas", unidad: "ml", cantidad: 1.0, precio_clp: 900, tipo: "SC" }
    ],
  },
  {
    codigo: "2.4.2", capitulo: "Obra Gruesa", subcapitulo: "Hormigones",
    descripcion: "Hormigón de Emplantillados", unidad: "m3", precio_unitario_clp: 76418, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "253002", descripcion: "hormigón emplantillado 170 kg cem./m3", unidad: "m3", cantidad: 1.0, precio_clp: 76418, tipo: "SC" },
    { codigo: "MHORPR04", descripcion: "Hormigón 4 sacos 40/06", unidad: "m3", cantidad: 1.2, precio_clp: 49315, tipo: "MAT" },
    { codigo: "OHORCO01", descripcion: "Concretero", unidad: "hd", cantidad: 0.4, precio_clp: 43100, tipo: "MO" }
    ],
  },
  {
    codigo: "2.4.3", capitulo: "Obra Gruesa", subcapitulo: "Hormigones",
    descripcion: "Hormigón de Fundaciones", unidad: "m3", precio_unitario_clp: 111387, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "203012", descripcion: "Hormigón  H40-90 Fundaciones", unidad: "m3", cantidad: 1.0, precio_clp: 104503, tipo: "SC" },
    { codigo: "MHORPR06", descripcion: "Hormigón HB40 90 20/10", unidad: "m3", cantidad: 1.3, precio_clp: 60658, tipo: "MAT" },
    { codigo: "MHORSB01", descripcion: "Servicio de Bombeo", unidad: "m3", cantidad: 1.3, precio_clp: 9783, tipo: "MAT" },
    { codigo: "OHORCO01", descripcion: "Concretero", unidad: "hd", cantidad: 0.3, precio_clp: 43100, tipo: "MO" },
    { codigo: "203073", descripcion: "Muestras de hormigon", unidad: "m3", cantidad: 0.02, precio_clp: 69000, tipo: "SC" },
    { codigo: "MHORENPRM1", descripcion: "Muestras  hormigon 3 probetas a compresion", unidad: "un", cantidad: 1.0, precio_clp: 69000, tipo: "MAT" },
    { codigo: "203070", descripcion: "Hidrófugo en hormigón", unidad: "m3", cantidad: 1.25, precio_clp: 4403, tipo: "SC" },
    { codigo: "MHORHI01", descripcion: "Aditivo hidrófugo en premezclados", unidad: "m3", cantidad: 1.05, precio_clp: 4193, tipo: "MAT" }
    ],
  },
  {
    codigo: "2.4.4", capitulo: "Obra Gruesa", subcapitulo: "Hormigones",
    descripcion: "Hormigón de Muros", unidad: "m3", precio_unitario_clp: 84398, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2030120", descripcion: "Hormigón  H40-90 Muros, losas, vigas", unidad: "m3", cantidad: 0.4, precio_clp: 86893, tipo: "SC" },
    { codigo: "MHORPR06", descripcion: "Hormigón HB40 90 20/10", unidad: "m3", cantidad: 1.05, precio_clp: 60658, tipo: "MAT" },
    { codigo: "MHORSB01", descripcion: "Servicio de Bombeo", unidad: "m3", cantidad: 1.05, precio_clp: 9783, tipo: "MAT" },
    { codigo: "OHORCO01", descripcion: "Concretero", unidad: "hd", cantidad: 0.3, precio_clp: 43100, tipo: "MO" },
    { codigo: "2030121", descripcion: "Hormigón  H30-90 Muros, losas, vigas", unidad: "m3", cantidad: 0.6, precio_clp: 80435, tipo: "SC" },
    { codigo: "MHORPR07", descripcion: "Hormigón HB30 90 20/10", unidad: "m3", cantidad: 1.05, precio_clp: 54508, tipo: "MAT" },
    { codigo: "MHORSB01", descripcion: "Servicio de Bombeo", unidad: "m3", cantidad: 1.05, precio_clp: 9783, tipo: "MAT" },
    { codigo: "OHORCO01", descripcion: "Concretero", unidad: "hd", cantidad: 0.3, precio_clp: 43100, tipo: "MO" },
    { codigo: "203073", descripcion: "Muestras de hormigon", unidad: "m3", cantidad: 0.02, precio_clp: 69000, tipo: "SC" },
    { codigo: "MHORENPRM1", descripcion: "Muestras  hormigon 3 probetas a compresion", unidad: "un", cantidad: 1.0, precio_clp: 69000, tipo: "MAT" }
    ],
  },
  {
    codigo: "2.4.5", capitulo: "Obra Gruesa", subcapitulo: "Hormigones",
    descripcion: "Hormigón de Losas", unidad: "m3", precio_unitario_clp: 84786, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2030120", descripcion: "Hormigón  H40-90 Muros, losas, vigas", unidad: "m3", cantidad: 0.46, precio_clp: 86893, tipo: "SC" },
    { codigo: "MHORPR06", descripcion: "Hormigón HB40 90 20/10", unidad: "m3", cantidad: 1.05, precio_clp: 60658, tipo: "MAT" },
    { codigo: "MHORSB01", descripcion: "Servicio de Bombeo", unidad: "m3", cantidad: 1.05, precio_clp: 9783, tipo: "MAT" },
    { codigo: "OHORCO01", descripcion: "Concretero", unidad: "hd", cantidad: 0.3, precio_clp: 43100, tipo: "MO" },
    { codigo: "2030121", descripcion: "Hormigón  H30-90 Muros, losas, vigas", unidad: "m3", cantidad: 0.54, precio_clp: 80435, tipo: "SC" },
    { codigo: "MHORPR07", descripcion: "Hormigón HB30 90 20/10", unidad: "m3", cantidad: 1.05, precio_clp: 54508, tipo: "MAT" },
    { codigo: "MHORSB01", descripcion: "Servicio de Bombeo", unidad: "m3", cantidad: 1.05, precio_clp: 9783, tipo: "MAT" },
    { codigo: "OHORCO01", descripcion: "Concretero", unidad: "hd", cantidad: 0.3, precio_clp: 43100, tipo: "MO" },
    { codigo: "203073", descripcion: "Muestras de hormigon", unidad: "m3", cantidad: 0.02, precio_clp: 69000, tipo: "SC" },
    { codigo: "MHORENPRM1", descripcion: "Muestras  hormigon 3 probetas a compresion", unidad: "un", cantidad: 1.0, precio_clp: 69000, tipo: "MAT" }
    ],
  },
  {
    codigo: "2.4.6", capitulo: "Obra Gruesa", subcapitulo: "Hormigones",
    descripcion: "Hormigón de Vigas", unidad: "m3", precio_unitario_clp: 82913, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2030120", descripcion: "Hormigón  H40-90 Muros, losas, vigas", unidad: "m3", cantidad: 0.17, precio_clp: 86893, tipo: "SC" },
    { codigo: "MHORPR06", descripcion: "Hormigón HB40 90 20/10", unidad: "m3", cantidad: 1.05, precio_clp: 60658, tipo: "MAT" },
    { codigo: "MHORSB01", descripcion: "Servicio de Bombeo", unidad: "m3", cantidad: 1.05, precio_clp: 9783, tipo: "MAT" },
    { codigo: "OHORCO01", descripcion: "Concretero", unidad: "hd", cantidad: 0.3, precio_clp: 43100, tipo: "MO" },
    { codigo: "2030121", descripcion: "Hormigón  H30-90 Muros, losas, vigas", unidad: "m3", cantidad: 0.83, precio_clp: 80435, tipo: "SC" },
    { codigo: "MHORPR07", descripcion: "Hormigón HB30 90 20/10", unidad: "m3", cantidad: 1.05, precio_clp: 54508, tipo: "MAT" },
    { codigo: "MHORSB01", descripcion: "Servicio de Bombeo", unidad: "m3", cantidad: 1.05, precio_clp: 9783, tipo: "MAT" },
    { codigo: "OHORCO01", descripcion: "Concretero", unidad: "hd", cantidad: 0.3, precio_clp: 43100, tipo: "MO" },
    { codigo: "203073", descripcion: "Muestras de hormigon", unidad: "m3", cantidad: 0.02, precio_clp: 69000, tipo: "SC" },
    { codigo: "MHORENPRM1", descripcion: "Muestras  hormigon 3 probetas a compresion", unidad: "un", cantidad: 1.0, precio_clp: 69000, tipo: "MAT" }
    ],
  },
  {
    codigo: "2.4.7", capitulo: "Obra Gruesa", subcapitulo: "Hormigones",
    descripcion: "Hormigón de escalas", unidad: "m3", precio_unitario_clp: 84076, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2030120", descripcion: "Hormigón  H40-90 Muros, losas, vigas", unidad: "m3", cantidad: 0.35, precio_clp: 86893, tipo: "SC" },
    { codigo: "MHORPR06", descripcion: "Hormigón HB40 90 20/10", unidad: "m3", cantidad: 1.05, precio_clp: 60658, tipo: "MAT" },
    { codigo: "MHORSB01", descripcion: "Servicio de Bombeo", unidad: "m3", cantidad: 1.05, precio_clp: 9783, tipo: "MAT" },
    { codigo: "OHORCO01", descripcion: "Concretero", unidad: "hd", cantidad: 0.3, precio_clp: 43100, tipo: "MO" },
    { codigo: "2030121", descripcion: "Hormigón  H30-90 Muros, losas, vigas", unidad: "m3", cantidad: 0.65, precio_clp: 80435, tipo: "SC" },
    { codigo: "MHORPR07", descripcion: "Hormigón HB30 90 20/10", unidad: "m3", cantidad: 1.05, precio_clp: 54508, tipo: "MAT" },
    { codigo: "MHORSB01", descripcion: "Servicio de Bombeo", unidad: "m3", cantidad: 1.05, precio_clp: 9783, tipo: "MAT" },
    { codigo: "OHORCO01", descripcion: "Concretero", unidad: "hd", cantidad: 0.3, precio_clp: 43100, tipo: "MO" },
    { codigo: "203073", descripcion: "Muestras de hormigon", unidad: "m3", cantidad: 0.02, precio_clp: 69000, tipo: "SC" },
    { codigo: "MHORENPRM1", descripcion: "Muestras  hormigon 3 probetas a compresion", unidad: "un", cantidad: 1.0, precio_clp: 69000, tipo: "MAT" }
    ],
  },
  {
    codigo: "2.4.8", capitulo: "Obra Gruesa", subcapitulo: "Hormigones",
    descripcion: "Hormigón muros contra terreno", unidad: "m3", precio_unitario_clp: 105883, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2030125", descripcion: "Hormigón  H40-90 Muros Perimetrales", unidad: "m3", cantidad: 1.0, precio_clp: 104503, tipo: "SC" },
    { codigo: "MHORPR06", descripcion: "Hormigón HB40 90 20/10", unidad: "m3", cantidad: 1.3, precio_clp: 60658, tipo: "MAT" },
    { codigo: "MHORSB01", descripcion: "Servicio de Bombeo", unidad: "m3", cantidad: 1.3, precio_clp: 9783, tipo: "MAT" },
    { codigo: "OHORCO01", descripcion: "Concretero", unidad: "hd", cantidad: 0.3, precio_clp: 43100, tipo: "MO" },
    { codigo: "203073", descripcion: "Muestras de hormigon", unidad: "m3", cantidad: 0.02, precio_clp: 69000, tipo: "SC" },
    { codigo: "MHORENPRM1", descripcion: "Muestras  hormigon 3 probetas a compresion", unidad: "un", cantidad: 1.0, precio_clp: 69000, tipo: "MAT" }
    ],
  },
  {
    codigo: "2.4.9", capitulo: "Obra Gruesa", subcapitulo: "Hormigones",
    descripcion: "Hormigón Liviano - Sobrelosa (incl. en 3.4)", unidad: "m2", precio_unitario_clp: 11139, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "259001", descripcion: "Sobrelosas de homigón liviano", unidad: "m2", cantidad: 1.0, precio_clp: 8516, tipo: "SC" },
    { codigo: "MHORPR17", descripcion: "Hormigón liviano 1200 10-110", unidad: "m3", cantidad: 0.06, precio_clp: 77953, tipo: "MAT" },
    { codigo: "MHORSL04", descripcion: "Sika látex", unidad: "kg", cantidad: 0.2, precio_clp: 1955, tipo: "MAT" },
    { codigo: "OHORCO01", descripcion: "Concretero", unidad: "hd", cantidad: 0.04, precio_clp: 43100, tipo: "MO" },
    { codigo: "OHORAL01", descripcion: "Albañil de primera", unidad: "hd", cantidad: 0.04, precio_clp: 43100, tipo: "MO" },
    { codigo: "330187", descripcion: "Malla Acma C-188", unidad: "m2", cantidad: 1.0, precio_clp: 2623, tipo: "SC" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.02, precio_clp: 28000, tipo: "MO" },
    { codigo: "MENFMA03", descripcion: "Malla Acma C-188       3.00 kg/m2", unidad: "m2", cantidad: 1.1, precio_clp: 1875, tipo: "MAT" }
    ],
  },
  {
    codigo: "2.4.10", capitulo: "Obra Gruesa", subcapitulo: "Hormigones",
    descripcion: "Afinado de losas", unidad: "m2", precio_unitario_clp: 1500, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "522225", descripcion: "Afinado helicóptero", unidad: "m2", cantidad: 1.0, precio_clp: 1500, tipo: "SC" },
    { codigo: "SPAVAF01", descripcion: "Afinado helicóptero", unidad: "m2", cantidad: 1.0, precio_clp: 1500, tipo: "SC" }
    ],
  },
  {
    codigo: "2.5.1", capitulo: "Obra Gruesa", subcapitulo: "Techumbres y Hojalatería",
    descripcion: "Estructura de Techumbre", unidad: "m2", precio_unitario_clp: 31292, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "206122", descripcion: "Estructura metalica metalcon", unidad: "kg", cantidad: 10.0, precio_clp: 2090, tipo: "SC" },
    { codigo: "MMETCU02", descripcion: "Materiales estructura metalcon", unidad: "kg", cantidad: 1.2, precio_clp: 908, tipo: "MAT" },
    { codigo: "CMETME12", descripcion: "Instalacion estructura metalcon", unidad: "kg", cantidad: 1.0, precio_clp: 1000, tipo: "MO" },
    { codigo: "207455a", descripcion: "Entablado cubierta OSB 15 mm", unidad: "m2", cantidad: 1.0, precio_clp: 8382, tipo: "SC" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.2, precio_clp: 839, tipo: "MAT" },
    { codigo: "MMOL009", descripcion: "OSB 18mm", unidad: "m2", cantidad: 1.1, precio_clp: 4740, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.06, precio_clp: 50000, tipo: "MO" },
    { codigo: "293001", descripcion: "Fieltro asfáltico", unidad: "m2", cantidad: 1.0, precio_clp: 2010, tipo: "SC" },
    { codigo: "MFIJCOR002", descripcion: "Corchetes", unidad: "m2", cantidad: 1.0, precio_clp: 50, tipo: "MAT" },
    { codigo: "MTABFI01", descripcion: "Fieltro asfáltico", unidad: "m2", cantidad: 1.2, precio_clp: 800, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.02, precio_clp: 50000, tipo: "MO" }
    ],
  },
  {
    codigo: "2.5.2", capitulo: "Obra Gruesa", subcapitulo: "Techumbres y Hojalatería",
    descripcion: "Forros", unidad: "ml", precio_unitario_clp: 11037, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "SCUBHO78", descripcion: "Forros de atraque pp 0.5", unidad: "ml", cantidad: 1.0, precio_clp: 11037, tipo: "SC" }
    ],
  },
  {
    codigo: "2.5.3", capitulo: "Obra Gruesa", subcapitulo: "Techumbres y Hojalatería",
    descripcion: "Canal de aguas lluvias", unidad: "ml", precio_unitario_clp: 19610, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2101", descripcion: "Canales aguas lluvia", unidad: "ml", cantidad: 1.0, precio_clp: 19610, tipo: "SC" },
    { codigo: "SCUBHO01", descripcion: "Canal des 1000 za 0,5", unidad: "ml", cantidad: 1.0, precio_clp: 15000, tipo: "SC" },
    { codigo: "MTABTE03", descripcion: "Terciado 20mm", unidad: "m2", cantidad: 0.2, precio_clp: 8550, tipo: "MAT" },
    { codigo: "MTABFI01", descripcion: "Fieltro asfáltico", unidad: "m2", cantidad: 0.5, precio_clp: 800, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.05, precio_clp: 50000, tipo: "MO" }
    ],
  },
  {
    codigo: "2.5.4", capitulo: "Obra Gruesa", subcapitulo: "Techumbres y Hojalatería",
    descripcion: "Cubierta emballetada 0.5mm", unidad: "m2", precio_unitario_clp: 11329, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "264001", descripcion: "Cubierta emballetada", unidad: "m2", cantidad: 1.0, precio_clp: 11329, tipo: "SC" },
    { codigo: "SCUBME005", descripcion: "Provisión e instalacion cubierta embaletada 0,4mm", unidad: "m2", cantidad: 1.0, precio_clp: 11329, tipo: "SC" }
    ],
  },
  {
    codigo: "2.5.5", capitulo: "Obra Gruesa", subcapitulo: "Techumbres y Hojalatería",
    descripcion: "Gorros de ventilación", unidad: "uni", precio_unitario_clp: 90000, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "2101001", descripcion: "SOMBRERETES", unidad: "un", cantidad: 1.0, precio_clp: 90000, tipo: "SC" },
    { codigo: "SCUBHO81", descripcion: "SOMBRERETES", unidad: "un", cantidad: 1.0, precio_clp: 90000, tipo: "SC" }
    ],
  },
  {
    codigo: "2.5.6", capitulo: "Obra Gruesa", subcapitulo: "Techumbres y Hojalatería",
    descripcion: "Gárgolas PVC", unidad: "uni", precio_unitario_clp: 5282, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "376001", descripcion: "Gárgolas terrazas", unidad: "un", cantidad: 1.0, precio_clp: 5282, tipo: "SC" },
    { codigo: "MCANPVC01", descripcion: "Cañería PVC 50mm", unidad: "ml", cantidad: 0.5, precio_clp: 564, tipo: "MAT" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.1, precio_clp: 50000, tipo: "MO" }
    ],
  },
  {
    codigo: "2.5.7", capitulo: "Obra Gruesa", subcapitulo: "Techumbres y Hojalatería",
    descripcion: "Aislación térmica losa de cubierta", unidad: "m2", precio_unitario_clp: 7780, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "31101", descripcion: "Techumbre: poliestireno expandido", unidad: "m2", cantidad: 1.0, precio_clp: 7780, tipo: "SC" },
    { codigo: "OMOLCA01", descripcion: "Carpintero obra gruesa", unidad: "DH", cantidad: 0.05, precio_clp: 50000, tipo: "MO" },
    { codigo: "MIMPPO01", descripcion: "Poliestireno expandido 80mm 30kg/m3", unidad: "m2", cantidad: 1.1, precio_clp: 4800, tipo: "MAT" }
    ],
  },
  {
    codigo: "3.1.1.1", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "T01 (seco-seco)", unidad: "m2", precio_unitario_clp: 13246, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "312008", descripcion: "Tabique volcometal T1 seco seco 90mm", unidad: "m2", cantidad: 1.0, precio_clp: 13246, tipo: "SC" },
    { codigo: "MTABVO24", descripcion: "Montante tabigal normal 60x38x0,5  0,56Kg/m2", unidad: "ml", cantidad: 4.0, precio_clp: 420, tipo: "MAT" },
    { codigo: "MTABVO67", descripcion: "Canal normal 61*20*0.5 0.39 k/ml", unidad: "ml", cantidad: 0.9, precio_clp: 438, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 2.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 0.4, precio_clp: 171, tipo: "MAT" },
    { codigo: "MIMPAI010", descripcion: "Banda acústica sonoglass 75mm", unidad: "ml", cantidad: 2.1, precio_clp: 80, tipo: "MAT" },
    { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", cantidad: 0.05, precio_clp: 845, tipo: "MAT" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 20.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.088, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.022, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO27", descripcion: "Volcanita 15 mm  ST", unidad: "m2", cantidad: 2.1, precio_clp: 1217, tipo: "MAT" },
    { codigo: "MIMPAI007", descripcion: "Lana de vidrio 50mm R-122", unidad: "m2", cantidad: 1.0, precio_clp: 1250, tipo: "MAT" },
    { codigo: "CTABVO06", descripcion: "Subcontrato tabique volcometal 90mm 2 planchas", unidad: "m2", cantidad: 1.0, precio_clp: 4500, tipo: "MO" },
    { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", cantidad: 2.5, precio_clp: 700, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.1.2", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "T01 (húmedo-húmedo)", unidad: "m2", precio_unitario_clp: 15612, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "312011", descripcion: "Tabique volcometal T1 húmedo húmedo 90mm", unidad: "m2", cantidad: 1.0, precio_clp: 15612, tipo: "SC" },
    { codigo: "MTABVO24", descripcion: "Montante tabigal normal 60x38x0,5  0,56Kg/m2", unidad: "ml", cantidad: 4.0, precio_clp: 420, tipo: "MAT" },
    { codigo: "MTABVO67", descripcion: "Canal normal 61*20*0.5 0.39 k/ml", unidad: "ml", cantidad: 0.9, precio_clp: 438, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 2.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 0.4, precio_clp: 171, tipo: "MAT" },
    { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", cantidad: 0.05, precio_clp: 845, tipo: "MAT" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 20.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.088, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.022, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO29", descripcion: "Volcanita 15mm RH", unidad: "m2", cantidad: 2.1, precio_clp: 2424, tipo: "MAT" },
    { codigo: "MIMPAI007", descripcion: "Lana de vidrio 50mm R-122", unidad: "m2", cantidad: 1.0, precio_clp: 1250, tipo: "MAT" },
    { codigo: "CTABVO06", descripcion: "Subcontrato tabique volcometal 90mm 2 planchas", unidad: "m2", cantidad: 1.0, precio_clp: 4500, tipo: "MO" },
    { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", cantidad: 2.5, precio_clp: 700, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.2.1", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "T02 (seco-seco)", unidad: "m2", precio_unitario_clp: 12331, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "312001", descripcion: "Tabique volcometal T1 seco seco 70mm", unidad: "m2", cantidad: 1.0, precio_clp: 12331, tipo: "SC" },
    { codigo: "MTABVO23", descripcion: "Montante económico 38*38*6*0.5 0.48 k/ml", unidad: "ml", cantidad: 5.0, precio_clp: 360, tipo: "MAT" },
    { codigo: "MTABVO66", descripcion: "Canal económica 39*20*0.5 0.31 k/ml", unidad: "ml", cantidad: 0.9, precio_clp: 232, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 2.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 0.4, precio_clp: 171, tipo: "MAT" },
    { codigo: "MIMPAI010", descripcion: "Banda acústica sonoglass 75mm", unidad: "ml", cantidad: 2.1, precio_clp: 80, tipo: "MAT" },
    { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", cantidad: 0.05, precio_clp: 845, tipo: "MAT" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 20.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.088, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.022, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO27", descripcion: "Volcanita 15 mm  ST", unidad: "m2", cantidad: 2.1, precio_clp: 1217, tipo: "MAT" },
    { codigo: "MIMPAI009", descripcion: "Aislan glass R-94 40mm", unidad: "m2", cantidad: 1.0, precio_clp: 1100, tipo: "MAT" },
    { codigo: "CTABVO01", descripcion: "Subcontrato tabique volcometal 2 planchas", unidad: "m2", cantidad: 1.0, precio_clp: 3800, tipo: "MO" },
    { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", cantidad: 2.5, precio_clp: 700, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.2.2", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "T02 (Seco - Húmedo)", unidad: "m2", precio_unitario_clp: 13878, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "311201", descripcion: "Tabique volcometal T1 seco húmedo 70mm", unidad: "m2", cantidad: 1.0, precio_clp: 13878, tipo: "SC" },
    { codigo: "MTABVO23", descripcion: "Montante económico 38*38*6*0.5 0.48 k/ml", unidad: "ml", cantidad: 5.0, precio_clp: 360, tipo: "MAT" },
    { codigo: "MTABVO66", descripcion: "Canal económica 39*20*0.5 0.31 k/ml", unidad: "ml", cantidad: 0.9, precio_clp: 232, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 2.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 0.4, precio_clp: 171, tipo: "MAT" },
    { codigo: "MIMPAI010", descripcion: "Banda acústica sonoglass 75mm", unidad: "ml", cantidad: 2.1, precio_clp: 80, tipo: "MAT" },
    { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", cantidad: 0.05, precio_clp: 845, tipo: "MAT" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 48.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.088, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.022, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO29", descripcion: "Volcanita 15mm RH", unidad: "m2", cantidad: 1.05, precio_clp: 2424, tipo: "MAT" },
    { codigo: "MTABVO27", descripcion: "Volcanita 15 mm  ST", unidad: "m2", cantidad: 1.05, precio_clp: 1217, tipo: "MAT" },
    { codigo: "MIMPAI009", descripcion: "Aislan glass R-94 40mm", unidad: "m2", cantidad: 1.0, precio_clp: 1100, tipo: "MAT" },
    { codigo: "CTABVO01", descripcion: "Subcontrato tabique volcometal 2 planchas", unidad: "m2", cantidad: 1.0, precio_clp: 3800, tipo: "MO" },
    { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", cantidad: 2.5, precio_clp: 700, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.2.3", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "T02 (Húmedo - Húmedo)", unidad: "m2", precio_unitario_clp: 15000, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "311221", descripcion: "Tabique volcometal T2 húmedo húmedo 70mm", unidad: "m2", cantidad: 1.0, precio_clp: 15000, tipo: "SC" },
    { codigo: "MTABVO23", descripcion: "Montante económico 38*38*6*0.5 0.48 k/ml", unidad: "ml", cantidad: 5.0, precio_clp: 360, tipo: "MAT" },
    { codigo: "MTABVO66", descripcion: "Canal económica 39*20*0.5 0.31 k/ml", unidad: "ml", cantidad: 0.9, precio_clp: 232, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 2.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 0.4, precio_clp: 171, tipo: "MAT" },
    { codigo: "MIMPAI010", descripcion: "Banda acústica sonoglass 75mm", unidad: "ml", cantidad: 2.1, precio_clp: 80, tipo: "MAT" },
    { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", cantidad: 0.05, precio_clp: 845, tipo: "MAT" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 48.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.088, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.022, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO29", descripcion: "Volcanita 15mm RH", unidad: "m2", cantidad: 2.1, precio_clp: 2424, tipo: "MAT" },
    { codigo: "MTABVO27", descripcion: "Volcanita 15 mm  ST", unidad: "m2", cantidad: 0.0, precio_clp: 1217, tipo: "MAT" },
    { codigo: "MIMPAI009", descripcion: "Aislan glass R-94 40mm", unidad: "m2", cantidad: 1.0, precio_clp: 1100, tipo: "MAT" },
    { codigo: "CTABVO01", descripcion: "Subcontrato tabique volcometal 2 planchas", unidad: "m2", cantidad: 1.0, precio_clp: 3800, tipo: "MO" },
    { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", cantidad: 2.293, precio_clp: 700, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.2.4", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "Tabique subterráneos", unidad: "m2", precio_unitario_clp: 16000, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "STABSU01", descripcion: "Tabiques subterráneo (sin eett)", unidad: "m2", cantidad: 1.0, precio_clp: 16000, tipo: "SC" }
    ],
  },
  {
    codigo: "3.1.3", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "Tabique 03 F60 / 40 mm", unidad: "m2", precio_unitario_clp: 11485, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "312004", descripcion: "Tabique shaft volcometal T3 hh 40mm", unidad: "m2", cantidad: 1.0, precio_clp: 11485, tipo: "SC" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 20.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABVO27", descripcion: "Volcanita 15 mm  ST", unidad: "m2", cantidad: 1.1, precio_clp: 1217, tipo: "MAT" },
    { codigo: "MTABVO29", descripcion: "Volcanita 15mm RH", unidad: "m2", cantidad: 1.1, precio_clp: 2424, tipo: "MAT" },
    { codigo: "MTABVO28", descripcion: "Volcanita 10mm ST", unidad: "m2", cantidad: 1.1, precio_clp: 893, tipo: "MAT" },
    { codigo: "MIMPAI009", descripcion: "Aislan glass R-94 40mm", unidad: "m2", cantidad: 1.0, precio_clp: 1100, tipo: "MAT" },
    { codigo: "CTABVO04", descripcion: "Subcontrato shaft volcometal", unidad: "m2", cantidad: 1.0, precio_clp: 4800, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.4", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "Tabique 04 - F60 / 80 mm", unidad: "m2", precio_unitario_clp: 19312, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "312005", descripcion: "Tabique shaft volcometal T4 hh 80mm", unidad: "m2", cantidad: 1.0, precio_clp: 19312, tipo: "SC" },
    { codigo: "MTABVO23", descripcion: "Montante económico 38*38*6*0.5 0.48 k/ml", unidad: "ml", cantidad: 10.0, precio_clp: 360, tipo: "MAT" },
    { codigo: "MTABVO66", descripcion: "Canal económica 39*20*0.5 0.31 k/ml", unidad: "ml", cantidad: 0.9, precio_clp: 232, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 2.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 0.4, precio_clp: 171, tipo: "MAT" },
    { codigo: "MIMPAI010", descripcion: "Banda acústica sonoglass 75mm", unidad: "ml", cantidad: 2.1, precio_clp: 80, tipo: "MAT" },
    { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", cantidad: 0.05, precio_clp: 845, tipo: "MAT" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 20.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.088, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.022, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO27", descripcion: "Volcanita 15 mm  ST", unidad: "m2", cantidad: 1.1, precio_clp: 1217, tipo: "MAT" },
    { codigo: "MTABVO29", descripcion: "Volcanita 15mm RH", unidad: "m2", cantidad: 1.1, precio_clp: 2424, tipo: "MAT" },
    { codigo: "MTABVO28", descripcion: "Volcanita 10mm ST", unidad: "m2", cantidad: 1.1, precio_clp: 893, tipo: "MAT" },
    { codigo: "MIMPAI009", descripcion: "Aislan glass R-94 40mm", unidad: "m2", cantidad: 1.0, precio_clp: 1100, tipo: "MAT" },
    { codigo: "CTABVO04", descripcion: "Subcontrato shaft volcometal", unidad: "m2", cantidad: 1.0, precio_clp: 4800, tipo: "MO" },
    { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", cantidad: 5.0, precio_clp: 700, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.5.1", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "T05 (seco-seco)", unidad: "m2", precio_unitario_clp: 15941, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "312012", descripcion: "Tabique volcometal T5 seco seco 100mm", unidad: "m2", cantidad: 1.0, precio_clp: 15941, tipo: "SC" },
    { codigo: "MTABVO24", descripcion: "Montante tabigal normal 60x38x0,5  0,56Kg/m2", unidad: "ml", cantidad: 4.0, precio_clp: 420, tipo: "MAT" },
    { codigo: "MTABVO67", descripcion: "Canal normal 61*20*0.5 0.39 k/ml", unidad: "ml", cantidad: 0.9, precio_clp: 438, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 2.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 0.4, precio_clp: 171, tipo: "MAT" },
    { codigo: "MIMPAI010", descripcion: "Banda acústica sonoglass 75mm", unidad: "ml", cantidad: 2.1, precio_clp: 80, tipo: "MAT" },
    { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", cantidad: 0.05, precio_clp: 845, tipo: "MAT" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 20.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.088, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.022, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO28", descripcion: "Volcanita 10mm ST", unidad: "m2", cantidad: 4.2, precio_clp: 893, tipo: "MAT" },
    { codigo: "MIMPAI007", descripcion: "Lana de vidrio 50mm R-122", unidad: "m2", cantidad: 1.0, precio_clp: 1250, tipo: "MAT" },
    { codigo: "CTABVO09", descripcion: "Subcontrato tabique volcometal 4 planchas", unidad: "m2", cantidad: 1.0, precio_clp: 6000, tipo: "MO" },
    { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", cantidad: 2.5, precio_clp: 700, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.5.2", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "T05 (seco - húmedo)", unidad: "m2", precio_unitario_clp: 17548, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "312013", descripcion: "Tabique volcometal T5 seco húmedo 105mm", unidad: "m2", cantidad: 1.0, precio_clp: 17548, tipo: "SC" },
    { codigo: "MTABVO24", descripcion: "Montante tabigal normal 60x38x0,5  0,56Kg/m2", unidad: "ml", cantidad: 4.0, precio_clp: 420, tipo: "MAT" },
    { codigo: "MTABVO67", descripcion: "Canal normal 61*20*0.5 0.39 k/ml", unidad: "ml", cantidad: 0.9, precio_clp: 438, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 2.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 0.4, precio_clp: 171, tipo: "MAT" },
    { codigo: "MIMPAI010", descripcion: "Banda acústica sonoglass 75mm", unidad: "ml", cantidad: 2.1, precio_clp: 80, tipo: "MAT" },
    { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", cantidad: 0.05, precio_clp: 845, tipo: "MAT" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 20.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.088, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.022, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO28", descripcion: "Volcanita 10mm ST", unidad: "m2", cantidad: 3.15, precio_clp: 893, tipo: "MAT" },
    { codigo: "MTABVO29", descripcion: "Volcanita 15mm RH", unidad: "m2", cantidad: 1.05, precio_clp: 2424, tipo: "MAT" },
    { codigo: "MIMPAI007", descripcion: "Lana de vidrio 50mm R-122", unidad: "m2", cantidad: 1.0, precio_clp: 1250, tipo: "MAT" },
    { codigo: "CTABVO09", descripcion: "Subcontrato tabique volcometal 4 planchas", unidad: "m2", cantidad: 1.0, precio_clp: 6000, tipo: "MO" },
    { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", cantidad: 2.5, precio_clp: 700, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.6", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "Tabique 06 - F60 / 108 mm", unidad: "m2", precio_unitario_clp: 24518, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "312014", descripcion: "Tabique volcometal T6 108mm", unidad: "m2", cantidad: 1.0, precio_clp: 24518, tipo: "SC" },
    { codigo: "MTABVO24", descripcion: "Montante tabigal normal 60x38x0,5  0,56Kg/m2", unidad: "ml", cantidad: 4.0, precio_clp: 420, tipo: "MAT" },
    { codigo: "MTABVO67", descripcion: "Canal normal 61*20*0.5 0.39 k/ml", unidad: "ml", cantidad: 0.9, precio_clp: 438, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 2.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 0.4, precio_clp: 171, tipo: "MAT" },
    { codigo: "MIMPAI010", descripcion: "Banda acústica sonoglass 75mm", unidad: "ml", cantidad: 2.1, precio_clp: 80, tipo: "MAT" },
    { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", cantidad: 0.05, precio_clp: 845, tipo: "MAT" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 20.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.088, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.022, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO28", descripcion: "Volcanita 10mm ST", unidad: "m2", cantidad: 1.05, precio_clp: 893, tipo: "MAT" },
    { codigo: "MTABVO29", descripcion: "Volcanita 15mm RH", unidad: "m2", cantidad: 2.1, precio_clp: 2424, tipo: "MAT" },
    { codigo: "MTABVG29", descripcion: "Volcoglass 12.7mm", unidad: "m2", cantidad: 1.05, precio_clp: 6000, tipo: "MAT" },
    { codigo: "MIMPAI007", descripcion: "Lana de vidrio 50mm R-122", unidad: "m2", cantidad: 1.0, precio_clp: 1250, tipo: "MAT" },
    { codigo: "CTABVO09", descripcion: "Subcontrato tabique volcometal 4 planchas", unidad: "m2", cantidad: 1.0, precio_clp: 6000, tipo: "MO" },
    { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", cantidad: 2.5, precio_clp: 700, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.7.1", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "T07 (seco-seco)", unidad: "m2", precio_unitario_clp: 17616, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "312022", descripcion: "Tabique volcometal T7 seco seco 90mm", unidad: "m2", cantidad: 1.0, precio_clp: 17616, tipo: "SC" },
    { codigo: "MTABVO23", descripcion: "Montante económico 38*38*6*0.5 0.48 k/ml", unidad: "ml", cantidad: 5.0, precio_clp: 360, tipo: "MAT" },
    { codigo: "MTABVO66", descripcion: "Canal económica 39*20*0.5 0.31 k/ml", unidad: "ml", cantidad: 0.9, precio_clp: 232, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 2.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 0.4, precio_clp: 171, tipo: "MAT" },
    { codigo: "MIMPAI010", descripcion: "Banda acústica sonoglass 75mm", unidad: "ml", cantidad: 2.1, precio_clp: 80, tipo: "MAT" },
    { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", cantidad: 0.05, precio_clp: 845, tipo: "MAT" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 20.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.088, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.022, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO34", descripcion: "Volcanita 12.5mm RF", unidad: "m2", cantidad: 4.2, precio_clp: 1343, tipo: "MAT" },
    { codigo: "MIMPAI009", descripcion: "Aislan glass R-94 40mm", unidad: "m2", cantidad: 1.0, precio_clp: 1100, tipo: "MAT" },
    { codigo: "CTABVO09", descripcion: "Subcontrato tabique volcometal 4 planchas", unidad: "m2", cantidad: 1.0, precio_clp: 6000, tipo: "MO" },
    { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", cantidad: 2.5, precio_clp: 700, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.7.2", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "T07 (seco - húmedo)", unidad: "m2", precio_unitario_clp: 18116, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "312023", descripcion: "Tabique volcometal T7 seco húmedo 90mm", unidad: "m2", cantidad: 1.0, precio_clp: 18116, tipo: "SC" },
    { codigo: "MTABVO23", descripcion: "Montante económico 38*38*6*0.5 0.48 k/ml", unidad: "ml", cantidad: 5.0, precio_clp: 360, tipo: "MAT" },
    { codigo: "MTABVO66", descripcion: "Canal económica 39*20*0.5 0.31 k/ml", unidad: "ml", cantidad: 0.9, precio_clp: 232, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 2.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 0.4, precio_clp: 171, tipo: "MAT" },
    { codigo: "MIMPAI010", descripcion: "Banda acústica sonoglass 75mm", unidad: "ml", cantidad: 2.1, precio_clp: 80, tipo: "MAT" },
    { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", cantidad: 0.05, precio_clp: 845, tipo: "MAT" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 20.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.088, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.022, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO34", descripcion: "Volcanita 12.5mm RF", unidad: "m2", cantidad: 3.15, precio_clp: 1343, tipo: "MAT" },
    { codigo: "MTABVO31", descripcion: "Volcanita 12,5mm RH", unidad: "m2", cantidad: 1.05, precio_clp: 1820, tipo: "MAT" },
    { codigo: "MIMPAI009", descripcion: "Aislan glass R-94 40mm", unidad: "m2", cantidad: 1.0, precio_clp: 1100, tipo: "MAT" },
    { codigo: "CTABVO09", descripcion: "Subcontrato tabique volcometal 4 planchas", unidad: "m2", cantidad: 1.0, precio_clp: 6000, tipo: "MO" },
    { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", cantidad: 2.5, precio_clp: 700, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.8.1", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "T12 (seco-seco)", unidad: "m2", precio_unitario_clp: 18351, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "312024", descripcion: "Tabique volcometal T8 seco seco 120mm", unidad: "m2", cantidad: 1.0, precio_clp: 18351, tipo: "SC" },
    { codigo: "MTABVO24", descripcion: "Montante tabigal normal 60x38x0,5  0,56Kg/m2", unidad: "ml", cantidad: 4.0, precio_clp: 420, tipo: "MAT" },
    { codigo: "MTABVO67", descripcion: "Canal normal 61*20*0.5 0.39 k/ml", unidad: "ml", cantidad: 0.9, precio_clp: 438, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 2.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 0.4, precio_clp: 171, tipo: "MAT" },
    { codigo: "MIMPAI010", descripcion: "Banda acústica sonoglass 75mm", unidad: "ml", cantidad: 2.1, precio_clp: 80, tipo: "MAT" },
    { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", cantidad: 0.05, precio_clp: 845, tipo: "MAT" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 20.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.088, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.022, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO33", descripcion: "Volcanita 15mm RF", unidad: "m2", cantidad: 4.2, precio_clp: 1467, tipo: "MAT" },
    { codigo: "MIMPAI007", descripcion: "Lana de vidrio 50mm R-122", unidad: "m2", cantidad: 1.0, precio_clp: 1250, tipo: "MAT" },
    { codigo: "CTABVO09", descripcion: "Subcontrato tabique volcometal 4 planchas", unidad: "m2", cantidad: 1.0, precio_clp: 6000, tipo: "MO" },
    { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", cantidad: 2.5, precio_clp: 700, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.8.2", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "T13 (seco - húmedo)", unidad: "m2", precio_unitario_clp: 19356, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "312025", descripcion: "Tabique volcometal T8 seco húmedo 120mm", unidad: "m2", cantidad: 1.0, precio_clp: 19356, tipo: "SC" },
    { codigo: "MTABVO24", descripcion: "Montante tabigal normal 60x38x0,5  0,56Kg/m2", unidad: "ml", cantidad: 4.0, precio_clp: 420, tipo: "MAT" },
    { codigo: "MTABVO67", descripcion: "Canal normal 61*20*0.5 0.39 k/ml", unidad: "ml", cantidad: 0.9, precio_clp: 438, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 2.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 0.4, precio_clp: 171, tipo: "MAT" },
    { codigo: "MIMPAI010", descripcion: "Banda acústica sonoglass 75mm", unidad: "ml", cantidad: 2.1, precio_clp: 80, tipo: "MAT" },
    { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", cantidad: 0.05, precio_clp: 845, tipo: "MAT" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 20.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.088, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.022, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO33", descripcion: "Volcanita 15mm RF", unidad: "m2", cantidad: 3.15, precio_clp: 1467, tipo: "MAT" },
    { codigo: "MTABVO29", descripcion: "Volcanita 15mm RH", unidad: "m2", cantidad: 1.05, precio_clp: 2424, tipo: "MAT" },
    { codigo: "MIMPAI007", descripcion: "Lana de vidrio 50mm R-122", unidad: "m2", cantidad: 1.0, precio_clp: 1250, tipo: "MAT" },
    { codigo: "CTABVO09", descripcion: "Subcontrato tabique volcometal 4 planchas", unidad: "m2", cantidad: 1.0, precio_clp: 6000, tipo: "MO" },
    { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", cantidad: 2.5, precio_clp: 700, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.8.3", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "T14 (húmedo - húmedo)", unidad: "m2", precio_unitario_clp: 20361, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "312027", descripcion: "Tabique volcometal T8 húmedo húmedo 120mm", unidad: "m2", cantidad: 1.0, precio_clp: 20361, tipo: "SC" },
    { codigo: "MTABVO24", descripcion: "Montante tabigal normal 60x38x0,5  0,56Kg/m2", unidad: "ml", cantidad: 4.0, precio_clp: 420, tipo: "MAT" },
    { codigo: "MTABVO67", descripcion: "Canal normal 61*20*0.5 0.39 k/ml", unidad: "ml", cantidad: 0.9, precio_clp: 438, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 2.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 0.4, precio_clp: 171, tipo: "MAT" },
    { codigo: "MIMPAI010", descripcion: "Banda acústica sonoglass 75mm", unidad: "ml", cantidad: 2.1, precio_clp: 80, tipo: "MAT" },
    { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", cantidad: 0.05, precio_clp: 845, tipo: "MAT" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 20.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.088, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.022, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO33", descripcion: "Volcanita 15mm RF", unidad: "m2", cantidad: 2.1, precio_clp: 1467, tipo: "MAT" },
    { codigo: "MTABVO29", descripcion: "Volcanita 15mm RH", unidad: "m2", cantidad: 2.1, precio_clp: 2424, tipo: "MAT" },
    { codigo: "MIMPAI007", descripcion: "Lana de vidrio 50mm R-122", unidad: "m2", cantidad: 1.0, precio_clp: 1250, tipo: "MAT" },
    { codigo: "CTABVO09", descripcion: "Subcontrato tabique volcometal 4 planchas", unidad: "m2", cantidad: 1.0, precio_clp: 6000, tipo: "MO" },
    { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", cantidad: 2.5, precio_clp: 700, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.8.4", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "Tabique puerta", unidad: "m2", precio_unitario_clp: 20000, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "312029", descripcion: "Tabique volcometal puertas seco seco", unidad: "m2", cantidad: 1.0, precio_clp: 20000, tipo: "SC" },
    { codigo: "MTABVO24", descripcion: "Montante tabigal normal 60x38x0,5  0,56Kg/m2", unidad: "ml", cantidad: 4.0, precio_clp: 420, tipo: "MAT" },
    { codigo: "MTABVO67", descripcion: "Canal normal 61*20*0.5 0.39 k/ml", unidad: "ml", cantidad: 0.9, precio_clp: 438, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 2.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 0.4, precio_clp: 171, tipo: "MAT" },
    { codigo: "MIMPAI010", descripcion: "Banda acústica sonoglass 75mm", unidad: "ml", cantidad: 2.1, precio_clp: 80, tipo: "MAT" },
    { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", cantidad: 0.05, precio_clp: 845, tipo: "MAT" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 20.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.088, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.022, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO33", descripcion: "Volcanita 15mm RF", unidad: "m2", cantidad: 4.2, precio_clp: 1467, tipo: "MAT" },
    { codigo: "MIMPAI007", descripcion: "Lana de vidrio 50mm R-122", unidad: "m2", cantidad: 1.0, precio_clp: 1250, tipo: "MAT" },
    { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", cantidad: 2.5, precio_clp: 700, tipo: "MO" },
    { codigo: "CTABVO19", descripcion: "Subcontrato tabique volcometal 4 planchas", unidad: "m2", cantidad: 1.0, precio_clp: 7649, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.9", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "Zócalo instalaciones", unidad: "ml", precio_unitario_clp: 9060, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "3120001", descripcion: "ZÓCALOS Y VIGONES", unidad: "ml", cantidad: 1.0, precio_clp: 9060, tipo: "SC" },
    { codigo: "MTABVO28", descripcion: "Volcanita 10mm ST", unidad: "m2", cantidad: 0.5, precio_clp: 893, tipo: "MAT" },
    { codigo: "MTABVO23", descripcion: "Montante económico 38*38*6*0.5 0.48 k/ml", unidad: "ml", cantidad: 5.0, precio_clp: 360, tipo: "MAT" },
    { codigo: "MTABVO66", descripcion: "Canal económica 39*20*0.5 0.31 k/ml", unidad: "ml", cantidad: 1.0, precio_clp: 232, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.01, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.029, precio_clp: 900, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 6.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 1.0, precio_clp: 171, tipo: "MAT" },
    { codigo: "MIMPAI008", descripcion: "Aislan glass R-94 40mm p1c", unidad: "m2", cantidad: 0.3, precio_clp: 782, tipo: "MAT" },
    { codigo: "CTABVO89", descripcion: "Subcontrato zócalos de volcometal", unidad: "hd", cantidad: 0.15, precio_clp: 40000, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.10", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "Vigon Falso instalaciones", unidad: "ml", precio_unitario_clp: 9060, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "3120001", descripcion: "ZÓCALOS Y VIGONES", unidad: "ml", cantidad: 1.0, precio_clp: 9060, tipo: "SC" },
    { codigo: "MTABVO28", descripcion: "Volcanita 10mm ST", unidad: "m2", cantidad: 0.5, precio_clp: 893, tipo: "MAT" },
    { codigo: "MTABVO23", descripcion: "Montante económico 38*38*6*0.5 0.48 k/ml", unidad: "ml", cantidad: 5.0, precio_clp: 360, tipo: "MAT" },
    { codigo: "MTABVO66", descripcion: "Canal económica 39*20*0.5 0.31 k/ml", unidad: "ml", cantidad: 1.0, precio_clp: 232, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.01, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.029, precio_clp: 900, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 6.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 1.0, precio_clp: 171, tipo: "MAT" },
    { codigo: "MIMPAI008", descripcion: "Aislan glass R-94 40mm p1c", unidad: "m2", cantidad: 0.3, precio_clp: 782, tipo: "MAT" },
    { codigo: "CTABVO89", descripcion: "Subcontrato zócalos de volcometal", unidad: "hd", cantidad: 0.15, precio_clp: 40000, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.11", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "Faldón Receptáculos", unidad: "m2", precio_unitario_clp: 10949, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "291301", descripcion: "Faldones de tina", unidad: "m2", cantidad: 1.0, precio_clp: 10949, tipo: "SC" },
    { codigo: "MTABVO025", descripcion: "Canal economico 39x20x0,5   0,31Kg/m", unidad: "ml", cantidad: 1.0, precio_clp: 214, tipo: "MAT" },
    { codigo: "MTABVO026", descripcion: "Montante tabigal economico 38x38x0,5  0,48Kg/m2", unidad: "ml", cantidad: 3.0, precio_clp: 336, tipo: "MAT" },
    { codigo: "MFIJCL02", descripcion: "Clavos Hilti", unidad: "un", cantidad: 4.0, precio_clp: 15, tipo: "MAT" },
    { codigo: "MTABJUN03", descripcion: "Esquinero volcanita 30*30*0.4  0.18 kg/ml", unidad: "ml", cantidad: 0.4, precio_clp: 171, tipo: "MAT" },
    { codigo: "MTABO10", descripcion: "Tornillos autoferforantes", unidad: "kg", cantidad: 0.1, precio_clp: 845, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.01, precio_clp: 839, tipo: "MAT" },
    { codigo: "MTABMA02", descripcion: "Alamo cep 4c", unidad: "plg", cantidad: 0.15, precio_clp: 2600, tipo: "MAT" },
    { codigo: "MTABTO30", descripcion: "Tornillos Volcanita", unidad: "CU", cantidad: 50.0, precio_clp: 7, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.088, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.04, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABAI02", descripcion: "Aislan Glass R-94", unidad: "m2", cantidad: 1.1, precio_clp: 800, tipo: "MAT" },
    { codigo: "MTABVO29", descripcion: "Volcanita 15mm RH", unidad: "m2", cantidad: 1.05, precio_clp: 2424, tipo: "MAT" },
    { codigo: "CTABVOL02", descripcion: "Trato Juntura", unidad: "ml", cantidad: 2.5, precio_clp: 750, tipo: "MO" },
    { codigo: "CTABVOL03", descripcion: "Subcontrato tabique volcometal", unidad: "m2", cantidad: 0.7, precio_clp: 4500, tipo: "MO" }
    ],
  },
  {
    codigo: "3.1.13", capitulo: "Terminaciones", subcapitulo: "Tabiques de Volcometal",
    descripcion: "Tabiques shaft en cubierta", unidad: "m2", precio_unitario_clp: 20000, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "STABCU01", descripcion: "Tabiques en cubierta sin detalle", unidad: "m2", cantidad: 1.0, precio_clp: 20000, tipo: "SC" }
    ],
  },
  {
    codigo: "3.2.1", capitulo: "Terminaciones", subcapitulo: "Cielos",
    descripcion: "Cielos Falsos", unidad: "m2", precio_unitario_clp: 9245, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "321001", descripcion: "Cielos falsos", unidad: "m2", cantidad: 1.0, precio_clp: 9245, tipo: "SC" },
    { codigo: "MTABVO27", descripcion: "Volcanita 15 mm  ST", unidad: "m2", cantidad: 1.05, precio_clp: 1217, tipo: "MAT" },
    { codigo: "MTABVO98", descripcion: "Huincha Invisible (rollo 30 ml)", unidad: "roll", cantidad: 0.06, precio_clp: 900, tipo: "MAT" },
    { codigo: "MTABJU02", descripcion: "Masilla base junta inv.(30 kg)", unidad: "saco", cantidad: 0.013, precio_clp: 5933, tipo: "MAT" },
    { codigo: "MTABVO031", descripcion: "Perfil AT cielos", unidad: "ml", cantidad: 0.5, precio_clp: 168, tipo: "MAT" },
    { codigo: "MFIJTO30", descripcion: "Tornillos volcanita", unidad: "un", cantidad: 25.0, precio_clp: 10, tipo: "MAT" },
    { codigo: "MTABOM40", descripcion: "Portante omega 40x18x10x0,5  0,38 kg/ml", unidad: "ml", cantidad: 2.75, precio_clp: 266, tipo: "MAT" },
    { codigo: "MTABVO24", descripcion: "Montante tabigal normal 60x38x0,5  0,56Kg/m2", unidad: "ml", cantidad: 1.2, precio_clp: 420, tipo: "MAT" },
    { codigo: "MMOLHIL03", descripcion: "Fulminante para clavo Hilti", unidad: "un", cantidad: 0.15, precio_clp: 40, tipo: "MAT" },
    { codigo: "CTABVO11", descripcion: "SC rev cielo volcanita", unidad: "m2", cantidad: 1.0, precio_clp: 2500, tipo: "MO" },
    { codigo: "CTABVO03", descripcion: "Trato de juntura", unidad: "ml", cantidad: 1.8, precio_clp: 700, tipo: "MO" },
    { codigo: "CTABVO20", descripcion: "Subcontrato inst.estr.cielo", unidad: "m2", cantidad: 1.0, precio_clp: 2500, tipo: "MO" }
    ],
  },
  {
    codigo: "3.3.1", capitulo: "Terminaciones", subcapitulo: "Reparación muros y losas",
    descripcion: "Descarachado superficies subterráneos y cajas escala", unidad: "m2", precio_unitario_clp: 1400, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "311226", descripcion: "Descarachado de muros y cielos", unidad: "m2", cantidad: 1.0, precio_clp: 1400, tipo: "SC" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.05, precio_clp: 28000, tipo: "MO" }
    ],
  },
  {
    codigo: "3.3.2", capitulo: "Terminaciones", subcapitulo: "Reparación muros y losas",
    descripcion: "Maquillaje  Yeso Losas Pisos superiores", unidad: "m2", precio_unitario_clp: 5450, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "311275", descripcion: "Puente adherente", unidad: "m2", cantidad: 1.0, precio_clp: 640, tipo: "SC" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.02, precio_clp: 28000, tipo: "MO" },
    { codigo: "MREVPA01", descripcion: "Puente adherente", unidad: "lt", cantidad: 0.2, precio_clp: 400, tipo: "MAT" },
    { codigo: "311033", descripcion: "Recorrido a yeso cielos y muros", unidad: "m2", cantidad: 1.0, precio_clp: 4810, tipo: "SC" },
    { codigo: "MREVYE01", descripcion: "Yeso corriente saco 30 kg", unidad: "saco", cantidad: 0.3, precio_clp: 2700, tipo: "MAT" },
    { codigo: "CREVYE03", descripcion: "Recorrido a yeso cielos", unidad: "m2", cantidad: 1.0, precio_clp: 4000, tipo: "MO" }
    ],
  },
  {
    codigo: "3.3.3", capitulo: "Terminaciones", subcapitulo: "Reparación muros y losas",
    descripcion: "Maquillaje  Yeso Muros", unidad: "m2", precio_unitario_clp: 5450, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "311275", descripcion: "Puente adherente", unidad: "m2", cantidad: 1.0, precio_clp: 640, tipo: "SC" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.02, precio_clp: 28000, tipo: "MO" },
    { codigo: "MREVPA01", descripcion: "Puente adherente", unidad: "lt", cantidad: 0.2, precio_clp: 400, tipo: "MAT" },
    { codigo: "3111032", descripcion: "Recorrido huinchas de yeso muros y cielos", unidad: "m2", cantidad: 1.0, precio_clp: 4810, tipo: "SC" },
    { codigo: "MREVYE01", descripcion: "Yeso corriente saco 30 kg", unidad: "saco", cantidad: 0.3, precio_clp: 2700, tipo: "MAT" },
    { codigo: "OREVYE01", descripcion: "Yesero", unidad: "hd", cantidad: 0.08, precio_clp: 50000, tipo: "MO" }
    ],
  },
  {
    codigo: "3.3.4", capitulo: "Terminaciones", subcapitulo: "Reparación muros y losas",
    descripcion: "Remate de rasgos interior", unidad: "ml", precio_unitario_clp: 3503, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "311275", descripcion: "Puente adherente", unidad: "m2", cantidad: 0.2, precio_clp: 640, tipo: "SC" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.02, precio_clp: 28000, tipo: "MO" },
    { codigo: "MREVPA01", descripcion: "Puente adherente", unidad: "lt", cantidad: 0.2, precio_clp: 400, tipo: "MAT" },
    { codigo: "3111033", descripcion: "Remates de rasgo yeso", unidad: "ml", cantidad: 1.0, precio_clp: 3375, tipo: "SC" },
    { codigo: "MREVYE01", descripcion: "Yeso corriente saco 30 kg", unidad: "saco", cantidad: 0.25, precio_clp: 2700, tipo: "MAT" },
    { codigo: "CREVRE03", descripcion: "Remate rasgo yesos", unidad: "ml", cantidad: 1.0, precio_clp: 2700, tipo: "MO" }
    ],
  },
  {
    codigo: "3.3.5", capitulo: "Terminaciones", subcapitulo: "Reparación muros y losas",
    descripcion: "Remate de rasgos", unidad: "ml", precio_unitario_clp: 4239, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "311275", descripcion: "Puente adherente", unidad: "m2", cantidad: 0.2, precio_clp: 640, tipo: "SC" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.02, precio_clp: 28000, tipo: "MO" },
    { codigo: "MREVPA01", descripcion: "Puente adherente", unidad: "lt", cantidad: 0.2, precio_clp: 400, tipo: "MAT" },
    { codigo: "311104", descripcion: "Remates de rasgo mortero", unidad: "ml", cantidad: 1.0, precio_clp: 4111, tipo: "SC" },
    { codigo: "MREVES01", descripcion: "Presec estucos", unidad: "saco", cantidad: 0.2, precio_clp: 2734, tipo: "MAT" },
    { codigo: "MREVRE01", descripcion: "Regla de aluminio", unidad: "un", cantidad: 0.005, precio_clp: 23232, tipo: "MAT" },
    { codigo: "OHORAL01", descripcion: "Albañil de primera", unidad: "hd", cantidad: 0.08, precio_clp: 43100, tipo: "MO" }
    ],
  },
  {
    codigo: "3.3.6", capitulo: "Terminaciones", subcapitulo: "Reparación muros y losas",
    descripcion: "Estuco muro fachada (Maquillaje)", unidad: "m2", precio_unitario_clp: 6842, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "311275", descripcion: "Puente adherente", unidad: "m2", cantidad: 1.0, precio_clp: 640, tipo: "SC" },
    { codigo: "OHORJO01", descripcion: "Jornalero", unidad: "hd", cantidad: 0.02, precio_clp: 28000, tipo: "MO" },
    { codigo: "MREVPA01", descripcion: "Puente adherente", unidad: "lt", cantidad: 0.2, precio_clp: 400, tipo: "MAT" },
    { codigo: "2040103", descripcion: "Reparación fachadas", unidad: "m2", cantidad: 0.8, precio_clp: 5808, tipo: "SC" },
    { codigo: "MREVC01", descripcion: "Bemezcla CEM", unidad: "kg", cantidad: 4.0, precio_clp: 502, tipo: "MAT" },
    { codigo: "CREVFA01", descripcion: "Recorrido pasticem", unidad: "m2", cantidad: 1.0, precio_clp: 3800, tipo: "MO" },
    { codigo: "311117", descripcion: "Estucos interiores", unidad: "m2", cantidad: 0.2, precio_clp: 7778, tipo: "SC" },
    { codigo: "MREVES01", descripcion: "Presec estucos", unidad: "saco", cantidad: 1.0, precio_clp: 2734, tipo: "MAT" },
    { codigo: "MHORAD001", descripcion: "Sika 1 Hidrófugo", unidad: "kg", cantidad: 1.4, precio_clp: 306, tipo: "MAT" },
    { codigo: "MREVRE01", descripcion: "Regla de aluminio", unidad: "un", cantidad: 0.005, precio_clp: 23232, tipo: "MAT" },
    { codigo: "CREVES01", descripcion: "Estucos", unidad: "m2", cantidad: 1.0, precio_clp: 4500, tipo: "MO" }
    ],
  },
  {
    codigo: "3.3.7", capitulo: "Terminaciones", subcapitulo: "Reparación muros y losas",
    descripcion: "Gradas de buque", unidad: "ml", precio_unitario_clp: 8502, fuente: "Edificio Ñuñoa 2024",
    recursos: [
    { codigo: "3432001", descripcion: "Gradas de buque", unidad: "ml", cantidad: 1.0, precio_clp: 8502, tipo: "SC" },
    { codigo: "MHORPR06", descripcion: "Hormigón HB40 90 20/10", unidad: "m3", cantidad: 0.01, precio_clp: 60658, tipo: "MAT" },
    { codigo: "MENFAC01", descripcion: "Acero A63-42H", unidad: "kg", cantidad: 3.0, precio_clp: 500, tipo: "MAT" },
    { codigo: "MENFAL018", descripcion: "Alambre negro n° 18", unidad: "kg", cantidad: 0.07, precio_clp: 700, tipo: "MAT" },
    { codigo: "MFIJCL30", descripcion: "Clavos", unidad: "kg", cantidad: 0.04, precio_clp: 839, tipo: "MAT" },
    { codigo: "MMOLMA02", descripcion: "Pino Bruto", unidad: "plg", cantidad: 0.32, precio_clp: 2350, tipo: "MAT" },
    { codigo: "OHORAL01", descripcion: "Albañil de primera", unidad: "hd", cantidad: 0.129, precio_clp: 43100, tipo: "MO" }
    ],
  },
];

// =============================================================================
// 5. CONSTANTES EEPP — Referencia real Edificio Ñuñoa 2024
//    Constructora Echavarría / Inmobiliaria Rodrigo de Araya
// =============================================================================

export const EEPP_NUÑOA_REFERENCIA = {
  numero: 1,
  proyecto: "Edificio Ñuñoa 2024 — Rodrigo de Araya 1950, Ñuñoa",
  uf_base_clp: 28_000,
  oferta: {
    costo_directo_uf: 189_819.10,
    gastos_generales_pct: 20.85,  // % aplicado sobre costo directo
    utilidad_pct: 7.0,
    iva_pct: 6.65,                 // IVA 19% aplicado solo sobre GG + Utilidad
    total_uf: 258_838.30,
  },
  condiciones: {
    anticipo_pct: 20,   // 20% del total oferta, se devuelve proporcional al avance
    retencion_pct: 5,   // 5% de cada EEPP ordinario, se libera en recepción definitiva
  },
  avance_eepp01_pct: 0.013999, // 1.4% de avance en primer EEPP
} as const;

// ─── LEYES SOCIALES ─────────────────────────────────────────────────────────
// Referencia: DS N°3 / Ley 20.255
// Porcentaje aplicado sobre MO directa en APU
export const LEYES_SOCIALES_PCT = 0.30; // 30% sobre costo MO bruto

// ─── IVA CONSTRUCCIÓN ───────────────────────────────────────────────────────
// Nota: El IVA en construcción aplica solo sobre GG + Utilidad (no sobre CD)
// IVA 19% × (GG% + UTI%) / (1 + GG% + UTI%) ≈ 6.65% sobre el total
export const IVA_CONSTRUCCION_EFECTIVO_PCT = 0.0665;
export const IVA_ESTANDAR_PCT = 0.19;
