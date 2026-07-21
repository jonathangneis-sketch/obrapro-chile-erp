/**
 * APU BIBLIOTECA NACIONAL 2026 — ObraPro Chile
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Partidas de construcción con precios de mercado actualizados a Junio 2026.
 * Cubre: vivienda unifamiliar, edificio en altura, obras civiles e MEP.
 *
 * FUENTES DE PRECIOS:
 *   - Materiales:  CYPE chile.generadordeprecios.info (Jun 2026)
 *                  MINVU Oficio N°2016/30.12.2025 — Valores Unitarios
 *                  MINVU Resolución 12R/Mar 2026 — Tabla Referenciales
 *   - Mano de Obra: Obrahub.app Chile 2026 + CChC indicadores Jun 2026
 *                   Factor leyes sociales 65% aplicado en apuEngine.ts
 *   - Equipos:      Mercado arriendo Santiago RM — promedio 3 proveedores
 *
 * ESTRUCTURA: NCh 1156 (Presupuesto de Obras de Construcción)
 *   Cap 0 — Obras Previas          Cap 3 — Instalaciones
 *   Cap 1 — Obra Gruesa            Cap 4 — Obras Complementarias
 *   Cap 2 — Terminaciones
 *
 * IMPORTANTE:
 *   - Precios MAT = material puesto en obra (sin IVA)
 *   - Precios MO  = jornal neto diario (leyes sociales se calculan en engine)
 *   - Precios EQP = arriendo diario (sin operador salvo indicación)
 *   - Factor merma incluido en rendimientos según NCh 353
 *
 * Actualizar periódicamente con CCI (Índice de Costos de Construcción INE).
 * Próxima revisión recomendada: Diciembre 2026.
 */

import type { APUSeed } from "./catalogo-maestro-seed";

// ─── Tarifas base MO Jun 2026 (jornal neto CLP, sin leyes sociales) ──────────
// El APU Engine aplica factor 1.65 (65% leyes sociales) automáticamente.
// Fuente: Obrahub.app + CChC Indicadores Jun 2026
const MO = {
  MAESTRO: 60_000, // Maestro de obra / Capataz
  ALBAÑIL: 55_000, // Maestro albañil
  CARPINTERO: 55_000, // Maestro carpintero de obra
  GASFITER: 65_000, // Maestro gasfíter
  ELECTRICISTA: 65_000, // Maestro electricista
  PINTOR: 50_000, // Maestro pintor
  CERAMIQUERO: 52_000, // Operario revestimientos
  OPERARIO: 38_000, // Operario especializado
  AYUDANTE: 32_000, // Ayudante general
  JORNALERO: 28_000, // Jornalero no especializado
  SOLDADOR: 68_000, // Soldador estructural
  FIERRERO: 48_000, // Maestro fierrero (enfierradura)
  YESERO: 50_000, // Maestro yesero/enlucidor
  HOJALATERO: 52_000, // Maestro hojalatero (techumbre zinc)
  MECANICO_CLIMA: 72_000, // Mecánico climatización/refrigeración
} as const;

// ─── Tarifas base EQP Jun 2026 (arriendo/día CLP, sin IVA) ──────────────────
const EQP = {
  EXCAVADORA: 135_000, // Retroexcavadora 1m³ (con operador)
  CARGADOR_FRONTAL: 90_000, // Cargador frontal mini (con operador)
  CAMION_TOLVA: 85_000, // Camión tolva 8m³ (con conductor)
  MIXER_HORMIGON: 45_000, // Betonera / mixer 250L
  VIBRADOR: 12_000, // Vibrador de inmersión
  COMPACTADOR_PLACA: 22_000, // Placa compactadora 70kg
  COMPACTADOR_RODIL: 55_000, // Rodillo compactador 2t
  GRUA_HORQUILLA: 65_000, // Grúa horquilla 2.5t
  ANDAMIO_M2: 800, // Andamio tubular (por m²·día)
  SIERRA_CIRCULAR: 8_500, // Sierra circular eléctrica
  TALADRO: 3_500, // Taladro percutor
  NIVEL_LASER: 8_000, // Nivel láser rotatorio
  COMPRESOR: 22_000, // Compresor 90 psi (con herramientas)
} as const;

// ─── Precios materiales Jun 2026 (CLP/unidad, puesto en obra sin IVA) ────────
// Fuente: CYPE chile.generadordeprecios.info + MINVU tablas + Chilemat/Easy RM
const MAT = {
  // Hormigones (planta readymix, entregado en mixer)
  HORMIGON_H15: 92_000, // /m³ — no estructural, emplantillados
  HORMIGON_H20: 105_000, // /m³ — fundaciones, radieres
  HORMIGON_H25: 116_000, // /m³ — estructura principal
  HORMIGON_H30: 128_000, // /m³ — losas, pilares, vigas
  HORMIGON_H35: 142_000, // /m³ — especial sismoresistente

  // Aceros y enfierraduras
  ACERO_A63_42H: 920, // /kg — A63-42H Ø8–25mm
  MALLA_ACMA_C139: 2_950, // /m² — Malla C-139 Ø5mm / 15cm
  MALLA_ACMA_C335: 5_400, // /m² — Malla C-335 refuerzo mayor
  ALAMBRE_NEGRO_18: 780, // /kg — amarre

  // Áridos y base
  ARENA_LAVADA: 19_500, // /m³
  GRAVILLA_20MM: 23_000, // /m³
  RIPIO: 18_000, // /m³
  BASE_GRANULAR: 14_500, // /m³ compactado
  TIERRA_VEGETAL: 22_000, // /m³

  // Cemento
  CEMENTO_G1_25KG: 5_800, // /saco 25kg — grado 1 (Melón/Polpaico)
  CEMENTO_G3_25KG: 5_200, // /saco 25kg — grado 3

  // Madera y moldajes
  PINO_SECO_2X4: 4_400, // /ml — pino seco cepillado
  PINO_SECO_2X6: 6_200, // /ml
  PINO_SECO_2X8: 8_100, // /ml
  FENOLICO_18MM: 40_500, // /m² — fenólico 18mm (moldaje)
  OSB_15MM: 20_800, // /m² — OSB 15mm
  OSB_11MM: 16_500, // /m² — OSB 11mm
  PLACA_YESO_15MM: 9_500, // /m² — Volcometal/Knauf 15mm
  PLACA_YESO_10MM: 7_800, // /m² — Volcometal/Knauf 10mm

  // Albañilería
  LADRILLO_FISCAL_14CM: 330, // /un — ladrillo 14cm grado 1
  LADRILLO_FISICALITO_10: 290, // /un — ladrillo 10cm
  LADRILLO_ARQUITECTONICO: 680, // /un — ladrillo arquitectónico cara vista
  BLOQUE_HORMIGON_19CM: 1_950, // /un — bloque 39×19×19
  BLOQUE_HORMIGON_14CM: 1_650, // /un — bloque 39×14×19

  // Techumbres
  ZINC_ONDULADO_0_5MM: 8_200, // /m² — zinc ondulado BWG 26
  ZINC_PERFIL_Z: 7_500, // /m² — zinc perfil Z
  MEMBRANA_BITUMINOSA: 12_500, // /m² — membrana 4mm (con veleta)
  TEJA_ASFALTICA: 6_800, // /m² — teja asfáltica (sello incluido)
  FIELTRO_15LB: 1_200, // /m² — fieltro asfáltico 15lb
  POLIETILENO_200MC: 380, // /m² — polietileno 200 micrones

  // Metalcon / estructura liviana
  PERFIL_C_70MM: 3_200, // /ml — perfil C 70×35×0.9mm
  PERFIL_C_90MM: 3_800, // /ml — perfil C 90×35×1.1mm
  PERFIL_U_70MM: 2_900, // /ml — perfil U (solera) 70mm
  PERFIL_U_90MM: 3_400, // /ml — perfil U (solera) 90mm
  TORNILLO_AUTOP_14MM: 12, // /un — tornillo autopercutante 14mm
  LANA_VIDRIO_80MM: 6_200, // /m² — lana vidrio 80mm (densidad media)
  LANA_ROCA_60MM: 7_800, // /m² — lana roca 60mm (fachada)

  // Revestimientos piso
  CERAMICA_PISO_30X30: 8_800, // /m² — cerámica piso 30×30 estándar
  CERAMICA_PISO_45X45: 11_500, // /m² — cerámica piso 45×45
  PORCELANATO_60X60: 18_500, // /m² — porcelanato 60×60 rectificado
  PISO_FLOTANTE_8MM: 13_500, // /m² — laminado 8mm AC4
  PISO_VINILICO_LVT: 18_000, // /m² — LVT click 4mm
  BALDOSA_HORM_40X40: 7_200, // /m² — baldosa hormigón exterior
  ADOQUIN_20X10X6: 3_800, // /m² — adoquín hormigón (puesto)
  FRAGUA_CERAMICA: 420, // /kg — fragua cerámica (rend: 0.3 kg/m²)
  ADHESIVO_CERAMICA: 680, // /kg — pegamento cerámico (rend: 4 kg/m²)

  // Revestimientos muro
  CERAMICA_MURO_20X30: 7_500, // /m² — cerámica baño/cocina
  AZULEJO_VIDRIADO: 9_200, // /m² — azulejo vitrificado
  YESO_PROYECTADO: 3_200, // /m² (rendimiento 10mm de espesor)
  ESTUCO_EXTERIOR: 3_800, // /m² (capa fina monocapa)
  PINTURA_LATEX_INT: 2_900, // /m² — 2 manos látex interior A1
  PINTURA_ESMALTE_EXT: 3_500, // /m² — esmalte exterior (2 manos + fondo)
  PINTURA_ANTICORROSIVA: 4_200, // /m² — 2 manos anticorrosivo + esmalte
  EMPASTE_MURO: 1_200, // /m² — empaste yeso cartón (rend: 0.8 kg)

  // Carpintería y cerrajería
  PUERTA_MDF_LISA: 92_000, // /un — puerta MDF 0.80×2.10 con marco
  PUERTA_HDF_CIEGA: 78_000, // /un — puerta HDF económica
  VENTANA_PVC_CORR: 135_000, // /m² — ventana PVC corredera DVH
  VENTANA_PVC_PROY: 145_000, // /m² — ventana PVC proyectante DVH
  VENTANA_ALU_NATUR: 110_000, // /m² — aluminio natural corredera
  BISAGRA_LATON: 1_800, // /par
  CERRADURA_POMO: 14_500, // /un — cerradura pomo interior
  CERRADURA_LLAVE: 22_000, // /un — cerradura llave seguridad

  // Instalaciones eléctricas (BT)
  CABLE_2_5MM2: 820, // /m — cable 2.5mm² THHN
  CABLE_4MM2: 1_350, // /m — cable 4mm²
  CABLE_6MM2: 1_950, // /m — cable 6mm²
  TUBO_CONDUIT_20MM: 580, // /m — conduit PVC 20mm
  TUBO_CONDUIT_25MM: 720, // /m — conduit PVC 25mm
  ENCHUFE_DOBLE: 3_200, // /un — enchufe doble NEMA 5-15R
  INTERRUPTOR_SIMPLE: 2_800, // /un — interruptor simple Bticino/ABB
  TABLERO_12CIR: 85_000, // /un — tablero embutir 12 circuitos
  TABLERO_24CIR: 145_000, // /un — tablero embutir 24 circuitos
  DISYUNTOR_16A: 4_200, // /un — disyuntor termomagnetico 16A
  LUZ_LED_EMPOTR: 8_500, // /un — luminaria LED dicroico 7W
  PANEL_LED_60X60: 22_000, // /un — panel LED 40W 60×60cm

  // Instalaciones sanitarias (AP/AC)
  TUBO_PVC_20MM: 320, // /m — PVC presión 20mm (AP fría)
  TUBO_PVC_25MM: 480, // /m — PVC presión 25mm
  TUBO_PEX_16MM: 580, // /m — PEX 16mm (AC)
  TUBO_PEX_20MM: 720, // /m — PEX 20mm (AC)
  LLAVE_PASO_20MM: 4_500, // /un — llave esfera 1/2"
  LLAVE_PASO_25MM: 5_800, // /un — llave esfera 3/4"
  MEDIDOR_AGUA_15MM: 32_000, // /un — medidor volumétrico 1/2"

  // Instalaciones alcantarillado
  TUBO_PVC_50MM: 680, // /m — PVC alcantarillado 50mm
  TUBO_PVC_75MM: 1_050, // /m — PVC alcantarillado 75mm
  TUBO_PVC_110MM: 1_650, // /m — PVC alcantarillado 110mm
  TUBO_PVC_160MM: 3_200, // /m — PVC alcantarillado 160mm
  UNION_PVC_110MM: 2_800, // /un — unión/codo PVC 110mm
  SIFON_110MM: 8_500, // /un — sifón PVC 110mm
  CAMARA_INSPECCION_500: 42_000, // /un — cámara PVC 500mm prefabricada

  // Instalaciones gas
  TUBO_COBRE_12MM: 3_800, // /m — cobre 1/2" (gas)
  TUBO_COBRE_15MM: 5_200, // /m — cobre 5/8"
  TUBO_COBRE_22MM: 8_500, // /m — cobre 3/4"
  CODO_COBRE_15MM: 1_800, // /un
  LLAVE_GAS_15MM: 9_500, // /un — llave esfera cobre gas
  MEDIDOR_GAS_G4: 58_000, // /un — medidor diafragma G4

  // Pavimentos exteriores
  ASFALTO_MC30: 22_000, // /m² — mezcla asfáltica 5cm (puesto)
  GRAVILLA_COMPACTADA: 8_500, // /m² — base granular + gravilla top

  // Varios
  IMPERMEABILIZANTE: 8_500, // /m² — impermeabilizante acrílico 2 manos
  MEMBRANA_PE_FUND: 450, // /m² — polietileno negro fundaciones
  HORMIGON_POBRE: 65_000, // /m³ — hormigón pobre H10 emplantillado
  // Artefactos sanitarios
  WC_BAJO_CONSUMO: 110_000, // /un — WC vitrificado bajo consumo dual flush
  LAVAMANOS_50X40: 65_000, // /un — lavamanos vitrificado 50×40cm
  GRIFERIA_MONO: 35_000, // /un — grifería monocomando lavamanos
  CALEFONT_MURAL_12L: 185_000, // /un — calefont mural 12L/min gas natural
  MECANISMO_WC: 18_000, // /un — mecanismo dual flush completo

  // Climatización
  SPLIT_9000BTU: 420_000, // /un — mini split 9000 BTU (evap+cond)
  TUBO_COBRE_6MM: 2_800, // /m  — cobre 1/4" frigorígena (líquido)
  TUBO_COBRE_9MM: 3_800, // /m  — cobre 3/8" frigorígena (gas)

  // Telecomunicaciones
  CABLE_UTP_CAT6: 850, // /m  — cable UTP Cat6 azul
  TOMA_RJ45_CAT6: 4_500, // /un — toma RJ45 Cat6 embutida

  // Estructuras metálicas
  TUBO_CUAD_50X50: 4_800, // /m  — tubo cuadrado galv 50×50×2mm

  // Paisajismo
  ARBOL_NATIVO_1M: 25_000, // /un — árbol nativo chileno 1m alt (maceta)
} as const;

// ═══════════════════════════════════════════════════════════════════════════════
// BIBLIOTECA APU NACIONAL 2026
// ═══════════════════════════════════════════════════════════════════════════════

export const APUS_BIBLIOTECA_2026: APUSeed[] = [
  // ─── CAPÍTULO 0: OBRAS PREVIAS ─────────────────────────────────────────────

  {
    codigo: "0.1.1",
    capitulo: "Obras Previas",
    subcapitulo: "Instalación de Faenas",
    descripcion:
      "Instalación y desinstalación de faena básica (caseta, bodega, baño químico)",
    unidad: "Gl",
    precio_unitario_clp: 1_850_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "SC-FAENA-01",
        descripcion: "Caseta de obra prefabricada (arriendo 3 meses)",
        unidad: "Gl",
        cantidad: 1,
        precio_clp: 420_000,
        tipo: "SC",
      },
      {
        codigo: "SC-BAÑO-01",
        descripcion: "Baño químico + servicio limpieza 3 meses",
        unidad: "Gl",
        cantidad: 1,
        precio_clp: 380_000,
        tipo: "SC",
      },
      {
        codigo: "SC-BODEGA-01",
        descripcion: "Bodega prefabricada o cierre temporal",
        unidad: "Gl",
        cantidad: 1,
        precio_clp: 280_000,
        tipo: "SC",
      },
      {
        codigo: "MO-JORN-01",
        descripcion: "Jornalero instalación faena",
        unidad: "hh",
        cantidad: 8,
        precio_clp: MO.JORNALERO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "0.1.2",
    capitulo: "Obras Previas",
    subcapitulo: "Instalación de Faenas",
    descripcion: "Cierre perimetral obra con malla acma y postes metalcon",
    unidad: "ml",
    precio_unitario_clp: 28_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-ML-01",
        descripcion: "Malla acma 1.8m altura",
        unidad: "m2",
        cantidad: 1.8,
        precio_clp: 3_800,
        tipo: "MAT",
      },
      {
        codigo: "MAT-PT-01",
        descripcion: "Poste tubo 2'' galvanizado c/2ml",
        unidad: "un",
        cantidad: 0.5,
        precio_clp: 9_500,
        tipo: "MAT",
      },
      {
        codigo: "MO-JORN-01",
        descripcion: "Jornalero instalación cierre",
        unidad: "hh",
        cantidad: 0.5,
        precio_clp: MO.JORNALERO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "0.2.1",
    capitulo: "Obras Previas",
    subcapitulo: "Movimiento de Tierras",
    descripcion: "Excavación a máquina a cielo abierto, profundidad hasta 2m",
    unidad: "m3",
    precio_unitario_clp: 12_800,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "EQP-EXCAV-01",
        descripcion: "Retroexcavadora 1m³ (con operador)",
        unidad: "h",
        cantidad: 0.08,
        precio_clp: EQP.EXCAVADORA / 8,
        tipo: "EQP",
      },
      {
        codigo: "MO-JORN-01",
        descripcion: "Jornalero guía y limpieza",
        unidad: "hh",
        cantidad: 0.25,
        precio_clp: MO.JORNALERO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "0.2.2",
    capitulo: "Obras Previas",
    subcapitulo: "Movimiento de Tierras",
    descripcion: "Excavación manual en zanjas hasta 1.2m profundidad",
    unidad: "m3",
    precio_unitario_clp: 38_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MO-JORN-01",
        descripcion: "Jornalero excavación manual",
        unidad: "hh",
        cantidad: 1.2,
        precio_clp: MO.JORNALERO / 8,
        tipo: "MO",
      },
      {
        codigo: "MAT-HE-01",
        descripcion: "Herramientas menores (pala, pico, carretilla)",
        unidad: "Gl",
        cantidad: 0.02,
        precio_clp: 15_000,
        tipo: "MAT",
      },
    ],
  },

  {
    codigo: "0.2.3",
    capitulo: "Obras Previas",
    subcapitulo: "Movimiento de Tierras",
    descripcion: "Relleno compactado con material de préstamo (base granular)",
    unidad: "m3",
    precio_unitario_clp: 32_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-BG-01",
        descripcion: "Base granular puesta en obra",
        unidad: "m3",
        cantidad: 1.2,
        precio_clp: MAT.BASE_GRANULAR,
        tipo: "MAT",
      },
      {
        codigo: "EQP-COMP-01",
        descripcion: "Compactador placa 70kg",
        unidad: "h",
        cantidad: 0.15,
        precio_clp: EQP.COMPACTADOR_PLACA / 8,
        tipo: "EQP",
      },
      {
        codigo: "MO-JORN-01",
        descripcion: "Jornalero extensión y compactación",
        unidad: "hh",
        cantidad: 0.3,
        precio_clp: MO.JORNALERO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "0.2.4",
    capitulo: "Obras Previas",
    subcapitulo: "Movimiento de Tierras",
    descripcion:
      "Retiro de escombros con camión tolva (carga + transporte 20km)",
    unidad: "m3",
    precio_unitario_clp: 22_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "EQP-CAMION-01",
        descripcion: "Camión tolva 8m³ (con conductor)",
        unidad: "h",
        cantidad: 0.15,
        precio_clp: EQP.CAMION_TOLVA / 8,
        tipo: "EQP",
      },
      {
        codigo: "MO-JORN-01",
        descripcion: "Jornalero carga manual",
        unidad: "hh",
        cantidad: 0.5,
        precio_clp: MO.JORNALERO / 8,
        tipo: "MO",
      },
    ],
  },

  // ─── CAPÍTULO 1: OBRA GRUESA ───────────────────────────────────────────────

  {
    codigo: "1.1.1",
    capitulo: "Obra Gruesa",
    subcapitulo: "Emplantillado y Fundaciones",
    descripcion: "Emplantillado hormigón pobre H10 e=10cm",
    unidad: "m2",
    precio_unitario_clp: 8_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-HPOBRE",
        descripcion: "Hormigón pobre H10",
        unidad: "m3",
        cantidad: 0.105,
        precio_clp: MAT.HORMIGON_POBRE,
        tipo: "MAT",
      },
      {
        codigo: "MAT-PE",
        descripcion: "Polietileno negro 200mc",
        unidad: "m2",
        cantidad: 1.05,
        precio_clp: MAT.POLIETILENO_200MC,
        tipo: "MAT",
      },
      {
        codigo: "MO-ALBA-01",
        descripcion: "Maestro albañil + ayudante vaciado",
        unidad: "hh",
        cantidad: 0.35,
        precio_clp: (MO.ALBAÑIL + MO.AYUDANTE) / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "1.1.2",
    capitulo: "Obra Gruesa",
    subcapitulo: "Emplantillado y Fundaciones",
    descripcion: "Fundación corrida hormigón armado H20, sección 50×40cm",
    unidad: "m3",
    precio_unitario_clp: 285_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-H20",
        descripcion: "Hormigón H20 planta",
        unidad: "m3",
        cantidad: 1.05,
        precio_clp: MAT.HORMIGON_H20,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ACERO",
        descripcion: "Acero A63-42H Ø10-12mm",
        unidad: "kg",
        cantidad: 80,
        precio_clp: MAT.ACERO_A63_42H,
        tipo: "MAT",
      },
      {
        codigo: "MAT-AL18",
        descripcion: "Alambre negro N°18 amarre",
        unidad: "kg",
        cantidad: 0.5,
        precio_clp: MAT.ALAMBRE_NEGRO_18,
        tipo: "MAT",
      },
      {
        codigo: "MAT-P2X4",
        descripcion: "Madera pino 2×4 moldaje",
        unidad: "ml",
        cantidad: 12,
        precio_clp: MAT.PINO_SECO_2X4,
        tipo: "MAT",
      },
      {
        codigo: "MO-ALBA-FND",
        descripcion: "Maestro albañil + 2 ayudantes",
        unidad: "hh",
        cantidad: 4.5,
        precio_clp: (MO.ALBAÑIL + 2 * MO.AYUDANTE) / 8,
        tipo: "MO",
      },
      {
        codigo: "EQP-VIB-01",
        descripcion: "Vibrador de inmersión",
        unidad: "h",
        cantidad: 0.5,
        precio_clp: EQP.VIBRADOR / 8,
        tipo: "EQP",
      },
    ],
  },

  {
    codigo: "1.1.3",
    capitulo: "Obra Gruesa",
    subcapitulo: "Emplantillado y Fundaciones",
    descripcion:
      "Zapata corrida hormigón H25, sección 60×60cm (con enfierradura A63-42H)",
    unidad: "m3",
    precio_unitario_clp: 320_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-H25-Z",
        descripcion: "Hormigón H25 planta",
        unidad: "m3",
        cantidad: 1.05,
        precio_clp: MAT.HORMIGON_H25,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ACERO",
        descripcion: "Acero A63-42H",
        unidad: "kg",
        cantidad: 120,
        precio_clp: MAT.ACERO_A63_42H,
        tipo: "MAT",
      },
      {
        codigo: "MAT-AL18",
        descripcion: "Alambre negro N°18",
        unidad: "kg",
        cantidad: 0.8,
        precio_clp: MAT.ALAMBRE_NEGRO_18,
        tipo: "MAT",
      },
      {
        codigo: "MAT-FEN18",
        descripcion: "Fenólico 18mm moldaje",
        unidad: "m2",
        cantidad: 4,
        precio_clp: MAT.FENOLICO_18MM,
        tipo: "MAT",
      },
      {
        codigo: "MO-FND-02",
        descripcion: "Maestro + 2 operarios fundación",
        unidad: "hh",
        cantidad: 6,
        precio_clp: (MO.ALBAÑIL + 2 * MO.OPERARIO) / 8,
        tipo: "MO",
      },
      {
        codigo: "EQP-VIB-01",
        descripcion: "Vibrador inmersión",
        unidad: "h",
        cantidad: 0.5,
        precio_clp: EQP.VIBRADOR / 8,
        tipo: "EQP",
      },
    ],
  },

  {
    codigo: "1.1.4",
    capitulo: "Obra Gruesa",
    subcapitulo: "Emplantillado y Fundaciones",
    descripcion: "Radier hormigón H20 e=12cm con malla C-139, semipulido",
    unidad: "m2",
    precio_unitario_clp: 28_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-H20",
        descripcion: "Hormigón H20 planta",
        unidad: "m3",
        cantidad: 0.126,
        precio_clp: MAT.HORMIGON_H20,
        tipo: "MAT",
      },
      {
        codigo: "MAT-MALLA",
        descripcion: "Malla ACMA C-139",
        unidad: "m2",
        cantidad: 1.1,
        precio_clp: MAT.MALLA_ACMA_C139,
        tipo: "MAT",
      },
      {
        codigo: "MAT-PE",
        descripcion: "Polietileno 200mc",
        unidad: "m2",
        cantidad: 1.05,
        precio_clp: MAT.POLIETILENO_200MC,
        tipo: "MAT",
      },
      {
        codigo: "MO-RAD-01",
        descripcion: "Maestro radier + 2 jornaleros",
        unidad: "hh",
        cantidad: 0.5,
        precio_clp: (MO.MAESTRO + 2 * MO.JORNALERO) / 8,
        tipo: "MO",
      },
      {
        codigo: "EQP-VIB-01",
        descripcion: "Vibrador / helicóptero nivelador",
        unidad: "h",
        cantidad: 0.05,
        precio_clp: EQP.VIBRADOR / 8,
        tipo: "EQP",
      },
    ],
  },

  {
    codigo: "1.2.1",
    capitulo: "Obra Gruesa",
    subcapitulo: "Enfierraduras",
    descripcion: "Enfierradura A63-42H: corte, doblado e instalación Ø8–16mm",
    unidad: "kg",
    precio_unitario_clp: 1_850,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-ACERO-KG",
        descripcion: "Acero A63-42H (incluye merma 5%)",
        unidad: "kg",
        cantidad: 1.05,
        precio_clp: MAT.ACERO_A63_42H,
        tipo: "MAT",
      },
      {
        codigo: "MAT-AL18",
        descripcion: "Alambre negro N°18 amarre",
        unidad: "kg",
        cantidad: 0.01,
        precio_clp: MAT.ALAMBRE_NEGRO_18,
        tipo: "MAT",
      },
      {
        codigo: "MO-FIERR-01",
        descripcion: "Maestro fierrero",
        unidad: "hh",
        cantidad: 0.04,
        precio_clp: MO.FIERRERO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "1.2.2",
    capitulo: "Obra Gruesa",
    subcapitulo: "Enfierraduras",
    descripcion: "Enfierradura malla ACMA C-139, instalada y traslapada",
    unidad: "m2",
    precio_unitario_clp: 5_200,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-C139",
        descripcion: "Malla ACMA C-139 (traslape 20%)",
        unidad: "m2",
        cantidad: 1.2,
        precio_clp: MAT.MALLA_ACMA_C139,
        tipo: "MAT",
      },
      {
        codigo: "MO-JORN-02",
        descripcion: "Jornalero instalación malla",
        unidad: "hh",
        cantidad: 0.15,
        precio_clp: MO.JORNALERO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "1.3.1",
    capitulo: "Obra Gruesa",
    subcapitulo: "Hormigones Estructurales",
    descripcion:
      "Losa entrepiso hormigón armado H30, e=15cm (vaciado con bomba)",
    unidad: "m3",
    precio_unitario_clp: 420_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-H30",
        descripcion: "Hormigón H30 planta (incluye bomba)",
        unidad: "m3",
        cantidad: 1.05,
        precio_clp: MAT.HORMIGON_H30 + 8_000,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ACERO",
        descripcion: "Enfierradura A63-42H",
        unidad: "kg",
        cantidad: 120,
        precio_clp: MAT.ACERO_A63_42H,
        tipo: "MAT",
      },
      {
        codigo: "MAT-AL18",
        descripcion: "Alambre N°18",
        unidad: "kg",
        cantidad: 0.8,
        precio_clp: MAT.ALAMBRE_NEGRO_18,
        tipo: "MAT",
      },
      {
        codigo: "MAT-FEN18",
        descripcion: "Fenólico 18mm",
        unidad: "m2",
        cantidad: 7,
        precio_clp: MAT.FENOLICO_18MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-P2X4",
        descripcion: "Pino seco 2×4 apuntalamiento",
        unidad: "ml",
        cantidad: 8,
        precio_clp: MAT.PINO_SECO_2X4,
        tipo: "MAT",
      },
      {
        codigo: "MO-LOSA-01",
        descripcion: "Maestro + 3 operarios vaciado losa",
        unidad: "hh",
        cantidad: 5,
        precio_clp: (MO.MAESTRO + 3 * MO.OPERARIO) / 8,
        tipo: "MO",
      },
      {
        codigo: "EQP-VIB-01",
        descripcion: "Vibrador inmersión",
        unidad: "h",
        cantidad: 0.5,
        precio_clp: EQP.VIBRADOR / 8,
        tipo: "EQP",
      },
    ],
  },

  {
    codigo: "1.3.2",
    capitulo: "Obra Gruesa",
    subcapitulo: "Hormigones Estructurales",
    descripcion: "Muro hormigón armado H25 e=15cm (con moldaje fenólico)",
    unidad: "m3",
    precio_unitario_clp: 380_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-H25",
        descripcion: "Hormigón H25 planta",
        unidad: "m3",
        cantidad: 1.05,
        precio_clp: MAT.HORMIGON_H25,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ACERO",
        descripcion: "Enfierradura A63-42H",
        unidad: "kg",
        cantidad: 110,
        precio_clp: MAT.ACERO_A63_42H,
        tipo: "MAT",
      },
      {
        codigo: "MAT-FEN18",
        descripcion: "Fenólico 18mm (2 usos)",
        unidad: "m2",
        cantidad: 14,
        precio_clp: MAT.FENOLICO_18MM / 2,
        tipo: "MAT",
      },
      {
        codigo: "MAT-P2X4",
        descripcion: "Madera puntales + arriostres",
        unidad: "ml",
        cantidad: 10,
        precio_clp: MAT.PINO_SECO_2X4,
        tipo: "MAT",
      },
      {
        codigo: "MO-MURO-01",
        descripcion: "Maestro + 2 operarios muro HA",
        unidad: "hh",
        cantidad: 6,
        precio_clp: (MO.MAESTRO + 2 * MO.OPERARIO) / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "1.3.3",
    capitulo: "Obra Gruesa",
    subcapitulo: "Hormigones Estructurales",
    descripcion: "Pilar hormigón armado H30 sección 30×30cm (con moldaje)",
    unidad: "m3",
    precio_unitario_clp: 520_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-H30",
        descripcion: "Hormigón H30 planta",
        unidad: "m3",
        cantidad: 1.05,
        precio_clp: MAT.HORMIGON_H30,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ACERO",
        descripcion: "Enfierradura A63-42H",
        unidad: "kg",
        cantidad: 180,
        precio_clp: MAT.ACERO_A63_42H,
        tipo: "MAT",
      },
      {
        codigo: "MAT-FEN18",
        descripcion: "Fenólico 18mm moldaje",
        unidad: "m2",
        cantidad: 5,
        precio_clp: MAT.FENOLICO_18MM,
        tipo: "MAT",
      },
      {
        codigo: "MO-PIL-01",
        descripcion: "Maestro + operario pilar",
        unidad: "hh",
        cantidad: 8,
        precio_clp: (MO.MAESTRO + MO.OPERARIO) / 8,
        tipo: "MO",
      },
      {
        codigo: "EQP-VIB-01",
        descripcion: "Vibrador inmersión",
        unidad: "h",
        cantidad: 0.5,
        precio_clp: EQP.VIBRADOR / 8,
        tipo: "EQP",
      },
    ],
  },

  {
    codigo: "1.4.1",
    capitulo: "Obra Gruesa",
    subcapitulo: "Albañilería",
    descripcion: "Muro ladrillo fiscal 14cm (1 pie), mortero 1:4, inc. andamio",
    unidad: "m2",
    precio_unitario_clp: 68_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-LF14",
        descripcion: "Ladrillo fiscal 14cm (64 un/m²+merma)",
        unidad: "un",
        cantidad: 68,
        precio_clp: MAT.LADRILLO_FISCAL_14CM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CEM",
        descripcion: "Cemento grado 1 saco 25kg",
        unidad: "un",
        cantidad: 0.5,
        precio_clp: MAT.CEMENTO_G1_25KG,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ARENA",
        descripcion: "Arena lavada",
        unidad: "m3",
        cantidad: 0.06,
        precio_clp: MAT.ARENA_LAVADA,
        tipo: "MAT",
      },
      {
        codigo: "MO-ALB-MUR",
        descripcion: "Maestro albañil + ayudante",
        unidad: "hh",
        cantidad: 0.9,
        precio_clp: (MO.ALBAÑIL + MO.AYUDANTE) / 8,
        tipo: "MO",
      },
      {
        codigo: "EQP-AND-01",
        descripcion: "Andamio (m²·día)",
        unidad: "m2d",
        cantidad: 0.5,
        precio_clp: EQP.ANDAMIO_M2,
        tipo: "EQP",
      },
    ],
  },

  {
    codigo: "1.4.2",
    capitulo: "Obra Gruesa",
    subcapitulo: "Albañilería",
    descripcion: "Muro bloque hormigón 19cm (B-19), mortero 1:3",
    unidad: "m2",
    precio_unitario_clp: 55_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-BH19",
        descripcion: "Bloque hormigón 19cm (12.5 un/m²+merma)",
        unidad: "un",
        cantidad: 13.5,
        precio_clp: MAT.BLOQUE_HORMIGON_19CM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CEM",
        descripcion: "Cemento grado 1",
        unidad: "un",
        cantidad: 0.35,
        precio_clp: MAT.CEMENTO_G1_25KG,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ARENA",
        descripcion: "Arena lavada",
        unidad: "m3",
        cantidad: 0.04,
        precio_clp: MAT.ARENA_LAVADA,
        tipo: "MAT",
      },
      {
        codigo: "MO-ALB-BLQ",
        descripcion: "Maestro albañil + ayudante bloque",
        unidad: "hh",
        cantidad: 0.7,
        precio_clp: (MO.ALBAÑIL + MO.AYUDANTE) / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "1.5.1",
    capitulo: "Obra Gruesa",
    subcapitulo: "Estructura Liviana (Metalcon)",
    descripcion:
      "Muro estructural Metalcon C-90mm (doble montante en vanos), e total 130mm",
    unidad: "m2",
    precio_unitario_clp: 62_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-PC90",
        descripcion: "Perfil C 90mm (2.5 ml/m²)",
        unidad: "ml",
        cantidad: 2.5,
        precio_clp: MAT.PERFIL_C_90MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-PU90",
        descripcion: "Perfil U 90mm (2.1 ml/m²)",
        unidad: "ml",
        cantidad: 2.1,
        precio_clp: MAT.PERFIL_U_90MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-OSB",
        descripcion: "OSB 15mm revestimiento ext",
        unidad: "m2",
        cantidad: 1.05,
        precio_clp: MAT.OSB_15MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-TORN",
        descripcion: "Tornillos autopercutantes",
        unidad: "un",
        cantidad: 25,
        precio_clp: MAT.TORNILLO_AUTOP_14MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-LV80",
        descripcion: "Lana vidrio 80mm (relleno)",
        unidad: "m2",
        cantidad: 1.05,
        precio_clp: MAT.LANA_VIDRIO_80MM,
        tipo: "MAT",
      },
      {
        codigo: "MO-MET-01",
        descripcion: "Maestro metalcon + ayudante",
        unidad: "hh",
        cantidad: 1.2,
        precio_clp: (MO.CARPINTERO + MO.AYUDANTE) / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "1.6.1",
    capitulo: "Obra Gruesa",
    subcapitulo: "Techumbre",
    descripcion:
      "Cubierta zinc ondulado BWG-26 0.5mm sobre estructura de madera",
    unidad: "m2",
    precio_unitario_clp: 32_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-ZINC",
        descripcion: "Plancha zinc ondulado 0.5mm (incl. traslape 15%)",
        unidad: "m2",
        cantidad: 1.15,
        precio_clp: MAT.ZINC_ONDULADO_0_5MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-P2X4",
        descripcion: "Pino seco 2×4 costaneras c/80cm",
        unidad: "ml",
        cantidad: 1.3,
        precio_clp: MAT.PINO_SECO_2X4,
        tipo: "MAT",
      },
      {
        codigo: "MO-HOJ-01",
        descripcion: "Maestro hojalatero",
        unidad: "hh",
        cantidad: 0.3,
        precio_clp: MO.CARPINTERO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "1.6.2",
    capitulo: "Obra Gruesa",
    subcapitulo: "Techumbre",
    descripcion:
      "Membrana impermeabilizante asfáltica 4mm adherida en caliente (terraza plana)",
    unidad: "m2",
    precio_unitario_clp: 28_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-MEM",
        descripcion: "Membrana bituminosa 4mm (incl. solapa 10%)",
        unidad: "m2",
        cantidad: 1.1,
        precio_clp: MAT.MEMBRANA_BITUMINOSA,
        tipo: "MAT",
      },
      {
        codigo: "MAT-IMP",
        descripcion: "Imprimante asfáltico base",
        unidad: "m2",
        cantidad: 1.0,
        precio_clp: 1_800,
        tipo: "MAT",
      },
      {
        codigo: "MO-IMP-01",
        descripcion: "Maestro aplicación membrana",
        unidad: "hh",
        cantidad: 0.4,
        precio_clp: MO.ALBAÑIL / 8,
        tipo: "MO",
      },
    ],
  },

  // ─── CAPÍTULO 2: TERMINACIONES ─────────────────────────────────────────────

  {
    codigo: "2.1.1",
    capitulo: "Terminaciones",
    subcapitulo: "Tabiquería Interior",
    descripcion:
      "Tabique Metalcon 70mm con 2 planchas yeso cartón 15mm c/lado + lana vidrio",
    unidad: "m2",
    precio_unitario_clp: 52_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-PC70",
        descripcion: "Perfil C 70mm (2 ml/m²)",
        unidad: "ml",
        cantidad: 2.0,
        precio_clp: MAT.PERFIL_C_70MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-PU70",
        descripcion: "Perfil U 70mm (2 ml/m²)",
        unidad: "ml",
        cantidad: 2.0,
        precio_clp: MAT.PERFIL_U_70MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-YC15",
        descripcion: "Plancha yeso cartón 15mm (x2)",
        unidad: "m2",
        cantidad: 2.1,
        precio_clp: MAT.PLACA_YESO_15MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-LV80",
        descripcion: "Lana vidrio 80mm",
        unidad: "m2",
        cantidad: 1.05,
        precio_clp: MAT.LANA_VIDRIO_80MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-TORN",
        descripcion: "Tornillos autopercutantes",
        unidad: "un",
        cantidad: 40,
        precio_clp: MAT.TORNILLO_AUTOP_14MM,
        tipo: "MAT",
      },
      {
        codigo: "MO-TAB-01",
        descripcion: "Maestro metalcon + ayudante",
        unidad: "hh",
        cantidad: 1.0,
        precio_clp: (MO.CARPINTERO + MO.AYUDANTE) / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "2.2.1",
    capitulo: "Terminaciones",
    subcapitulo: "Revestimientos de Piso",
    descripcion: "Cerámica piso 30×30cm sobre adhesivo, inc. fragua",
    unidad: "m2",
    precio_unitario_clp: 38_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-CER30",
        descripcion: "Cerámica 30×30 (merma 10%)",
        unidad: "m2",
        cantidad: 1.1,
        precio_clp: MAT.CERAMICA_PISO_30X30,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ADHER",
        descripcion: "Adhesivo cerámico (4 kg/m²)",
        unidad: "kg",
        cantidad: 4.2,
        precio_clp: MAT.ADHESIVO_CERAMICA,
        tipo: "MAT",
      },
      {
        codigo: "MAT-FRAGUA",
        descripcion: "Fragua cerámica (0.3 kg/m²)",
        unidad: "kg",
        cantidad: 0.32,
        precio_clp: MAT.FRAGUA_CERAMICA,
        tipo: "MAT",
      },
      {
        codigo: "MO-CER-01",
        descripcion: "Maestro ceramiquero",
        unidad: "hh",
        cantidad: 0.65,
        precio_clp: MO.CERAMIQUERO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "2.2.2",
    capitulo: "Terminaciones",
    subcapitulo: "Revestimientos de Piso",
    descripcion: "Porcelanato 60×60cm rectificado sobre adhesivo, inc. fragua",
    unidad: "m2",
    precio_unitario_clp: 65_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-PORC",
        descripcion: "Porcelanato 60×60 (merma 8%)",
        unidad: "m2",
        cantidad: 1.08,
        precio_clp: MAT.PORCELANATO_60X60,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ADHER",
        descripcion: "Adhesivo especial porcelanato",
        unidad: "kg",
        cantidad: 5.5,
        precio_clp: MAT.ADHESIVO_CERAMICA + 120,
        tipo: "MAT",
      },
      {
        codigo: "MAT-FRAGUA",
        descripcion: "Fragua fina (0.25 kg/m²)",
        unidad: "kg",
        cantidad: 0.27,
        precio_clp: MAT.FRAGUA_CERAMICA + 200,
        tipo: "MAT",
      },
      {
        codigo: "MO-CER-02",
        descripcion: "Maestro ceramiquero porcelanato",
        unidad: "hh",
        cantidad: 0.85,
        precio_clp: MO.CERAMIQUERO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "2.2.3",
    capitulo: "Terminaciones",
    subcapitulo: "Revestimientos de Piso",
    descripcion: "Piso flotante laminado 8mm AC4 inc. espuma polyfoam y zócalo",
    unidad: "m2",
    precio_unitario_clp: 28_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-PF8",
        descripcion: "Piso flotante 8mm AC4 (merma 5%)",
        unidad: "m2",
        cantidad: 1.05,
        precio_clp: MAT.PISO_FLOTANTE_8MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-FOAM",
        descripcion: "Espuma polyfoam 2mm",
        unidad: "m2",
        cantidad: 1.05,
        precio_clp: 680,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ZOCAL",
        descripcion: "Zócalo MDF 7cm (ml = m²×0.4)",
        unidad: "ml",
        cantidad: 0.4,
        precio_clp: 2_800,
        tipo: "MAT",
      },
      {
        codigo: "MO-PF-01",
        descripcion: "Operario instalación piso flotante",
        unidad: "hh",
        cantidad: 0.4,
        precio_clp: MO.OPERARIO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "2.3.1",
    capitulo: "Terminaciones",
    subcapitulo: "Revestimientos de Muro",
    descripcion:
      "Cerámica muro 20×30cm en baños y cocinas, inc. adhesivo y fragua",
    unidad: "m2",
    precio_unitario_clp: 35_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-CERM",
        descripcion: "Cerámica muro 20×30 (merma 12%)",
        unidad: "m2",
        cantidad: 1.12,
        precio_clp: MAT.CERAMICA_MURO_20X30,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ADHER",
        descripcion: "Adhesivo cerámico (3.5 kg/m²)",
        unidad: "kg",
        cantidad: 3.7,
        precio_clp: MAT.ADHESIVO_CERAMICA,
        tipo: "MAT",
      },
      {
        codigo: "MAT-FRAGUA",
        descripcion: "Fragua cerámica",
        unidad: "kg",
        cantidad: 0.4,
        precio_clp: MAT.FRAGUA_CERAMICA,
        tipo: "MAT",
      },
      {
        codigo: "MO-CER-MUR",
        descripcion: "Maestro ceramiquero muro",
        unidad: "hh",
        cantidad: 0.8,
        precio_clp: MO.CERAMIQUERO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "2.3.2",
    capitulo: "Terminaciones",
    subcapitulo: "Revestimientos de Muro",
    descripcion: "Estuco proyectado exterior (capa fina monocapa, e=10mm)",
    unidad: "m2",
    precio_unitario_clp: 18_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-ESTUC",
        descripcion: "Estuco monocapa (8 kg/m²)",
        unidad: "kg",
        cantidad: 8.4,
        precio_clp: 420,
        tipo: "MAT",
      },
      {
        codigo: "MAT-MALLA-F",
        descripcion: "Malla fibra vidrio 145g",
        unidad: "m2",
        cantidad: 1.1,
        precio_clp: 1_800,
        tipo: "MAT",
      },
      {
        codigo: "MO-EST-01",
        descripcion: "Maestro estuquero + ayudante",
        unidad: "hh",
        cantidad: 0.5,
        precio_clp: (MO.ALBAÑIL + MO.AYUDANTE) / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "2.3.3",
    capitulo: "Terminaciones",
    subcapitulo: "Pinturas",
    descripcion: "Pintura látex interior 2 manos, inc. estucado previo",
    unidad: "m2",
    precio_unitario_clp: 9_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-EMPA",
        descripcion: "Empaste muro (0.8 kg/m²)",
        unidad: "kg",
        cantidad: 0.85,
        precio_clp: 1_200,
        tipo: "MAT",
      },
      {
        codigo: "MAT-PINLAT",
        descripcion: "Pintura látex A1 (2 manos: 0.3L/m² c/u)",
        unidad: "L",
        cantidad: 0.65,
        precio_clp: 4_200,
        tipo: "MAT",
      },
      {
        codigo: "MO-PINT-01",
        descripcion: "Maestro pintor",
        unidad: "hh",
        cantidad: 0.3,
        precio_clp: MO.PINTOR / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "2.3.4",
    capitulo: "Terminaciones",
    subcapitulo: "Pinturas",
    descripcion:
      "Pintura esmalte exterior 2 manos + fondo anticorrosivo en estructura metálica",
    unidad: "m2",
    precio_unitario_clp: 14_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-ANTICOR",
        descripcion: "Fondo anticorrosivo (1 mano: 0.15L/m²)",
        unidad: "L",
        cantidad: 0.16,
        precio_clp: 8_500,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ESMAL",
        descripcion: "Esmalte exterior (2 manos: 0.1L/m² c/u)",
        unidad: "L",
        cantidad: 0.22,
        precio_clp: 9_200,
        tipo: "MAT",
      },
      {
        codigo: "MO-PINT-02",
        descripcion: "Maestro pintor estructura metálica",
        unidad: "hh",
        cantidad: 0.45,
        precio_clp: MO.PINTOR / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "2.4.1",
    capitulo: "Terminaciones",
    subcapitulo: "Cielos",
    descripcion:
      "Cielo yeso cartón suspendido en estructura Metalcon, empastado y pintado",
    unidad: "m2",
    precio_unitario_clp: 42_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-YC15",
        descripcion: "Plancha yeso cartón 15mm",
        unidad: "m2",
        cantidad: 1.05,
        precio_clp: MAT.PLACA_YESO_15MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-PC70S",
        descripcion: "Perfil C 70mm montante suspensión",
        unidad: "ml",
        cantidad: 2.5,
        precio_clp: MAT.PERFIL_C_70MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-VARILLA",
        descripcion: "Varilla roscada + cuelgue",
        unidad: "un",
        cantidad: 0.6,
        precio_clp: 1_200,
        tipo: "MAT",
      },
      {
        codigo: "MAT-EMPA",
        descripcion: "Empaste + cinta",
        unidad: "kg",
        cantidad: 0.6,
        precio_clp: 1_200,
        tipo: "MAT",
      },
      {
        codigo: "MO-CIEL-01",
        descripcion: "Maestro metalcon + ayudante cielo",
        unidad: "hh",
        cantidad: 1.0,
        precio_clp: (MO.CARPINTERO + MO.AYUDANTE) / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "2.5.1",
    capitulo: "Terminaciones",
    subcapitulo: "Carpintería y Metalería",
    descripcion:
      "Puerta interior MDF lisa 0.80×2.10m, inc. marcos, bisagras y pomo",
    unidad: "un",
    precio_unitario_clp: 148_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-PMDF",
        descripcion: "Puerta MDF lisa + marco",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.PUERTA_MDF_LISA,
        tipo: "MAT",
      },
      {
        codigo: "MAT-BISA",
        descripcion: "Bisagras laton par (x3)",
        unidad: "par",
        cantidad: 3,
        precio_clp: MAT.BISAGRA_LATON,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CERR",
        descripcion: "Cerradura pomo interior",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.CERRADURA_POMO,
        tipo: "MAT",
      },
      {
        codigo: "MO-CARP-01",
        descripcion: "Maestro carpintero instalación",
        unidad: "hh",
        cantidad: 2.5,
        precio_clp: MO.CARPINTERO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "2.5.2",
    capitulo: "Terminaciones",
    subcapitulo: "Carpintería y Metalería",
    descripcion:
      "Ventana PVC corredera DVH 1.50×1.20m, inc. instalación y sello",
    unidad: "un",
    precio_unitario_clp: 280_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-VPVC",
        descripcion: "Ventana PVC corredera DVH 1.5×1.2m (1.8m²)",
        unidad: "m2",
        cantidad: 1.8,
        precio_clp: MAT.VENTANA_PVC_CORR,
        tipo: "MAT",
      },
      {
        codigo: "MAT-SELL",
        descripcion: "Sello poliuretano + burletes",
        unidad: "Gl",
        cantidad: 1,
        precio_clp: 5_500,
        tipo: "MAT",
      },
      {
        codigo: "MO-VENT-01",
        descripcion: "Maestro carpintero instalación ventana",
        unidad: "hh",
        cantidad: 3,
        precio_clp: MO.CARPINTERO / 8,
        tipo: "MO",
      },
    ],
  },

  // ─── CAPÍTULO 3: INSTALACIONES ─────────────────────────────────────────────

  {
    codigo: "3.1.1",
    capitulo: "Instalaciones",
    subcapitulo: "Instalaciones Eléctricas",
    descripcion:
      "Tablero eléctrico embutir 12 circuitos, inc. disyuntores y diferencial",
    unidad: "un",
    precio_unitario_clp: 185_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-TAB12",
        descripcion: "Tablero embutir 12 circuitos",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.TABLERO_12CIR,
        tipo: "MAT",
      },
      {
        codigo: "MAT-DISJ",
        descripcion: "Disyuntor termomagnetico 16A (x12)",
        unidad: "un",
        cantidad: 12,
        precio_clp: MAT.DISYUNTOR_16A,
        tipo: "MAT",
      },
      {
        codigo: "MAT-DIFER",
        descripcion: "Diferencial 25A 30mA (x2)",
        unidad: "un",
        cantidad: 2,
        precio_clp: 28_000,
        tipo: "MAT",
      },
      {
        codigo: "MO-ELEC-01",
        descripcion: "Maestro electricista instalación tablero",
        unidad: "hh",
        cantidad: 4,
        precio_clp: MO.ELECTRICISTA / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "3.1.2",
    capitulo: "Instalaciones",
    subcapitulo: "Instalaciones Eléctricas",
    descripcion: "Circuito eléctrico 10 puntos enchufe 2.5mm² en conduit 20mm",
    unidad: "un",
    precio_unitario_clp: 125_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-CAB25",
        descripcion: "Cable 2.5mm² THHN (20m/punto × 10)",
        unidad: "m",
        cantidad: 25,
        precio_clp: MAT.CABLE_2_5MM2,
        tipo: "MAT",
      },
      {
        codigo: "MAT-COND20",
        descripcion: "Conduit PVC 20mm (15m/punto × 10)",
        unidad: "m",
        cantidad: 22,
        precio_clp: MAT.TUBO_CONDUIT_20MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ENCH",
        descripcion: "Enchufe doble NEMA (x10 puntos)",
        unidad: "un",
        cantidad: 10,
        precio_clp: MAT.ENCHUFE_DOBLE,
        tipo: "MAT",
      },
      {
        codigo: "MO-ELEC-02",
        descripcion: "Maestro electricista + ayudante",
        unidad: "hh",
        cantidad: 8,
        precio_clp: (MO.ELECTRICISTA + MO.AYUDANTE) / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "3.1.3",
    capitulo: "Instalaciones",
    subcapitulo: "Instalaciones Eléctricas",
    descripcion:
      "Punto enchufe doble con caja embutida y conduit 20mm (unitario)",
    unidad: "un",
    precio_unitario_clp: 14_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-CAB25",
        descripcion: "Cable 2.5mm² (4m vuelta + ida)",
        unidad: "m",
        cantidad: 4.5,
        precio_clp: MAT.CABLE_2_5MM2,
        tipo: "MAT",
      },
      {
        codigo: "MAT-COND20",
        descripcion: "Conduit PVC 20mm",
        unidad: "m",
        cantidad: 2.5,
        precio_clp: MAT.TUBO_CONDUIT_20MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ENCH",
        descripcion: "Enchufe doble NEMA 5-15R",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.ENCHUFE_DOBLE,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CAJA",
        descripcion: "Caja embutida PVC",
        unidad: "un",
        cantidad: 1,
        precio_clp: 850,
        tipo: "MAT",
      },
      {
        codigo: "MO-ELEC-PT",
        descripcion: "Maestro electricista (x punto)",
        unidad: "hh",
        cantidad: 0.75,
        precio_clp: MO.ELECTRICISTA / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "3.2.1",
    capitulo: "Instalaciones",
    subcapitulo: "Instalaciones Sanitarias AP",
    descripcion: "Red agua fría PVC presión 20mm, empotrada, inc. accesorios",
    unidad: "ml",
    precio_unitario_clp: 8_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-PVC20",
        descripcion: "Tubo PVC presión 20mm",
        unidad: "m",
        cantidad: 1.05,
        precio_clp: MAT.TUBO_PVC_20MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ACC20",
        descripcion: "Accesorios PVC 20mm (10% del tubo)",
        unidad: "Gl",
        cantidad: 0.1,
        precio_clp: 3_200,
        tipo: "MAT",
      },
      {
        codigo: "MO-GASF-01",
        descripcion: "Maestro gasfíter",
        unidad: "hh",
        cantidad: 0.15,
        precio_clp: MO.GASFITER / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "3.2.2",
    capitulo: "Instalaciones",
    subcapitulo: "Instalaciones Sanitarias AP",
    descripcion: "Punto de agua fría (empalme, válvula y conector a artefacto)",
    unidad: "un",
    precio_unitario_clp: 28_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-LLP",
        descripcion: 'Llave de paso 1/2" esfera',
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.LLAVE_PASO_20MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-RACC",
        descripcion: "Rácor + conector flexible",
        unidad: "un",
        cantidad: 1,
        precio_clp: 3_500,
        tipo: "MAT",
      },
      {
        codigo: "MAT-PVC20",
        descripcion: "Tubo PVC 20mm ramal",
        unidad: "m",
        cantidad: 1.5,
        precio_clp: MAT.TUBO_PVC_20MM,
        tipo: "MAT",
      },
      {
        codigo: "MO-GASF-PT",
        descripcion: "Maestro gasfíter (x punto)",
        unidad: "hh",
        cantidad: 1.2,
        precio_clp: MO.GASFITER / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "3.3.1",
    capitulo: "Instalaciones",
    subcapitulo: "Instalaciones Alcantarillado",
    descripcion:
      "Red alcantarillado PVC 110mm, empotrada en muro o canaleta, inc. accesorios",
    unidad: "ml",
    precio_unitario_clp: 12_800,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-PVC110",
        descripcion: "Tubo PVC alcant. 110mm",
        unidad: "m",
        cantidad: 1.05,
        precio_clp: MAT.TUBO_PVC_110MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ACC110",
        descripcion: "Accesorios PVC 110mm (codos, tee)",
        unidad: "Gl",
        cantidad: 0.15,
        precio_clp: 8_500,
        tipo: "MAT",
      },
      {
        codigo: "MO-GASF-02",
        descripcion: "Maestro gasfíter alcantarillado",
        unidad: "hh",
        cantidad: 0.2,
        precio_clp: MO.GASFITER / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "3.3.2",
    capitulo: "Instalaciones",
    subcapitulo: "Instalaciones Alcantarillado",
    descripcion: "Punto desagüe WC (bajada 110mm + ramal 110mm + sifón)",
    unidad: "un",
    precio_unitario_clp: 58_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-PVC110",
        descripcion: "Tubo PVC 110mm (4m aprox)",
        unidad: "m",
        cantidad: 4,
        precio_clp: MAT.TUBO_PVC_110MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-SIFON",
        descripcion: "Sifón PVC 110mm",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.SIFON_110MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-UN110",
        descripcion: "Uniones y codos 110mm",
        unidad: "un",
        cantidad: 4,
        precio_clp: MAT.UNION_PVC_110MM,
        tipo: "MAT",
      },
      {
        codigo: "MO-GASF-WC",
        descripcion: "Maestro gasfíter punto WC",
        unidad: "hh",
        cantidad: 2,
        precio_clp: MO.GASFITER / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "3.3.3",
    capitulo: "Instalaciones",
    subcapitulo: "Instalaciones Alcantarillado",
    descripcion: "Cámara de inspección PVC 500mm, tapa ciega, inc. relleno",
    unidad: "un",
    precio_unitario_clp: 185_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-CAM500",
        descripcion: "Cámara PVC 500mm prefabricada",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.CAMARA_INSPECCION_500,
        tipo: "MAT",
      },
      {
        codigo: "MAT-H20",
        descripcion: "Hormigón H20 base de asiento",
        unidad: "m3",
        cantidad: 0.08,
        precio_clp: MAT.HORMIGON_H20,
        tipo: "MAT",
      },
      {
        codigo: "MO-GASF-CAM",
        descripcion: "Maestro gasfíter + jornalero",
        unidad: "hh",
        cantidad: 4,
        precio_clp: (MO.GASFITER + MO.JORNALERO) / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "3.4.1",
    capitulo: "Instalaciones",
    subcapitulo: "Instalaciones Gas",
    descripcion:
      "Red gas cobre 15mm empotrada o a la vista, inc. accesorios soldados",
    unidad: "ml",
    precio_unitario_clp: 22_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-CU15",
        descripcion: 'Tubo cobre 15mm (5/8")',
        unidad: "m",
        cantidad: 1.05,
        precio_clp: MAT.TUBO_COBRE_15MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CODO15",
        descripcion: "Codo cobre 15mm (30% codos/ml)",
        unidad: "un",
        cantidad: 0.3,
        precio_clp: MAT.CODO_COBRE_15MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-SOLD",
        descripcion: "Soldadura plata + flux",
        unidad: "Gl",
        cantidad: 0.05,
        precio_clp: 4_500,
        tipo: "MAT",
      },
      {
        codigo: "MO-GASF-GAS",
        descripcion: "Maestro gasfíter instalador gas",
        unidad: "hh",
        cantidad: 0.4,
        precio_clp: MO.GASFITER / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "3.4.2",
    capitulo: "Instalaciones",
    subcapitulo: "Instalaciones Gas",
    descripcion:
      "Punto gas cocina (llave + conector flexible + prueba estanqueidad)",
    unidad: "un",
    precio_unitario_clp: 42_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-LGS",
        descripcion: 'Llave esfera cobre gas 1/2"',
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.LLAVE_GAS_15MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-FLEX",
        descripcion: "Conector flexible gas 50cm",
        unidad: "un",
        cantidad: 1,
        precio_clp: 8_500,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CU15",
        descripcion: "Ramal cobre 15mm (1m aprox)",
        unidad: "m",
        cantidad: 1,
        precio_clp: MAT.TUBO_COBRE_15MM,
        tipo: "MAT",
      },
      {
        codigo: "MO-GASF-PG",
        descripcion: "Maestro gasfíter punto gas",
        unidad: "hh",
        cantidad: 2,
        precio_clp: MO.GASFITER / 8,
        tipo: "MO",
      },
    ],
  },

  // ─── CAPÍTULO 4: OBRAS COMPLEMENTARIAS ────────────────────────────────────

  {
    codigo: "4.1.1",
    capitulo: "Obras Complementarias",
    subcapitulo: "Pavimentos Exteriores",
    descripcion: "Pavimento hormigón H25 e=10cm c/malla C-139, bruñado",
    unidad: "m2",
    precio_unitario_clp: 32_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-H25",
        descripcion: "Hormigón H25 planta",
        unidad: "m3",
        cantidad: 0.105,
        precio_clp: MAT.HORMIGON_H25,
        tipo: "MAT",
      },
      {
        codigo: "MAT-MALLA",
        descripcion: "Malla ACMA C-139",
        unidad: "m2",
        cantidad: 1.1,
        precio_clp: MAT.MALLA_ACMA_C139,
        tipo: "MAT",
      },
      {
        codigo: "MAT-PE",
        descripcion: "Polietileno 200mc base",
        unidad: "m2",
        cantidad: 1.05,
        precio_clp: MAT.POLIETILENO_200MC,
        tipo: "MAT",
      },
      {
        codigo: "MO-PAV-01",
        descripcion: "Maestro + 2 jornaleros pavimento",
        unidad: "hh",
        cantidad: 0.5,
        precio_clp: (MO.MAESTRO + 2 * MO.JORNALERO) / 8,
        tipo: "MO",
      },
      {
        codigo: "EQP-VIB-01",
        descripcion: "Vibrador / helicóptero",
        unidad: "h",
        cantidad: 0.04,
        precio_clp: EQP.VIBRADOR / 8,
        tipo: "EQP",
      },
    ],
  },

  {
    codigo: "4.1.2",
    capitulo: "Obras Complementarias",
    subcapitulo: "Pavimentos Exteriores",
    descripcion:
      "Adoquín hormigón gris 20×10×6cm puesto y compactado c/arena de asiento",
    unidad: "m2",
    precio_unitario_clp: 28_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-ADQ",
        descripcion: "Adoquín hormigón (merma 5%)",
        unidad: "m2",
        cantidad: 1.05,
        precio_clp: MAT.ADOQUIN_20X10X6,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ARENA",
        descripcion: "Arena de asiento 3cm",
        unidad: "m3",
        cantidad: 0.035,
        precio_clp: MAT.ARENA_LAVADA,
        tipo: "MAT",
      },
      {
        codigo: "MAT-BG-01",
        descripcion: "Base granular 10cm compactada",
        unidad: "m3",
        cantidad: 0.11,
        precio_clp: MAT.BASE_GRANULAR,
        tipo: "MAT",
      },
      {
        codigo: "MO-ADQ-01",
        descripcion: "Maestro adoquinero + jornalero",
        unidad: "hh",
        cantidad: 0.7,
        precio_clp: (MO.ALBAÑIL + MO.JORNALERO) / 8,
        tipo: "MO",
      },
      {
        codigo: "EQP-COMP-P",
        descripcion: "Placa compactadora",
        unidad: "h",
        cantidad: 0.1,
        precio_clp: EQP.COMPACTADOR_PLACA / 8,
        tipo: "EQP",
      },
    ],
  },

  {
    codigo: "4.2.1",
    capitulo: "Obras Complementarias",
    subcapitulo: "Jardín y Paisajismo",
    descripcion:
      "Prado siembra semilla kikuyo, inc. tierra vegetal 10cm y fertilizante",
    unidad: "m2",
    precio_unitario_clp: 8_200,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-TV",
        descripcion: "Tierra vegetal 10cm",
        unidad: "m3",
        cantidad: 0.11,
        precio_clp: MAT.TIERRA_VEGETAL,
        tipo: "MAT",
      },
      {
        codigo: "MAT-SEM",
        descripcion: "Semilla kikuyo + mulch (50g/m²)",
        unidad: "kg",
        cantidad: 0.055,
        precio_clp: 12_000,
        tipo: "MAT",
      },
      {
        codigo: "MAT-FERT",
        descripcion: "Fertilizante NPK arranque",
        unidad: "kg",
        cantidad: 0.05,
        precio_clp: 3_800,
        tipo: "MAT",
      },
      {
        codigo: "MO-JARD-01",
        descripcion: "Jornalero siembra",
        unidad: "hh",
        cantidad: 0.2,
        precio_clp: MO.JORNALERO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "4.3.1",
    capitulo: "Obras Complementarias",
    subcapitulo: "Cercos y Muros Perimetrales",
    descripcion:
      "Cierre perimetral malla anudada 1.5m en postes metalcon cada 2.5m",
    unidad: "ml",
    precio_unitario_clp: 35_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-MALLA-A",
        descripcion: "Malla anudada galv. 1.5m (ml)",
        unidad: "m2",
        cantidad: 1.5,
        precio_clp: 4_200,
        tipo: "MAT",
      },
      {
        codigo: "MAT-POSTE",
        descripcion: "Poste metalcon 50×50mm, c/2.5ml",
        unidad: "un",
        cantidad: 0.4,
        precio_clp: 18_500,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CONC",
        descripcion: "Hormigón base poste (0.04m³ c/u)",
        unidad: "m3",
        cantidad: 0.016,
        precio_clp: MAT.HORMIGON_H20,
        tipo: "MAT",
      },
      {
        codigo: "MO-CIERRE-01",
        descripcion: "Maestro + jornalero cierre",
        unidad: "hh",
        cantidad: 0.5,
        precio_clp: (MO.OPERARIO + MO.JORNALERO) / 8,
        tipo: "MO",
      },
    ],
  },
  // ─── CAPÍTULO 0: OBRAS PREVIAS — adicionales ──────────────────────────────

  {
    codigo: "0.2.5",
    capitulo: "Obras Previas",
    subcapitulo: "Movimiento de Tierras",
    descripcion:
      "Descapote y retiro tierra vegetal e=15cm con cargador frontal",
    unidad: "m2",
    precio_unitario_clp: 4_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "EQP-CF-01",
        descripcion: "Cargador frontal mini (con operador)",
        unidad: "h",
        cantidad: 0.012,
        precio_clp: EQP.CARGADOR_FRONTAL / 8,
        tipo: "EQP",
      },
      {
        codigo: "EQP-CAM-02",
        descripcion: "Camión tolva retiro tierra",
        unidad: "h",
        cantidad: 0.02,
        precio_clp: EQP.CAMION_TOLVA / 8,
        tipo: "EQP",
      },
      {
        codigo: "MO-JORN-DES",
        descripcion: "Jornalero guía descapote",
        unidad: "hh",
        cantidad: 0.1,
        precio_clp: MO.JORNALERO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "0.3.1",
    capitulo: "Obras Previas",
    subcapitulo: "Demoliciones y Retiros",
    descripcion:
      "Demolición muro ladrillo con compresor + retiro a borde predio",
    unidad: "m2",
    precio_unitario_clp: 12_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "EQP-COMP-DEM",
        descripcion: "Compresor + martillo neumático",
        unidad: "h",
        cantidad: 0.2,
        precio_clp: EQP.COMPRESOR / 8,
        tipo: "EQP",
      },
      {
        codigo: "MO-ALB-DEM",
        descripcion: "Maestro albañil demolición",
        unidad: "hh",
        cantidad: 0.6,
        precio_clp: MO.ALBAÑIL / 8,
        tipo: "MO",
      },
      {
        codigo: "MO-JORN-DEM",
        descripcion: "Jornalero retiro escombros",
        unidad: "hh",
        cantidad: 0.8,
        precio_clp: MO.JORNALERO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "0.3.2",
    capitulo: "Obras Previas",
    subcapitulo: "Demoliciones y Retiros",
    descripcion: "Demolición pavimento hormigón e<15cm con compresor + retiro",
    unidad: "m2",
    precio_unitario_clp: 18_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "EQP-COMP-PAV",
        descripcion: "Compresor + kango 1500W",
        unidad: "h",
        cantidad: 0.3,
        precio_clp: EQP.COMPRESOR / 8,
        tipo: "EQP",
      },
      {
        codigo: "EQP-CAM-PAV",
        descripcion: "Camión tolva retiro escombros",
        unidad: "h",
        cantidad: 0.05,
        precio_clp: EQP.CAMION_TOLVA / 8,
        tipo: "EQP",
      },
      {
        codigo: "MO-JORN-PAV",
        descripcion: "Jornalero x 2 demolición pavimento",
        unidad: "hh",
        cantidad: 1.0,
        precio_clp: (2 * MO.JORNALERO) / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "0.3.3",
    capitulo: "Obras Previas",
    subcapitulo: "Demoliciones y Retiros",
    descripcion:
      "Acarreo horizontal de escombros en carretilla hasta 50m dentro de obra",
    unidad: "m3",
    precio_unitario_clp: 8_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MO-JORN-ACA",
        descripcion: "Jornalero acarreo manual",
        unidad: "hh",
        cantidad: 1.5,
        precio_clp: MO.JORNALERO / 8,
        tipo: "MO",
      },
      {
        codigo: "MAT-CAR-01",
        descripcion: "Carretilla (amortización)",
        unidad: "Gl",
        cantidad: 0.02,
        precio_clp: 35_000,
        tipo: "MAT",
      },
    ],
  },

  // ─── CAPÍTULO 1: OBRA GRUESA — adicionales ────────────────────────────────

  {
    codigo: "1.3.4",
    capitulo: "Obra Gruesa",
    subcapitulo: "Hormigones Estructurales",
    descripcion:
      "Viga hormigón armado H30 (sección variable, con moldaje fenólico)",
    unidad: "m3",
    precio_unitario_clp: 480_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-H30-V",
        descripcion: "Hormigón H30 planta",
        unidad: "m3",
        cantidad: 1.05,
        precio_clp: MAT.HORMIGON_H30,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ACE-V",
        descripcion: "Acero A63-42H Ø10–20mm",
        unidad: "kg",
        cantidad: 150,
        precio_clp: MAT.ACERO_A63_42H,
        tipo: "MAT",
      },
      {
        codigo: "MAT-AL18-V",
        descripcion: "Alambre negro N°18 amarre",
        unidad: "kg",
        cantidad: 0.9,
        precio_clp: MAT.ALAMBRE_NEGRO_18,
        tipo: "MAT",
      },
      {
        codigo: "MAT-FEN-V",
        descripcion: "Fenólico 18mm moldaje viga",
        unidad: "m2",
        cantidad: 8,
        precio_clp: MAT.FENOLICO_18MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-P2X4-V",
        descripcion: "Pino 2×4 puntales/arriostres",
        unidad: "ml",
        cantidad: 6,
        precio_clp: MAT.PINO_SECO_2X4,
        tipo: "MAT",
      },
      {
        codigo: "MO-VIGA-01",
        descripcion: "Maestro + 2 operarios vaciado viga",
        unidad: "hh",
        cantidad: 8,
        precio_clp: (MO.MAESTRO + 2 * MO.OPERARIO) / 8,
        tipo: "MO",
      },
      {
        codigo: "EQP-VIB-V",
        descripcion: "Vibrador inmersión",
        unidad: "h",
        cantidad: 0.5,
        precio_clp: EQP.VIBRADOR / 8,
        tipo: "EQP",
      },
    ],
  },

  {
    codigo: "1.3.5",
    capitulo: "Obra Gruesa",
    subcapitulo: "Hormigones Estructurales",
    descripcion:
      "Escalera hormigón armado H25 (contrahuellas y rellano, con moldaje)",
    unidad: "m3",
    precio_unitario_clp: 580_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-H25-ESC",
        descripcion: "Hormigón H25 planta",
        unidad: "m3",
        cantidad: 1.05,
        precio_clp: MAT.HORMIGON_H25,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ACE-ESC",
        descripcion: "Acero A63-42H Ø10–12mm",
        unidad: "kg",
        cantidad: 120,
        precio_clp: MAT.ACERO_A63_42H,
        tipo: "MAT",
      },
      {
        codigo: "MAT-FEN-ESC",
        descripcion: "Fenólico 18mm moldaje escalonado",
        unidad: "m2",
        cantidad: 10,
        precio_clp: MAT.FENOLICO_18MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-P2X4-E",
        descripcion: "Pino 2×4 puntales",
        unidad: "ml",
        cantidad: 8,
        precio_clp: MAT.PINO_SECO_2X4,
        tipo: "MAT",
      },
      {
        codigo: "MO-ESC-01",
        descripcion: "Maestro carpintero + 2 operarios",
        unidad: "hh",
        cantidad: 12,
        precio_clp: (MO.CARPINTERO + 2 * MO.OPERARIO) / 8,
        tipo: "MO",
      },
      {
        codigo: "EQP-VIB-E",
        descripcion: "Vibrador inmersión",
        unidad: "h",
        cantidad: 0.4,
        precio_clp: EQP.VIBRADOR / 8,
        tipo: "EQP",
      },
    ],
  },

  {
    codigo: "1.4.3",
    capitulo: "Obra Gruesa",
    subcapitulo: "Albañilería",
    descripcion:
      "Muro ladrillo arquitectónico cara vista 14cm, mortero blanco 1:3",
    unidad: "m2",
    precio_unitario_clp: 95_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-LARQ",
        descripcion: "Ladrillo arquitectónico (68 un/m² + merma)",
        unidad: "un",
        cantidad: 72,
        precio_clp: MAT.LADRILLO_ARQUITECTONICO,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CEM-B",
        descripcion: "Cemento blanco 25kg",
        unidad: "un",
        cantidad: 0.6,
        precio_clp: 6_800,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ARE-F",
        descripcion: "Arena fina lavada",
        unidad: "m3",
        cantidad: 0.055,
        precio_clp: MAT.ARENA_LAVADA,
        tipo: "MAT",
      },
      {
        codigo: "MO-ALB-ARQ",
        descripcion: "Maestro albañil (cara vista requiere +30% tiempo)",
        unidad: "hh",
        cantidad: 1.4,
        precio_clp: MO.ALBAÑIL / 8,
        tipo: "MO",
      },
      {
        codigo: "MO-AYU-ARQ",
        descripcion: "Ayudante",
        unidad: "hh",
        cantidad: 1.4,
        precio_clp: MO.AYUDANTE / 8,
        tipo: "MO",
      },
      {
        codigo: "EQP-AND-ARQ",
        descripcion: "Andamio (m²·día)",
        unidad: "m2d",
        cantidad: 0.5,
        precio_clp: EQP.ANDAMIO_M2,
        tipo: "EQP",
      },
    ],
  },

  {
    codigo: "1.6.3",
    capitulo: "Obra Gruesa",
    subcapitulo: "Techumbre y Cubierta",
    descripcion:
      "Cubierta teja asfáltica sobre OSB 11mm + fieltro 15lb en costaneras",
    unidad: "m2",
    precio_unitario_clp: 42_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-TEJA",
        descripcion: "Teja asfáltica (traslape 15%)",
        unidad: "m2",
        cantidad: 1.15,
        precio_clp: MAT.TEJA_ASFALTICA,
        tipo: "MAT",
      },
      {
        codigo: "MAT-OSB11",
        descripcion: "OSB 11mm (traslape 5%)",
        unidad: "m2",
        cantidad: 1.05,
        precio_clp: MAT.OSB_11MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-FIEL",
        descripcion: "Fieltro asfáltico 15lb",
        unidad: "m2",
        cantidad: 1.1,
        precio_clp: MAT.FIELTRO_15LB,
        tipo: "MAT",
      },
      {
        codigo: "MAT-P2X4T",
        descripcion: "Pino 2×4 costaneras c/80cm (1.3ml/m²)",
        unidad: "ml",
        cantidad: 1.3,
        precio_clp: MAT.PINO_SECO_2X4,
        tipo: "MAT",
      },
      {
        codigo: "MO-HOJA-01",
        descripcion: "Maestro hojalatero/techador",
        unidad: "hh",
        cantidad: 0.45,
        precio_clp: MO.HOJALATERO / 8,
        tipo: "MO",
      },
    ],
  },

  // ─── CAPÍTULO 2: TERMINACIONES — adicionales ──────────────────────────────

  {
    codigo: "2.1.2",
    capitulo: "Terminaciones",
    subcapitulo: "Tabiquería Interior",
    descripcion:
      "Tabique madera pino 2×4 c/60cm + OSB 11mm ambas caras (no estructural)",
    unidad: "m2",
    precio_unitario_clp: 48_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-P2X4T2",
        descripcion: "Pino 2×4 esqueleto (1.7ml/m²)",
        unidad: "ml",
        cantidad: 1.7,
        precio_clp: MAT.PINO_SECO_2X4,
        tipo: "MAT",
      },
      {
        codigo: "MAT-OSB11T",
        descripcion: "OSB 11mm 2 caras (traslape 5%)",
        unidad: "m2",
        cantidad: 2.1,
        precio_clp: MAT.OSB_11MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CLV",
        descripcion: 'Clavos 2.5" + tornillos MDF',
        unidad: "kg",
        cantidad: 0.15,
        precio_clp: 1_200,
        tipo: "MAT",
      },
      {
        codigo: "MO-CARP-TB",
        descripcion: "Maestro carpintero + ayudante",
        unidad: "hh",
        cantidad: 0.9,
        precio_clp: (MO.CARPINTERO + MO.AYUDANTE) / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "2.2.4",
    capitulo: "Terminaciones",
    subcapitulo: "Revestimientos de Piso",
    descripcion: "Piso LVT vinílico click 4mm + underlay 1mm + zócalo MDF",
    unidad: "m2",
    precio_unitario_clp: 26_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-LVT4",
        descripcion: "Piso LVT vinílico 4mm click (merma 8%)",
        unidad: "m2",
        cantidad: 1.08,
        precio_clp: MAT.PISO_VINILICO_LVT,
        tipo: "MAT",
      },
      {
        codigo: "MAT-UNL",
        descripcion: "Underlay foam 1mm",
        unidad: "m2",
        cantidad: 1.05,
        precio_clp: 480,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ZOC-V",
        descripcion: "Zócalo MDF 7cm",
        unidad: "ml",
        cantidad: 0.4,
        precio_clp: 2_200,
        tipo: "MAT",
      },
      {
        codigo: "MO-LVT-01",
        descripcion: "Operario instalación LVT",
        unidad: "hh",
        cantidad: 0.4,
        precio_clp: MO.OPERARIO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "2.2.5",
    capitulo: "Terminaciones",
    subcapitulo: "Revestimientos de Piso",
    descripcion:
      "Baldosa hormigón exterior 40×40cm sobre adhesivo, inc. fragua",
    unidad: "m2",
    precio_unitario_clp: 22_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-BAL40",
        descripcion: "Baldosa hormigón 40×40 (merma 8%)",
        unidad: "m2",
        cantidad: 1.08,
        precio_clp: MAT.BALDOSA_HORM_40X40,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ADH-B",
        descripcion: "Adhesivo cerámico (4.5 kg/m²)",
        unidad: "kg",
        cantidad: 4.7,
        precio_clp: MAT.ADHESIVO_CERAMICA,
        tipo: "MAT",
      },
      {
        codigo: "MAT-FRG-B",
        descripcion: "Fragua gris (0.35 kg/m²)",
        unidad: "kg",
        cantidad: 0.37,
        precio_clp: MAT.FRAGUA_CERAMICA,
        tipo: "MAT",
      },
      {
        codigo: "MO-CER-EXT",
        descripcion: "Maestro ceramiquero exterior",
        unidad: "hh",
        cantidad: 0.7,
        precio_clp: MO.CERAMIQUERO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "2.3.5",
    capitulo: "Terminaciones",
    subcapitulo: "Revestimientos de Muro",
    descripcion: "Enlucido yeso interior e=15mm (sobre ladrillo o bloque)",
    unidad: "m2",
    precio_unitario_clp: 9_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-YESO-I",
        descripcion: "Yeso proyectado (15mm = 15 kg/m²)",
        unidad: "m2",
        cantidad: 1.0,
        precio_clp: MAT.YESO_PROYECTADO,
        tipo: "MAT",
      },
      {
        codigo: "MAT-MLF-E",
        descripcion: "Malla esquinas fibra vidrio",
        unidad: "ml",
        cantidad: 0.3,
        precio_clp: 850,
        tipo: "MAT",
      },
      {
        codigo: "MO-YES-01",
        descripcion: "Maestro yesero + ayudante",
        unidad: "hh",
        cantidad: 0.5,
        precio_clp: (MO.YESERO + MO.AYUDANTE) / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "2.4.2",
    capitulo: "Terminaciones",
    subcapitulo: "Cielos",
    descripcion:
      "Cielo estucado directo yeso proyectado (sobre hormigón/ladrillo)",
    unidad: "m2",
    precio_unitario_clp: 12_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-YESO-C",
        descripcion: "Yeso proyectado e=12mm",
        unidad: "m2",
        cantidad: 1.0,
        precio_clp: MAT.YESO_PROYECTADO,
        tipo: "MAT",
      },
      {
        codigo: "MO-YES-CIEL",
        descripcion: "Maestro yesero cielo (trabajo en altura)",
        unidad: "hh",
        cantidad: 0.65,
        precio_clp: MO.YESERO / 8,
        tipo: "MO",
      },
      {
        codigo: "EQP-AND-C",
        descripcion: "Andamio trabajo en cielo",
        unidad: "m2d",
        cantidad: 0.5,
        precio_clp: EQP.ANDAMIO_M2,
        tipo: "EQP",
      },
    ],
  },

  {
    codigo: "2.6.1",
    capitulo: "Terminaciones",
    subcapitulo: "Artefactos y Accesorios",
    descripcion:
      "Artefacto WC bajo consumo dual flush (6/3L), instalado con mecanismo y anclaje",
    unidad: "un",
    precio_unitario_clp: 165_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-WC",
        descripcion: "WC vitrificado bajo consumo",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.WC_BAJO_CONSUMO,
        tipo: "MAT",
      },
      {
        codigo: "MAT-MECA",
        descripcion: "Mecanismo dual flush completo",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.MECANISMO_WC,
        tipo: "MAT",
      },
      {
        codigo: "MAT-JUNTA",
        descripcion: "Junta de goma + pernos anclaje",
        unidad: "Gl",
        cantidad: 1,
        precio_clp: 3_500,
        tipo: "MAT",
      },
      {
        codigo: "MAT-SILI-W",
        descripcion: "Silicona sanitaria blanca",
        unidad: "Gl",
        cantidad: 1,
        precio_clp: 2_800,
        tipo: "MAT",
      },
      {
        codigo: "MO-GASF-WC2",
        descripcion: "Maestro gasfíter instalación WC",
        unidad: "hh",
        cantidad: 2.5,
        precio_clp: MO.GASFITER / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "2.6.2",
    capitulo: "Terminaciones",
    subcapitulo: "Artefactos y Accesorios",
    descripcion:
      "Artefacto lavamanos 50×40cm + grifería monocomando + desagüe + llaves paso",
    unidad: "un",
    precio_unitario_clp: 145_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-LVM",
        descripcion: "Lavamanos vitrificado 50×40cm",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.LAVAMANOS_50X40,
        tipo: "MAT",
      },
      {
        codigo: "MAT-GRIF",
        descripcion: "Grifería monocomando con desagüe",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.GRIFERIA_MONO,
        tipo: "MAT",
      },
      {
        codigo: "MAT-SIF-L",
        descripcion: "Sifón PVC botella + desagüe",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.SIFON_110MM * 0.5,
        tipo: "MAT",
      },
      {
        codigo: "MAT-LLP-L",
        descripcion: 'Llaves paso 1/2" (par caliente/fría)',
        unidad: "par",
        cantidad: 1,
        precio_clp: MAT.LLAVE_PASO_20MM * 2,
        tipo: "MAT",
      },
      {
        codigo: "MO-GASF-LVM",
        descripcion: "Maestro gasfíter instalación lavamanos",
        unidad: "hh",
        cantidad: 2,
        precio_clp: MO.GASFITER / 8,
        tipo: "MO",
      },
    ],
  },

  // ─── CAPÍTULO 3: INSTALACIONES — adicionales ──────────────────────────────

  {
    codigo: "3.1.4",
    capitulo: "Instalaciones",
    subcapitulo: "Instalaciones Eléctricas",
    descripcion:
      "Punto luz completo: interruptor simple + luminaria LED dicroico 7W, embutido",
    unidad: "un",
    precio_unitario_clp: 28_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-INT-S",
        descripcion: "Interruptor simple Bticino/ABB",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.INTERRUPTOR_SIMPLE,
        tipo: "MAT",
      },
      {
        codigo: "MAT-LED-7W",
        descripcion: "Luminaria LED dicroico 7W",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.LUZ_LED_EMPOTR,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CAB-L",
        descripcion: "Cable 2.5mm² fase+neutro+tierra (5m)",
        unidad: "m",
        cantidad: 5,
        precio_clp: MAT.CABLE_2_5MM2,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CND-L",
        descripcion: "Conduit PVC 20mm (3m aprox)",
        unidad: "m",
        cantidad: 3,
        precio_clp: MAT.TUBO_CONDUIT_20MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CJB-L",
        descripcion: "Caja octogonal embutida",
        unidad: "un",
        cantidad: 1,
        precio_clp: 1_200,
        tipo: "MAT",
      },
      {
        codigo: "MO-ELEC-LUZ",
        descripcion: "Maestro electricista punto luz",
        unidad: "hh",
        cantidad: 1.0,
        precio_clp: MO.ELECTRICISTA / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "3.2.3",
    capitulo: "Instalaciones",
    subcapitulo: "Instalaciones Sanitarias AP/AC",
    descripcion:
      "Red agua caliente PEX 16mm empotrada en muro, inc. accesorios",
    unidad: "ml",
    precio_unitario_clp: 9_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-PEX16",
        descripcion: "Tubo PEX 16mm AC (traslape 5%)",
        unidad: "m",
        cantidad: 1.05,
        precio_clp: MAT.TUBO_PEX_16MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ACC-PEX",
        descripcion: "Accesorios PEX 16mm (codos, tee)",
        unidad: "Gl",
        cantidad: 0.12,
        precio_clp: 4_200,
        tipo: "MAT",
      },
      {
        codigo: "MO-GASF-PEX",
        descripcion: "Maestro gasfíter red AC",
        unidad: "hh",
        cantidad: 0.2,
        precio_clp: MO.GASFITER / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "3.2.4",
    capitulo: "Instalaciones",
    subcapitulo: "Instalaciones Sanitarias AP/AC",
    descripcion:
      "Calefont mural gas 12L/min instalado (inc. tubo evacuación y conexión gas)",
    unidad: "un",
    precio_unitario_clp: 260_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-CALF",
        descripcion: "Calefont mural 12L/min gas natural",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.CALEFONT_MURAL_12L,
        tipo: "MAT",
      },
      {
        codigo: "MAT-TUBO-E",
        descripcion: "Tubo evacuación humos inox 80mm (2m)",
        unidad: "m",
        cantidad: 2,
        precio_clp: 6_500,
        tipo: "MAT",
      },
      {
        codigo: "MAT-FLEX-G",
        descripcion: 'Flexible gas 60cm 1/2"',
        unidad: "un",
        cantidad: 1,
        precio_clp: 8_500,
        tipo: "MAT",
      },
      {
        codigo: "MO-GASF-CF",
        descripcion: "Maestro gasfíter instalación calefont",
        unidad: "hh",
        cantidad: 4,
        precio_clp: MO.GASFITER / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "3.3.4",
    capitulo: "Instalaciones",
    subcapitulo: "Instalaciones Alcantarillado",
    descripcion:
      "Red alcantarillado PVC 75mm empotrada o a la vista, inc. accesorios",
    unidad: "ml",
    precio_unitario_clp: 9_800,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-PVC75",
        descripcion: "Tubo PVC alcant. 75mm (traslape 5%)",
        unidad: "m",
        cantidad: 1.05,
        precio_clp: MAT.TUBO_PVC_75MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ACC75",
        descripcion: "Accesorios PVC 75mm (codos, yee)",
        unidad: "Gl",
        cantidad: 0.12,
        precio_clp: 5_500,
        tipo: "MAT",
      },
      {
        codigo: "MO-GASF-75",
        descripcion: "Maestro gasfíter red 75mm",
        unidad: "hh",
        cantidad: 0.15,
        precio_clp: MO.GASFITER / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "3.5.1",
    capitulo: "Instalaciones",
    subcapitulo: "Climatización y Ventilación",
    descripcion:
      "Equipo split A/C 9000 BTU inverter instalado (evap + cond + line-set 5m)",
    unidad: "un",
    precio_unitario_clp: 580_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-SPLIT",
        descripcion: "Mini split 9000 BTU inverter (evap+cond)",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.SPLIT_9000BTU,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CU14",
        descripcion: 'Tubo cobre 1/4" frigorígena (5m)',
        unidad: "m",
        cantidad: 5,
        precio_clp: MAT.TUBO_COBRE_6MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CU38",
        descripcion: 'Tubo cobre 3/8" frigorígena (5m)',
        unidad: "m",
        cantidad: 5,
        precio_clp: MAT.TUBO_COBRE_9MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CAB-SP",
        descripcion: "Cable control 5×1.5mm² (5m)",
        unidad: "m",
        cantidad: 5,
        precio_clp: 1_800,
        tipo: "MAT",
      },
      {
        codigo: "MO-MECL-01",
        descripcion: "Mecánico climatización + electricista",
        unidad: "hh",
        cantidad: 6,
        precio_clp: (MO.MECANICO_CLIMA + MO.ELECTRICISTA) / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "3.6.1",
    capitulo: "Instalaciones",
    subcapitulo: "Telecomunicaciones y Redes",
    descripcion:
      "Punto red ethernet Cat6 con toma RJ45 embutida y conduit 20mm",
    unidad: "un",
    precio_unitario_clp: 38_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-UTP6",
        descripcion: "Cable UTP Cat6 (15m aprox + margen)",
        unidad: "m",
        cantidad: 17,
        precio_clp: MAT.CABLE_UTP_CAT6,
        tipo: "MAT",
      },
      {
        codigo: "MAT-RJ45",
        descripcion: "Toma RJ45 Cat6 embutida con placa",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.TOMA_RJ45_CAT6,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CND-D",
        descripcion: "Conduit PVC 20mm (8m aprox)",
        unidad: "m",
        cantidad: 8,
        precio_clp: MAT.TUBO_CONDUIT_20MM,
        tipo: "MAT",
      },
      {
        codigo: "MAT-CJB-D",
        descripcion: "Caja embutida profunda PVC",
        unidad: "un",
        cantidad: 1,
        precio_clp: 1_200,
        tipo: "MAT",
      },
      {
        codigo: "MO-ELEC-NET",
        descripcion: "Maestro electricista punto datos",
        unidad: "hh",
        cantidad: 1.5,
        precio_clp: MO.ELECTRICISTA / 8,
        tipo: "MO",
      },
    ],
  },

  // ─── CAPÍTULO 4: OBRAS COMPLEMENTARIAS — adicionales ─────────────────────

  {
    codigo: "4.1.3",
    capitulo: "Obras Complementarias",
    subcapitulo: "Pavimentos Exteriores",
    descripcion:
      "Solera de hormigón armado 15×30cm (vereda / separación pavimentos)",
    unidad: "ml",
    precio_unitario_clp: 8_500,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-H20-S",
        descripcion: "Hormigón H20 (0.0045 m³/ml)",
        unidad: "m3",
        cantidad: 0.0045,
        precio_clp: MAT.HORMIGON_H20,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ACE-S",
        descripcion: "Acero Ø8mm (1 kg/ml)",
        unidad: "kg",
        cantidad: 1.0,
        precio_clp: MAT.ACERO_A63_42H,
        tipo: "MAT",
      },
      {
        codigo: "MAT-FEN-S",
        descripcion: "Fenólico 18mm moldaje (0.06 m²/ml)",
        unidad: "m2",
        cantidad: 0.06,
        precio_clp: MAT.FENOLICO_18MM,
        tipo: "MAT",
      },
      {
        codigo: "MO-SOL-01",
        descripcion: "Maestro albañil + jornalero solera",
        unidad: "hh",
        cantidad: 0.3,
        precio_clp: (MO.ALBAÑIL + MO.JORNALERO) / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "4.2.2",
    capitulo: "Obras Complementarias",
    subcapitulo: "Jardín y Paisajismo",
    descripcion:
      "Plantación árbol nativo chileno (Quillay/Maitén/Peumo) 1m alt, inc. hoyo y abono",
    unidad: "un",
    precio_unitario_clp: 45_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-ARBOL",
        descripcion: "Árbol nativo 1m alt (maceta 10L)",
        unidad: "un",
        cantidad: 1,
        precio_clp: MAT.ARBOL_NATIVO_1M,
        tipo: "MAT",
      },
      {
        codigo: "MAT-TV-A",
        descripcion: "Tierra enriquecida (0.15 m³/árbol)",
        unidad: "m3",
        cantidad: 0.15,
        precio_clp: MAT.TIERRA_VEGETAL,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ABONO",
        descripcion: "Abono orgánico NPK arranque",
        unidad: "kg",
        cantidad: 0.3,
        precio_clp: 3_800,
        tipo: "MAT",
      },
      {
        codigo: "MAT-TUTOR",
        descripcion: "Tutor madera impregnada 1.5m",
        unidad: "un",
        cantidad: 1,
        precio_clp: 2_800,
        tipo: "MAT",
      },
      {
        codigo: "MO-JARD-PL",
        descripcion: "Jornalero plantación (2h/árbol)",
        unidad: "hh",
        cantidad: 2,
        precio_clp: MO.JORNALERO / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "4.3.2",
    capitulo: "Obras Complementarias",
    subcapitulo: "Cercos y Muros Perimetrales",
    descripcion:
      "Reja tubular galvanizada 50×50mm, 1.8m alto, postes cada 2m (pintada)",
    unidad: "ml",
    precio_unitario_clp: 55_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-TUB50",
        descripcion: "Tubo cuadrado galv 50×50mm (4 ml/ml-reja)",
        unidad: "ml",
        cantidad: 4.0,
        precio_clp: MAT.TUBO_CUAD_50X50,
        tipo: "MAT",
      },
      {
        codigo: "MAT-POST-R",
        descripcion: "Poste tubo 60×60mm c/2m (0.5 un/ml)",
        unidad: "un",
        cantidad: 0.5,
        precio_clp: 12_000,
        tipo: "MAT",
      },
      {
        codigo: "MAT-ANTC-R",
        descripcion: "Pintura anticorrosiva + esmalte",
        unidad: "Gl",
        cantidad: 0.15,
        precio_clp: 6_500,
        tipo: "MAT",
      },
      {
        codigo: "MAT-H20-R",
        descripcion: "Hormigón H20 base postes (0.05 m³/poste)",
        unidad: "m3",
        cantidad: 0.025,
        precio_clp: MAT.HORMIGON_H20,
        tipo: "MAT",
      },
      {
        codigo: "MO-SOLD-R",
        descripcion: "Maestro soldador reja",
        unidad: "hh",
        cantidad: 1.5,
        precio_clp: MO.SOLDADOR / 8,
        tipo: "MO",
      },
    ],
  },

  {
    codigo: "4.4.1",
    capitulo: "Obras Complementarias",
    subcapitulo: "Estacionamientos y Vialidad Menor",
    descripcion:
      "Estacionamiento hormigón H25 e=12cm con malla C-335, bruñado y sellado",
    unidad: "m2",
    precio_unitario_clp: 38_000,
    fuente: "ObraPro Biblioteca Nacional 2026",
    recursos: [
      {
        codigo: "MAT-H25-EST",
        descripcion: "Hormigón H25 planta",
        unidad: "m3",
        cantidad: 0.126,
        precio_clp: MAT.HORMIGON_H25,
        tipo: "MAT",
      },
      {
        codigo: "MAT-C335",
        descripcion: "Malla ACMA C-335 refuerzo",
        unidad: "m2",
        cantidad: 1.1,
        precio_clp: MAT.MALLA_ACMA_C335,
        tipo: "MAT",
      },
      {
        codigo: "MAT-PE-EST",
        descripcion: "Polietileno 200mc base",
        unidad: "m2",
        cantidad: 1.05,
        precio_clp: MAT.POLIETILENO_200MC,
        tipo: "MAT",
      },
      {
        codigo: "MAT-SEL",
        descripcion: "Sellador hormigón 1 mano",
        unidad: "m2",
        cantidad: 1.0,
        precio_clp: 2_200,
        tipo: "MAT",
      },
      {
        codigo: "MO-PAV-EST",
        descripcion: "Maestro + 2 jornaleros pavimento",
        unidad: "hh",
        cantidad: 0.6,
        precio_clp: (MO.MAESTRO + 2 * MO.JORNALERO) / 8,
        tipo: "MO",
      },
      {
        codigo: "EQP-VIB-EST",
        descripcion: "Vibrador / helicóptero",
        unidad: "h",
        cantidad: 0.05,
        precio_clp: EQP.VIBRADOR / 8,
        tipo: "EQP",
      },
    ],
  },
];

// ─── RESUMEN ESTADÍSTICO ──────────────────────────────────────────────────────
// Total partidas: 63 (38 base + 25 añadidas Jun 2026 con datos ChileCubica)
// Capítulo 0 Obras Previas:          9 partidas
// Capítulo 1 Obra Gruesa:           15 partidas
// Capítulo 2 Terminaciones:         16 partidas
// Capítulo 3 Instalaciones:         15 partidas
// Capítulo 4 Obras Complementarias:  8 partidas
// Fuente precios: CYPE Chile 2026 + MINVU Resolución 12R/Mar-2026 + Obrahub Jun-2026
// Rendimientos: ChileCubica.com (estructura) actualizados a 2026
// Próxima revisión: Diciembre 2026 (CCI INE)
