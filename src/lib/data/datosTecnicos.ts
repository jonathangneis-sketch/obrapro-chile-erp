/**
 * datosTecnicos.ts — ObraPro Chile
 * ═══════════════════════════════════════════════════════════════════════════
 * Datos de referencia técnica para biblioteca de construcción e ingeniería.
 *
 * Fuentes:
 *   - ChileCubica.com — "Datos, Densidades, Factores, Índices"
 *   - NCh 353:1972 (factores de esponjamiento)
 *   - NCh 430:2008 (propiedades del hormigón)
 *   - Manual de Carreteras MOP Vol. 5 (suelos y áridos)
 *   - ASHRAE 2021 (densidades materiales y conductividad térmica)
 *   - CYPE Generador Precios Chile 2026 (pesos materiales construcción)
 *   - CChC Indicadores Materiales Jun-2026
 */

// ─── Tipos ───────────────────────────────────────────────────────────────────

export interface DensidadMaterial {
  material: string;
  categoria: string;
  densidad_min: number; // kg/m³
  densidad_max: number; // kg/m³
  densidad_tipica: number; // kg/m³
  notas?: string;
  fuente: string;
}

export interface FactorConversion {
  partida: string;
  factor_esponjamiento: number; // material en obra / material natural (>1 = más volumen)
  factor_compactacion: number; // material compactado / material natural (<1 = menos volumen)
  merma_tipica_pct: number; // % de merma/desperdicio estándar
  fuente: string;
}

export interface PatologiaConstructiva {
  id: string;
  nombre: string;
  categoria:
    | "Estructural"
    | "Terminaciones"
    | "Humedad"
    | "Instalaciones"
    | "Cubierta"
    | "Suelo";
  descripcion: string;
  causas: string[];
  sintomas: string[];
  solucion: string;
  norma_referencia?: string;
  severidad: "Leve" | "Moderada" | "Grave" | "Crítica";
}

export interface PropiedadMaterial {
  nombre: string;
  resistencia_compresion?: string;
  modulo_elasticidad?: string;
  conductividad_termica?: string; // W/m·K
  coef_dilatacion?: string; // ×10⁻⁶/°C
  densidad?: string;
  notas?: string;
}

// ─── Densidades de materiales de construcción ─────────────────────────────────

export const DENSIDADES: DensidadMaterial[] = [
  // Suelos
  {
    material: "Arena fina seca",
    categoria: "Suelos",
    densidad_min: 1400,
    densidad_max: 1600,
    densidad_tipica: 1500,
    fuente: "MCV Vol.5 / NCh3171",
  },
  {
    material: "Arena gruesa húmeda",
    categoria: "Suelos",
    densidad_min: 1700,
    densidad_max: 1900,
    densidad_tipica: 1800,
    fuente: "MCV Vol.5",
  },
  {
    material: "Grava limpia",
    categoria: "Suelos",
    densidad_min: 1600,
    densidad_max: 1800,
    densidad_tipica: 1700,
    fuente: "MCV Vol.5",
  },
  {
    material: "Tierra vegetal (topsoil)",
    categoria: "Suelos",
    densidad_min: 900,
    densidad_max: 1100,
    densidad_tipica: 1000,
    fuente: "MCV Vol.5",
  },
  {
    material: "Arcilla húmeda",
    categoria: "Suelos",
    densidad_min: 1600,
    densidad_max: 2000,
    densidad_tipica: 1800,
    notas: "Alta variabilidad según plasticidad",
    fuente: "NCh3171 / USCS",
  },
  {
    material: "Relleno compactado (95% Proctor)",
    categoria: "Suelos",
    densidad_min: 1800,
    densidad_max: 2100,
    densidad_tipica: 1950,
    fuente: "MCV Vol.5 Art. 8.2",
  },
  // Pétreos y áridos
  {
    material: "Ripio (árido grueso)",
    categoria: "Áridos",
    densidad_min: 1500,
    densidad_max: 1700,
    densidad_tipica: 1600,
    fuente: "NCh 163 / Áridos Chile",
  },
  {
    material: "Piedra chancada 20mm",
    categoria: "Áridos",
    densidad_min: 1450,
    densidad_max: 1650,
    densidad_tipica: 1550,
    fuente: "NCh 163",
  },
  {
    material: "Arena de río para hormigón",
    categoria: "Áridos",
    densidad_min: 1450,
    densidad_max: 1600,
    densidad_tipica: 1520,
    fuente: "NCh 163 / NCh 430",
  },
  // Hormigones
  {
    material: "Hormigón H20 (2000 kg/m³)",
    categoria: "Hormigón",
    densidad_min: 1950,
    densidad_max: 2000,
    densidad_tipica: 2000,
    fuente: "NCh 430:2008",
  },
  {
    material: "Hormigón H25 (armado)",
    categoria: "Hormigón",
    densidad_min: 2300,
    densidad_max: 2500,
    densidad_tipica: 2400,
    notas: "Densidad aumenta con contenido de armadura",
    fuente: "NCh 430:2008 / NCh1537",
  },
  {
    material: "Hormigón H30 (armado)",
    categoria: "Hormigón",
    densidad_min: 2350,
    densidad_max: 2500,
    densidad_tipica: 2400,
    fuente: "NCh 430:2008",
  },
  {
    material: "Mortero cemento:arena 1:3",
    categoria: "Hormigón",
    densidad_min: 1800,
    densidad_max: 2000,
    densidad_tipica: 1900,
    fuente: "NCh 430:2008",
  },
  {
    material: "Mortero de estuco 1:4",
    categoria: "Hormigón",
    densidad_min: 1600,
    densidad_max: 1800,
    densidad_tipica: 1700,
    fuente: "Especif. MINVU",
  },
  // Albañilería
  {
    material: "Ladrillo cerámico artesanal",
    categoria: "Albañilería",
    densidad_min: 1600,
    densidad_max: 2000,
    densidad_tipica: 1800,
    notas: "Varía según porosidad y cocción",
    fuente: "NCh 167",
  },
  {
    material: "Bloque de hormigón 15cm",
    categoria: "Albañilería",
    densidad_min: 1000,
    densidad_max: 1200,
    densidad_tipica: 1100,
    notas: "Densidad en pared construida, incluye vacíos",
    fuente: "NCh 167",
  },
  {
    material: "Ladrillo silico-calcáreo",
    categoria: "Albañilería",
    densidad_min: 1800,
    densidad_max: 2100,
    densidad_tipica: 2000,
    fuente: "NCh 167",
  },
  // Metales
  {
    material: "Acero estructural A630-420H",
    categoria: "Metales",
    densidad_min: 7800,
    densidad_max: 7850,
    densidad_tipica: 7850,
    notas: "Usado para enfierradura (barras corrugadas)",
    fuente: "NCh 204 / NCh 430",
  },
  {
    material: "Acero galvanizado (plancha)",
    categoria: "Metales",
    densidad_min: 7700,
    densidad_max: 7800,
    densidad_tipica: 7750,
    fuente: "ASTM A653",
  },
  {
    material: "Aluminio (perfiles)",
    categoria: "Metales",
    densidad_min: 2600,
    densidad_max: 2700,
    densidad_tipica: 2700,
    fuente: "ASHRAE 2021",
  },
  {
    material: "Cobre (tubería L y M)",
    categoria: "Metales",
    densidad_min: 8900,
    densidad_max: 9000,
    densidad_tipica: 8960,
    fuente: "ASTM B88 / NCh2485",
  },
  // Maderas
  {
    material: "Pino radiata seco en obra",
    categoria: "Maderas",
    densidad_min: 470,
    densidad_max: 560,
    densidad_tipica: 510,
    notas: "CH ~18%; la especie dominante en Chile",
    fuente: "NCh 789 / CORMA",
  },
  {
    material: "Madera nativa (roble/raulí)",
    categoria: "Maderas",
    densidad_min: 550,
    densidad_max: 750,
    densidad_tipica: 650,
    fuente: "CORMA Chile",
  },
  {
    material: "MDF (tablero fibra media)",
    categoria: "Maderas",
    densidad_min: 700,
    densidad_max: 800,
    densidad_tipica: 750,
    fuente: "EN 622-5",
  },
  {
    material: 'OSB 3/4"',
    categoria: "Maderas",
    densidad_min: 600,
    densidad_max: 700,
    densidad_tipica: 650,
    fuente: "EN 300 / CORMA",
  },
  // Aislantes
  {
    material: "Poliestireno expandido EPS",
    categoria: "Aislantes",
    densidad_min: 10,
    densidad_max: 35,
    densidad_tipica: 20,
    notas: "Densidad varía según calidad (NCh853 exige EPS ≥15kg/m³)",
    fuente: "NCh853 / ASHRAE",
  },
  {
    material: "Lana mineral (manta 50mm)",
    categoria: "Aislantes",
    densidad_min: 14,
    densidad_max: 20,
    densidad_tipica: 16,
    fuente: "NCh853 / ASHRAE 2021",
  },
  {
    material: "Poliuretano proyectado",
    categoria: "Aislantes",
    densidad_min: 35,
    densidad_max: 50,
    densidad_tipica: 40,
    fuente: "NCh853 / ASTM C591",
  },
  // Cubiertas y membranas
  {
    material: "Zinc ondulado Nº30 (plancha)",
    categoria: "Cubiertas",
    densidad_min: 7100,
    densidad_max: 7200,
    densidad_tipica: 7133,
    notas: "Peso total ≈4.5 kg/m² incluyendo traslapes",
    fuente: "NCh 432 / Maestro",
  },
  {
    material: "Membrana bituminosa 4mm",
    categoria: "Cubiertas",
    densidad_min: 1000,
    densidad_max: 1100,
    densidad_tipica: 1050,
    notas: "Peso ≈ 4.2 kg/m²",
    fuente: "NCh 2508",
  },
  {
    material: "Teja asfáltica (tableta)",
    categoria: "Cubiertas",
    densidad_min: 1000,
    densidad_max: 1100,
    densidad_tipica: 1050,
    notas: "Peso ≈ 10–12 kg/m²",
    fuente: "ASTM D3018 / NCh 432",
  },
  // Varios
  {
    material: "Agua (referencia)",
    categoria: "Fluidos",
    densidad_min: 998,
    densidad_max: 1000,
    densidad_tipica: 1000,
    fuente: "Física básica",
  },
  {
    material: "Yeso placa (YC Standard)",
    categoria: "Placas",
    densidad_min: 750,
    densidad_max: 900,
    densidad_tipica: 850,
    notas: "Peso ≈ 12 kg/m² para YC12.5mm",
    fuente: "ASTM C1396 / Volcanita",
  },
  {
    material: "Porcelanato 60×60×0.9cm",
    categoria: "Placas",
    densidad_min: 2100,
    densidad_max: 2300,
    densidad_tipica: 2200,
    notas: "Peso ≈ 18–20 kg/m²",
    fuente: "ISO 13006 / Fabricante",
  },
];

// ─── Factores de esponjamiento y merma (NCh353) ───────────────────────────────

export const FACTORES_CONVERSION: FactorConversion[] = [
  {
    partida: "Tierra vegetal excavada",
    factor_esponjamiento: 1.2,
    factor_compactacion: 0.85,
    merma_tipica_pct: 20,
    fuente: "NCh 353 / MCV Vol.5",
  },
  {
    partida: "Arena natural (excavación)",
    factor_esponjamiento: 1.15,
    factor_compactacion: 0.9,
    merma_tipica_pct: 15,
    fuente: "NCh 353",
  },
  {
    partida: "Grava y gravilla",
    factor_esponjamiento: 1.12,
    factor_compactacion: 0.92,
    merma_tipica_pct: 12,
    fuente: "NCh 353",
  },
  {
    partida: "Roca volada (tronadura)",
    factor_esponjamiento: 1.4,
    factor_compactacion: 1.05,
    merma_tipica_pct: 40,
    fuente: "NCh 353 / MCV Vol.5",
  },
  {
    partida: "Hormigón fresco (merma vaciado)",
    factor_esponjamiento: 1.0,
    factor_compactacion: 1.0,
    merma_tipica_pct: 3,
    fuente: "NCh 170 — pérdida por derrame",
  },
  {
    partida: "Madera pino (corte y moldaje)",
    factor_esponjamiento: 1.0,
    factor_compactacion: 1.0,
    merma_tipica_pct: 10,
    fuente: "NCh 353 §4.2",
  },
  {
    partida: "Árido grueso (ripio obra)",
    factor_esponjamiento: 1.15,
    factor_compactacion: 0.95,
    merma_tipica_pct: 8,
    fuente: "NCh 353",
  },
  {
    partida: "Mortero de estuco (desperdicio)",
    factor_esponjamiento: 1.0,
    factor_compactacion: 1.0,
    merma_tipica_pct: 15,
    fuente: "Práctica constructiva Chile",
  },
  {
    partida: "Cerámico piso (cortes y roturas)",
    factor_esponjamiento: 1.0,
    factor_compactacion: 1.0,
    merma_tipica_pct: 10,
    fuente: "Práctica constructiva Chile",
  },
  {
    partida: "Acero en barra (enfierradura cortes)",
    factor_esponjamiento: 1.0,
    factor_compactacion: 1.0,
    merma_tipica_pct: 5,
    fuente: "NCh 353 / NCh 430",
  },
  {
    partida: "Pintura (pérdida en aplicación brocha)",
    factor_esponjamiento: 1.0,
    factor_compactacion: 1.0,
    merma_tipica_pct: 10,
    fuente: "Fabricante / estándar Chile",
  },
  {
    partida: "Pintura (pérdida en aplicación airless)",
    factor_esponjamiento: 1.0,
    factor_compactacion: 1.0,
    merma_tipica_pct: 20,
    fuente: "Fabricante / estándar Chile",
  },
  {
    partida: "PVC cañerías (cortes de uniones)",
    factor_esponjamiento: 1.0,
    factor_compactacion: 1.0,
    merma_tipica_pct: 5,
    fuente: "RIDAA / Práctica",
  },
];

// ─── Patologías de construcción ───────────────────────────────────────────────

export const PATOLOGIAS: PatologiaConstructiva[] = [
  {
    id: "pat-01",
    nombre: "Fisuras en muros de hormigón (retracción)",
    categoria: "Estructural",
    descripcion:
      "Fisuras capilares (<0.3mm) o medias (<1mm) en muros o losas de HA producto de retracción hidráulica del cemento durante el fraguado.",
    causas: [
      "Curado insuficiente o ausente (< 7 días NCh430)",
      "Alta razón agua/cemento (A/C > 0.55)",
      "Temperatura ambiente > 35°C durante hormigonado",
      "Viento fuerte que acelera evaporación superficial",
    ],
    sintomas: [
      "Fisuras mapeadas (tipo 'piel de cocodrilo')",
      "Fisuras paralelas al eje largo del muro",
      "Apertura < 0.3mm",
    ],
    solucion:
      "Inyección epoxi de baja viscosidad (< 0.3mm) o mortero de reparación cementicio (> 0.3mm). Impermeabilizar si hay riesgo de penetración de agua. Evaluar si compromete armadura.",
    norma_referencia: "NCh 430:2008 §7.9 (curado) / ACI 224 (fisuras)",
    severidad: "Leve",
  },
  {
    id: "pat-02",
    nombre: "Eflorescencias en muros de albañilería",
    categoria: "Humedad",
    descripcion:
      "Depósitos blancos de sales minerales en la superficie de ladrillos o bloques, producto de sales solubles arrastradas por el agua hacia la cara exterior.",
    causas: [
      "Humectación excesiva del ladrillo antes de colocar (arrastra sales internas)",
      "Lluvia sobre mortero fresco sin protección",
      "Sales en áridos o agua de amasado",
      "Filtración de agua desde fundaciones o cubierta",
    ],
    sintomas: [
      "Manchas blancas o grises en superficie de muros",
      "Zonas de aspecto calcáreo",
      "Posible descamación de pintura",
    ],
    solucion:
      "Cepillo metálico + solución ácida débil (HCl 10%) o limpiadores especiales. Sellar la fuente de humedad que origina la migración de sales. Pintar con pintura de base alcalina.",
    severidad: "Leve",
  },
  {
    id: "pat-03",
    nombre: "Humedad por capilaridad (muro base)",
    categoria: "Humedad",
    descripcion:
      "Ascenso de humedad desde el terreno a través de los muros de fundación por acción capilar del material poroso (ladrillo, hormigón sin impermeabilizar).",
    causas: [
      "Ausencia de impermeabilización horizontal en radier o sobrecimiento",
      "Impermeabilización deteriorada o fisurada",
      "Nivel freático alto o terreno arcilloso húmedo",
    ],
    sintomas: [
      "Mancha húmeda hasta 1–1.5m de altura",
      "Pintura desprendiéndose en zona inferior de muro",
      "Olor a humedad / moho en recintos",
    ],
    solucion:
      "Inyección química de silicona de baja viscosidad a través de perforaciones horizontales cada 10–15cm (método Dryzone / Vandex). Posterior enlucido con mortero hidrófugo.",
    norma_referencia: "NCh 853 / DS 594 (higiene y humedad en recintos)",
    severidad: "Moderada",
  },
  {
    id: "pat-04",
    nombre: "Delaminación de cerámica en piso",
    categoria: "Terminaciones",
    descripcion:
      "Separación del cerámico o porcelanato del sustrato, produciendo sonido hueco al percutir y eventual levantamiento de piezas.",
    causas: [
      "Cobertura de adhesivo insuficiente (<85% según ISO 13007)",
      "Junta de dilatación ausente o insuficiente (<6mm cada 9m²)",
      "Sustrato sin curar 28 días antes de colocar cerámica",
      "Temperatura excesiva o variaciones térmicas > 20°C entre día y noche",
    ],
    sintomas: [
      "Sonido hueco al golpear (percusión)",
      "Piezas levantadas en los bordes",
      "Grietas en la fragua",
    ],
    solucion:
      "Levante y recolocación con adhesivo C2 (alta adherencia, ISO 13007-1). Si la superficie es >50%: demolición completa y recolocación. Respetar juntas de dilatación.",
    norma_referencia: "NCh 2640 / ISO 13007",
    severidad: "Moderada",
  },
  {
    id: "pat-05",
    nombre: "Corrosión de armadura (carbonatación del recubrimiento)",
    categoria: "Estructural",
    descripcion:
      "Oxidación del acero de refuerzo dentro del hormigón armado, provocada por la carbonatación del recubrimiento o por penetración de cloruros. Genera expansión y fisuración del HA.",
    causas: [
      "Recubrimiento inferior a lo especificado (< 3cm en interior, < 5cm en contacto con terreno)",
      "Alta permeabilidad del hormigón (razón A/C elevada, falta de vibrado)",
      "Ambiente marino o urbano con cloruros",
      "Fisuras en el recubrimiento que permiten entrada de CO₂ y agua",
    ],
    sintomas: [
      "Manchas rojizas en superficie de HA",
      "Fisuras longitudinales paralelas a barras",
      "Desprendimiento del recubrimiento",
      "Barras a la vista con óxido",
    ],
    solucion:
      "Eliminar recubrimiento deteriorado hasta 25mm detrás de la barra. Limpiar armadura (chorro de arena). Aplicar inhibidor de corrosión. Reparar con mortero de reparación estructural (compatible con HA). Selar.",
    norma_referencia:
      "NCh 430:2008 §7.5 / ACI 318-19 (recubrimientos) / NCh 1171 (testigos)",
    severidad: "Grave",
  },
  {
    id: "pat-06",
    nombre: "Filtraciones en cubierta plana",
    categoria: "Cubierta",
    descripcion:
      "Penetración de agua a través de la losa de techo o cubierta plana, visible como manchas húmedas o goteo en el cielo interior.",
    causas: [
      "Membrana bituminosa con traslapas mal sellados o insuficientes (<10cm)",
      "Membrana fisurada por UV sin protección superior (grava o pintura reflectante)",
      "Pendiente insuficiente (<1.5%) que genera charcos permanentes",
      "Tapas de desagüe obstruidas o mal instaladas",
    ],
    sintomas: [
      "Manchas húmedas en cielo interior",
      "Goteo activo en lluvia",
      "Eflorescencias en losa vista",
    ],
    solucion:
      "Prueba de inundación para identificar zonas de filtración. Membrana líquida de poliuretano o reposición de membrana bituminosa en zonas afectadas. Verificar pendiente y desagüe.",
    norma_referencia: "NCh 2508 / DS 47 OGUC (cubierta plana)",
    severidad: "Grave",
  },
  {
    id: "pat-07",
    nombre: "Asentamiento diferencial de fundaciones",
    categoria: "Estructural",
    descripcion:
      "Desplazamiento vertical no uniforme de distintas partes de la estructura, causando fisuras oblicuas en muros y vanos, y desalineamiento visible de puertas y ventanas.",
    causas: [
      "Terreno heterogéneo bajo las fundaciones (rellenos, material orgánico)",
      "Carga excéntrica o cambio de tipología de suelo bajo la estructura",
      "Falla en estudios de mecánica de suelos",
      "Sismo que licúa arenas saturadas o mueve suelos blandos",
    ],
    sintomas: [
      "Fisuras oblicuas a 45° en ángulos de vanos",
      "Puertas y ventanas que no cierran",
      "Desplome visible de pilares o muros",
      "Agrietamiento en aristas de pilares",
    ],
    solucion:
      "Estudio geotécnico de emergencia para caracterizar el daño. Posible pilotaje de recalce, inyección de suelo o vigas de reparto. Requiere proyectista estructural. Notificar a DOM si compromete estabilidad.",
    norma_referencia: "NCh 433:2009 / NCh 3171:2010 / OGUC Art. 5.1.5",
    severidad: "Crítica",
  },
  {
    id: "pat-08",
    nombre: "Condensación intersticial en muros (puente térmico)",
    categoria: "Humedad",
    descripcion:
      "Condensación de agua dentro del espesor del muro en zonas de baja resistencia térmica (puentes térmicos). Genera moho en la cara interior en invierno.",
    causas: [
      "Puente térmico en pilares, vigas o uniones muro-losa sin aislación",
      "Insuficiente resistencia térmica del muro para la zona climática",
      "Alta humedad relativa interior (> 60%) sin ventilación",
    ],
    sintomas: [
      "Manchas de moho (negro/verde) en esquinas y uniones muro-losa",
      "Condensación visible en vidrios",
      "Olores en invierno",
    ],
    solucion:
      "Aislación interior (XPS/EPS + placa YC) en zonas de puente térmico. Mejora de ventilación del recinto. Pintura antihongos como medida transitoria (no soluciona el origen).",
    norma_referencia: "NCh 853 / OGUC 4.1.10 / DS 3E/2022 MINVU",
    severidad: "Moderada",
  },
  {
    id: "pat-09",
    nombre: "Golpe de ariete en tuberías de agua",
    categoria: "Instalaciones",
    descripcion:
      "Ruido de impacto y vibración en tuberías AP producido por el cierre rápido de válvulas o grifos, que genera una onda de presión transitoria.",
    causas: [
      "Presión de red > 30 mca sin reductor de presión",
      "Válvulas de cierre rápido (en lugar de ¼ vuelta)",
      "Tuberías sin sujeción adecuada (movimiento libre)",
    ],
    sintomas: [
      "Golpe o traqueteo en tuberías al cerrar llave",
      "Vibraciones en muro o placa",
      "Eventual fisura o falla en uniones",
    ],
    solucion:
      "Instalar reductor de presión si presión > 30 mca. Reemplazar válvulas de cierre rápido por tipo globo. Instalar amortiguador de golpe de ariete en puntos críticos. Sujetar tuberías cada 1–2m.",
    norma_referencia: "NCh 2485:2000 §5 (presiones) / RIDAA §38",
    severidad: "Leve",
  },
  {
    id: "pat-10",
    nombre: "Fisuras en estuco exterior (termoclima)",
    categoria: "Terminaciones",
    descripcion:
      "Red de fisuras finas en revestimiento de estuco exterior causadas por la dilatación y contracción térmica diferencial entre el sustrato y el mortero.",
    causas: [
      "Estuco aplicado en capa demasiado gruesa (>25mm en 1 capa)",
      "Mortero rico en cemento (relación 1:2) sin árido adecuado",
      "Temperatura ambiente > 30°C o < 5°C al momento de aplicación",
      "Sin malla de fibra de vidrio en zonas de juntas o encuentros",
    ],
    sintomas: [
      "Fisuras mapeadas finas (<0.3mm)",
      "Red de grietas visibles bajo luz rasante",
      "Eventual desprendimiento de escamas",
    ],
    solucion:
      "Sellar con masilla elástica de poliuretano si fisuras son activas. Si es extensa: demolición y reposición con mortero equilibrado 1:4–1:5 + malla anti-fisura en juntas. Pintura elastomérica como acabado preventivo.",
    norma_referencia: "NCh 353 / Especif. MINVU (revestimientos)",
    severidad: "Leve",
  },
];

// ─── Propiedades de materiales estructurales ──────────────────────────────────

export const PROPIEDADES_MATERIALES: PropiedadMaterial[] = [
  {
    nombre: "Hormigón H25 (f'c = 25 MPa)",
    resistencia_compresion: "25 MPa a 28 días",
    modulo_elasticidad: "Ec = 4.7√f'c = 23.5 GPa",
    conductividad_termica: "1.74 W/m·K",
    coef_dilatacion: "10–12 × 10⁻⁶/°C",
    densidad: "2400 kg/m³ (armado)",
    notas:
      "Tipo uso general en Chile. Para zona costera, especificar cemento SR (sulfato-resistente).",
  },
  {
    nombre: "Acero A630-420H (fy=420 MPa)",
    resistencia_compresion: "fy = 420 MPa (fluencia); fu = 630 MPa (rotura)",
    modulo_elasticidad: "Es = 200 GPa",
    conductividad_termica: "50 W/m·K",
    coef_dilatacion: "12 × 10⁻⁶/°C",
    densidad: "7850 kg/m³",
    notas:
      "Acero chileno estándar para enfierradura. Compatible NCh 430 y NCh 204. Traslapes según §12.13 NCh430.",
  },
  {
    nombre: "Pino Radiata Seco (CH 18%)",
    resistencia_compresion: "fc⊥ = 4.5 MPa (perpendicular fibra)",
    modulo_elasticidad: "E = 8–10 GPa (paralelo fibra)",
    conductividad_termica: "0.14 W/m·K",
    densidad: "510 kg/m³",
    notas:
      "Especie dominante en Chile. Verificar grado estructural: G1 (vigas), G2 (puntales), E1/E2 (tabiquería).",
  },
  {
    nombre: "EPS Poliestireno Expandido (20 kg/m³)",
    conductividad_termica: "0.038 W/m·K",
    densidad: "20 kg/m³",
    notas:
      "Base de cálculo NCh853. Para zonas 6-7 OGUC usar λ ≤ 0.034 W/m·K (EPS grafitado).",
  },
  {
    nombre: "Lana Mineral (manta 50mm, 16 kg/m³)",
    conductividad_termica: "0.040 W/m·K",
    densidad: "16 kg/m³",
    notas:
      "Absorción acústica adicional. Para techumbre usar lana de mayor densidad (24 kg/m³) para evitar aplastamiento.",
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

export const CATEGORIAS_DENSIDAD = [
  "Todos",
  "Suelos",
  "Áridos",
  "Hormigón",
  "Albañilería",
  "Metales",
  "Maderas",
  "Aislantes",
  "Cubiertas",
  "Fluidos",
  "Placas",
] as const;

export const CATEGORIAS_PATOLOGIA = [
  "Todas",
  "Estructural",
  "Terminaciones",
  "Humedad",
  "Instalaciones",
  "Cubierta",
  "Suelo",
] as const;

export function buscarPatologia(q: string): PatologiaConstructiva[] {
  const n = q.toLowerCase().trim();
  return PATOLOGIAS.filter((p) =>
    [p.nombre, p.descripcion, p.categoria, ...p.causas, ...p.sintomas].some(
      (s) => s.toLowerCase().includes(n),
    ),
  );
}
