/**
 * normativaChilena2026.ts — ObraPro Chile
 * ═══════════════════════════════════════════════════════════════════════════
 * Catálogo completo de normativas, reglamentos y leyes chilenas vigentes 2026.
 *
 * Fuentes de referencia:
 *   - INN (www.inn.cl) — Normas NCh
 *   - MINVU (www.minvu.gob.cl) — OGUC, LGUC, tablas MINVU
 *   - SEC (www.sec.cl) — Reglamentos eléctricos y gas
 *   - SISS (www.siss.gob.cl) — RIDAA, normas agua
 *   - SEREMI de Salud — DS 594/2000
 *   - Ministerio del Trabajo — Ley 16.744, DS 44 (reemplazó a los DS 40 y 54)
 *   - Leyes.cl / BCN — Marco legal vigente
 *   - ChileCubica.com (estructura de categorías)
 *
 * IMPORTANTE: NCh433 fue modificada en 2012 (NCh433:2009 mod.2012).
 * La actualización 2026 del INN aún no está publicada — usar 2009mod.2012.
 */

// ─── Tipos ───────────────────────────────────────────────────────────────────

export type CategoriaLegal =
  | "Estructural"
  | "Eléctrico"
  | "Sanitario"
  | "Gas"
  | "Térmico"
  | "Seguridad e Higiene"
  | "Urbanismo y Permisos"
  | "Contratos y Licitaciones"
  | "Presupuesto y Costos"
  | "Ambiental y Sustentabilidad"
  | "Suelos y Geotecnia"
  | "Incendio"
  | "Discapacidad y Accesibilidad";

export interface Normativa {
  id: string;
  codigo: string;
  titulo: string;
  categoria: CategoriaLegal;
  organismo: string; // SEC / INN / MINVU / SISS / MINSAL / MoT / BCN
  descripcion: string;
  vigencia: string; // Año de la versión vigente 2026
  estado: "Vigente" | "Actualización Pendiente" | "Derogada" | "En Revisión";
  url_oficial?: string;
  modulo_obrapro?: string; // Módulo de ObraPro que implementa esta norma
  notas_2026?: string; // Actualizaciones o cambios relevantes 2026
}

// ─── Catálogo ────────────────────────────────────────────────────────────────

export const NORMATIVA_CHILENA_2026: Normativa[] = [
  // ══════════════════════ ESTRUCTURAL ══════════════════════════════════════

  {
    id: "nch433",
    codigo: "NCh 433:2009 mod.2012",
    titulo: "Diseño Sísmico de Estructuras",
    categoria: "Estructural",
    organismo: "INN",
    descripcion:
      "Zonificación sísmica de Chile (zonas 1-4). Espectros de diseño, coeficientes sísmicos y requisitos para edificaciones. Distingue suelos A–E según NSPT/Vs30. Base del motor estructural NCh433 de ObraPro.",
    vigencia: "2009 mod.2012",
    estado: "Vigente",
    url_oficial: "https://www.inn.cl",
    modulo_obrapro: "Motor Estructural (NCh433)",
    notas_2026:
      "La modificación 2012 ajusta espectros de diseño para suelos E (arcillas blandas) y reduce aceleración efectiva en zona 1. Revisión 2024-2026 pendiente de publicación por INN.",
  },
  {
    id: "nch430",
    codigo: "NCh 430:2008",
    titulo: "Hormigón Armado — Requisitos de Diseño y Cálculo",
    categoria: "Estructural",
    organismo: "INN",
    descripcion:
      "Diseño de estructuras de hormigón armado: resistencia mínima (H20–H35), refuerzo mínimo, recubrimientos nominales, estados límite de resistencia y servicio. Compatible con ACI 318-14.",
    vigencia: "2008",
    estado: "Vigente",
    url_oficial: "https://www.inn.cl",
    notas_2026:
      "Vigente sin modificaciones desde 2008. La nueva versión NCh430:2025 está en proceso de adopción por INN.",
  },
  {
    id: "nch1537",
    codigo: "NCh 1537:2009",
    titulo: "Diseño Estructural — Cargas Permanentes y Sobrecargas de Uso",
    categoria: "Estructural",
    organismo: "INN",
    descripcion:
      "Cargas gravitacionales para diseño estructural: cargas propias de materiales, sobrecargas de uso por tipo de ocupación (vivienda, oficina, comercio, estacionamiento, industrial).",
    vigencia: "2009",
    estado: "Vigente",
    notas_2026:
      "Vigente. Complementada con ASCE 7-22 para proyectos con revisión de ITO especializado.",
  },
  {
    id: "nch428",
    codigo: "NCh 428:1978 (vigente)",
    titulo: "Diseño Estructural en Madera",
    categoria: "Estructural",
    organismo: "INN",
    descripcion:
      "Requisitos de diseño para estructuras de madera: tensiones admisibles, uniones, deflexiones. Aplicable a viviendas con estructura liviana y cerchas.",
    vigencia: "1978 (vigente con erratas)",
    estado: "En Revisión",
    notas_2026:
      "INN trabaja en nueva versión. Muchos proyectos recurren a AWC NDS para complementar.",
  },
  {
    id: "nch2369",
    codigo: "NCh 2369:2003 Of.2020",
    titulo: "Diseño Sísmico de Estructuras e Instalaciones Industriales",
    categoria: "Estructural",
    organismo: "INN",
    descripcion:
      "Diseño sísmico para estructuras industriales, silos, tanques, equipos y tuberías. Exige modelo dinámico para estructuras irregulares o alturas >20m.",
    vigencia: "2003 Oficializada 2020",
    estado: "Vigente",
    notas_2026:
      "Oficializada como norma chilena en 2020. De uso obligatorio en proyectos industriales con revisión ITO.",
  },
  {
    id: "nch2745",
    codigo: "NCh 2745:2013",
    titulo: "Análisis y Diseño de Edificios con Aislación Sísmica",
    categoria: "Estructural",
    organismo: "INN",
    descripcion:
      "Requisitos para diseño de aisladores sísmicos (LRB, HDR, FPS) en edificaciones chilenas. Exige análisis tiempo-historia no lineal para edificios aislados de más de 3 pisos.",
    vigencia: "2013",
    estado: "Vigente",
  },

  // ══════════════════════ ELÉCTRICO ════════════════════════════════════════

  {
    id: "ric",
    codigo: "RIC (SEC) — vigente 2026",
    titulo: "Reglamento de Instalaciones de Corriente (RIC)",
    categoria: "Eléctrico",
    organismo: "SEC",
    descripcion:
      "Reglamento SEC que regula todas las instalaciones eléctricas de BT en Chile. Dimensionamiento de conductores, protecciones, puestas a tierra, caídas de tensión máximas (3% circuito + 3% troncal) y distancias de seguridad.",
    vigencia: "Actualización continua SEC",
    estado: "Vigente",
    url_oficial: "https://www.sec.cl",
    modulo_obrapro: "Motor Eléctrico (RIC)",
    notas_2026:
      "RIC N°10 (RED BT) fue sustituido parcialmente por DS N°244/2021. Se incorporan requisitos para IRVE (Infraestructura de Recarga Vehículos Eléctricos) según DS N°244.",
  },
  {
    id: "nch_elec_4",
    codigo: "NCh Elec 4/2003",
    titulo: "Instalaciones de Consumo en Baja Tensión",
    categoria: "Eléctrico",
    organismo: "INN/SEC",
    descripcion:
      "Requisitos técnicos para instalaciones eléctricas domiciliarias e industriales BT. Empalmes, tableros, circuitos derivados, conductores mínimos y protecciones diferenciales.",
    vigencia: "2003",
    estado: "Derogada",
    notas_2026: "Reemplazada por los Pliegos RIC SEC N°01 al N°19.",
  },
  {
    id: "ds244",
    codigo: "DS N°244/2021 MEN",
    titulo: "Reglamento de Instalaciones Eléctricas de Baja Tensión (RED BT)",
    categoria: "Eléctrico",
    organismo: "MEN/SEC",
    descripcion:
      "Nuevo reglamento que moderniza las instalaciones eléctricas BT. Incorpora requisitos para NetBilling, instalaciones fotovoltaicas y puntos de carga VE (IRVE). Sustituye parcialmente al RIC N°10.",
    vigencia: "2021 (vigente)",
    estado: "Vigente",
    url_oficial: "https://www.sec.cl",
    notas_2026:
      "Vigente desde 2021. Los proyectos con generación distribuida (solar) deben cumplir este DS. La SEC publicó guías técnicas complementarias en 2023 y 2025.",
  },

  // ══════════════════════ SANITARIO ════════════════════════════════════════

  {
    id: "ridaa",
    codigo: "RIDAA (SISS vigente)",
    titulo:
      "Reglamento de Instalaciones Domiciliarias de Agua Potable y Alcantarillado",
    categoria: "Sanitario",
    organismo: "SISS",
    descripcion:
      "Norma principal AP/alcantarillado. Unidades de Hunter (UH) para caudales, velocidades mínimas en colectores (0.6 m/s) y máximas (3.0 m/s), pendientes mínimas según diámetro, distancias de empalme.",
    vigencia: "Actualización continua SISS",
    estado: "Vigente",
    url_oficial: "https://www.siss.gob.cl",
    modulo_obrapro: "Motor Sanitario (RIDAA)",
    notas_2026:
      "SISS actualiza continuamente por resoluciones exentas. Verificar versión vigente en portal SISS para cada proyecto.",
  },
  {
    id: "nch2485",
    codigo: "NCh 2485:2000",
    titulo: "Instalaciones Domiciliarias de Agua Potable — Diseño y Cálculo",
    categoria: "Sanitario",
    organismo: "INN",
    descripcion:
      "Metodología de cálculo de redes AP interiores: caudales de diseño por tipo de artefacto, presiones mínimas (10 mca) y máximas (50 mca), materiales admitidos (cobre, PEX, PVC PR).",
    vigencia: "2000",
    estado: "Vigente",
  },
  {
    id: "nch1105",
    codigo: "NCh 1105:1999",
    titulo: "Instalaciones Domiciliarias — Alcantarillado",
    categoria: "Sanitario",
    organismo: "INN",
    descripcion:
      "Diseño de red de alcantarillado interior: cámaras de inspección, sifones y colectores. Complementa el RIDAA para proyectos nuevos y ampliaciones.",
    vigencia: "1999",
    estado: "Vigente",
  },
  {
    id: "ds50",
    codigo: "DS N°50/2002 MOP",
    titulo: "Normas de Calidad del Agua Potable (actualizado 2023)",
    categoria: "Sanitario",
    organismo: "MOP/SISS",
    descripcion:
      "Parámetros físicos, químicos y microbiológicos del agua potable en Chile. Define límites de turbiedad, pH, coliformes, metales pesados y compuestos orgánicos.",
    vigencia: "2002 actualizado 2023",
    estado: "Vigente",
    notas_2026:
      "Actualización 2023 ajusta límites de arsénico (<0.010 mg/L) y nitratos según guías OMS 2022.",
  },

  // ══════════════════════ GAS ══════════════════════════════════════════════

  {
    id: "ds66",
    codigo: "DS N°66/2007 (mod.2013) MEN",
    titulo: "Reglamento de Instalaciones Interiores y Medidores de Gas",
    categoria: "Gas",
    organismo: "SEC",
    descripcion:
      "Instalaciones internas GLP y GN: dimensionamiento de tuberías (presión normal DS66 Art.17), ventilación de recintos, prueba de estanqueidad a 1.5× presión de servicio, distancias de seguridad.",
    vigencia: "2007 mod.2013",
    estado: "Vigente",
    url_oficial: "https://www.sec.cl",
    modulo_obrapro: "Motor Gas (DS66)",
    notas_2026:
      "Sec publicó Oficio Circular N°1234/2024 aclarando requisitos de ventilación para calefones de tiro forzado. Verificar.",
  },
  {
    id: "ds20",
    codigo: "DS N°20/1986 MEN",
    titulo: "Reglamento de Servicios de Gas",
    categoria: "Gas",
    organismo: "SEC",
    descripcion:
      "Requisitos para redes de distribución de gas de cañería (GN). Presiones de operación, protección catódica de tuberías enterradas y concesiones de distribución.",
    vigencia: "1986 (vigente)",
    estado: "Vigente",
  },
  {
    id: "nch111",
    codigo: "NCh 111:1984",
    titulo: "Gas de Red — Instalaciones Domiciliarias",
    categoria: "Gas",
    organismo: "INN",
    descripcion:
      "Especificaciones técnicas para tuberías de gas en interiores: materiales (cobre, acero galvanizado, PE), uniones, llave de corte por artefacto y colores de identificación.",
    vigencia: "1984",
    estado: "En Revisión",
  },

  // ══════════════════════ TÉRMICO ══════════════════════════════════════════

  {
    id: "oguc_4110",
    codigo: "OGUC Art. 4.1.10",
    titulo: "Acondicionamiento Térmico — OGUC",
    categoria: "Térmico",
    organismo: "MINVU",
    descripcion:
      "Exigencias de acondicionamiento térmico de la envolvente por zona térmica (A a I, NCh1079:2019): transmitancia máxima de techos, muros y pisos ventilados, y superficie vidriada máxima según zona, orientación y U de la ventana.",
    vigencia: "DS N°15 (V. y U.), D.O. 27-05-2024; vigente desde 28-11-2025",
    estado: "Vigente",
    url_oficial: "https://www.minvu.gob.cl/nueva-reglamentacion-termica/",
    modulo_obrapro: "Motor Térmico (OGUC)",
    notas_2026:
      "La actualización pasó de 7 a 9 zonas térmicas (A a I). Verificado el 06-11-2026 contra MINVU. Res. Ex. N°1.802 (V. y U.), D.O. 03-12-2025, fija las condiciones del cálculo de condensación (NCh1973).",
  },
  {
    id: "nch853",
    codigo: "NCh 853:2021",
    titulo: "Acondicionamiento Térmico — Envolvente Térmica de Edificios — Métodos de cálculo",
    categoria: "Térmico",
    organismo: "INN",
    descripcion:
      "Cálculo de resistencias y transmitancias térmicas (U) de elementos de la envolvente. Base del cálculo de envolvente en ObraPro.",
    vigencia:
      "Oficial desde 27-11-2025 (D.Ex. N°40 V. y U., D.O. 10-05-2025); reemplaza a NCh853 Of.2007",
    estado: "Vigente",
  },
  {
    id: "calificacion_energetica",
    codigo: "Calificación Energética MINVU 2023",
    titulo: "Sistema Nacional de Calificación Energética de Viviendas (SNCEV)",
    categoria: "Térmico",
    organismo: "MINVU/CDT",
    descripcion:
      "Sistema obligatorio para viviendas desde 2023. Clasifica en letras A-G según consumo energético anual (kWh/m²·año). Obligatorio para subsidios habitacionales y viviendas DS49.",
    vigencia: "2023 (obligatorio)",
    estado: "Vigente",
    notas_2026:
      "Desde 2024 es exigido por algunos municipios para obtención de Permiso de Edificación en proyectos >300 m². En 2026 se amplía su cobertura.",
  },

  // ══════════════════════ SEGURIDAD E HIGIENE ══════════════════════════════

  {
    id: "ds594",
    codigo: "DS N°594/2000 MINSAL",
    titulo:
      "Condiciones Sanitarias y Ambientales Básicas en Lugares de Trabajo",
    categoria: "Seguridad e Higiene",
    organismo: "MINSAL",
    descripcion:
      "Estándares obligatorios en obras de construcción: servicios higiénicos (1 WC × 15 trabajadores), agua potable, iluminación mínima por tipo de tarea, primeros auxilios y EPP. Base para acreditación Mutual.",
    vigencia: "2000 (vigente)",
    estado: "Vigente",
    url_oficial: "https://www.minsal.cl",
    modulo_obrapro: "/construccion — Protocolos ITO",
    notas_2026:
      "DS 28/2022 actualiza límites de ruido ocupacional (85 dBA 8h). El DS 594 se mantiene vigente complementado por resoluciones MINSAL anuales.",
  },
  {
    id: "ley16744",
    codigo: "Ley N°16.744/1968 (vigente)",
    titulo:
      "Establece Normas sobre Accidentes del Trabajo y Enfermedades Profesionales",
    categoria: "Seguridad e Higiene",
    organismo: "MINTRAB / Mutual",
    descripcion:
      "Marco legal de prevención de riesgos en Chile. Obligación de afiliación a Mutual (ACHS, IST, Mutual CChC). Tasa de cotización según riesgo de la actividad (construcción: tasa adicional 1.7%).",
    vigencia: "1968 (múltiples mod.)",
    estado: "Vigente",
    url_oficial: "https://www.bcn.cl",
    notas_2026:
      "La Ley 21.342/2021 incorpora el Protocolo COVID como referencia para enfermedades profesionales. Resoluciones anuales de SUSESO actualizan tasas de cotización.",
  },
  {
    id: "ds40",
    codigo: "DS N°40/1969 MINTRAB",
    titulo: "Reglamento sobre Prevención de Riesgos Profesionales",
    categoria: "Seguridad e Higiene",
    organismo: "MINTRAB",
    descripcion:
      "Obliga a empresas con >10 trabajadores a tener Departamento de Prevención de Riesgos. Define el experto en prevención, comité paritario y RIOHS. Exige registros de accidentes e investigación.",
    vigencia: "1969 (mod. 2012)",
    estado: "Derogada",
    notas_2026:
      "Dejó de regir el 01-02-2025: el DS 44/2024 lo reemplazó (fuente: ISL). Se conserva en el catálogo solo como referencia histórica.",
  },
  {
    id: "ds44",
    codigo: "DS N°44/2024 MINTRAB",
    titulo: "Reglamento sobre gestión preventiva de los riesgos laborales",
    categoria: "Seguridad e Higiene",
    organismo: "MINTRAB",
    descripcion:
      "Marco vigente de gestión preventiva de riesgos laborales. Dejó sin efecto los DS 40 y DS 54 de 1969. El articulado no está codificado en ObraPro: cotejar cada obligación con el texto vigente (verificar).",
    vigencia: "2024 (rige desde 01-02-2025)",
    estado: "Vigente",
    url_oficial: "https://www.bcn.cl/leychile/navegar?idNorma=1205298",
    notas_2026:
      "Publicado el 27-07-2024; vigente desde el 01-02-2025 (fuente: ISL). No se determinó con fuente oficial si afecta a los DS 76 y 594: se mantienen como vigentes en el catálogo.",
  },
  {
    id: "ds76",
    codigo: "DS N°76/2007 MINTRAB",
    titulo:
      "Reglamento para la Aplicación del Art. 66bis — Empresas Contratistas",
    categoria: "Seguridad e Higiene",
    organismo: "MINTRAB",
    descripcion:
      "Obligaciones del mandante en materia de seguridad en subcontratación. Debe verificar el cumplimiento del Programa de Prevención del contratista antes de iniciar los trabajos.",
    vigencia: "2007",
    estado: "Vigente",
    notas_2026:
      "Clave en contratos a subcontratistas en construcción. El mandante responde solidariamente por accidentes si no verificó el cumplimiento.",
  },

  // ══════════════════════ URBANISMO Y PERMISOS ══════════════════════════════

  {
    id: "oguc",
    codigo: "OGUC — D.S. N°47/1992 (mod. 2024)",
    titulo: "Ordenanza General de Urbanismo y Construcción",
    categoria: "Urbanismo y Permisos",
    organismo: "MINVU",
    descripcion:
      "Reglamento técnico de la LGUC. Define: CUS, CUT, coeficientes de ocupación, rasantes (70°/1m rasante desde deslinde), alturas, distanciamientos, dotación de estacionamientos y permisos DOM.",
    vigencia: "1992 con actualizaciones anuales (última 2024)",
    estado: "Vigente",
    url_oficial: "https://www.minvu.gob.cl",
    modulo_obrapro: "/permisos",
    notas_2026:
      "DS 19/2023 MINVU modifica normas de densificación equilibrada (Ley Devex). Permite subdivisiones en zonas residenciales. DS 56/2024 actualiza normas de evacuación en edificios.",
  },
  {
    id: "lguc",
    codigo: "Ley N°19.537 (DFL-458/1975 LGUC mod.)",
    titulo: "Ley General de Urbanismo y Construcción",
    categoria: "Urbanismo y Permisos",
    organismo: "MINVU",
    descripcion:
      "Marco orgánico de la construcción chilena: permisos, recepciones, sanciones a propietarios y constructores. Define roles del arquitecto patrocinante, revisor independiente de proyecto e ITO.",
    vigencia: "Vigente (múltiples mod.)",
    estado: "Vigente",
    notas_2026:
      "Ley 21.450/2022 (Ley Devex) modifica normas de densificación. Permite viviendas adosadas en 14 comunas pilot del Gran Santiago.",
  },
  {
    id: "ds10_copropiedad",
    codigo: "Ley N°21.442/2022",
    titulo: "Nueva Ley de Copropiedad Inmobiliaria",
    categoria: "Urbanismo y Permisos",
    organismo: "MINVU / MINVU DOM",
    descripcion:
      "Reemplaza la Ley 19.537. Regula condominios (Tipo A: casas; Tipo B: edificios), constitución, asambleas, reglamentos y sanciones. Obliga a reservas de mantención mínimas.",
    vigencia: "2022",
    estado: "Vigente",
    notas_2026:
      "Reglamento complementario publicado en 2023. Proyectos nuevos en altura deben presentar el Manual de Uso y Mantención del edificio.",
  },

  // ══════════════════════ CONTRATOS Y LICITACIONES ═════════════════════════

  {
    id: "ley19886",
    codigo: "Ley N°19.886 (mod. 2021)",
    titulo: "Ley de Bases sobre Contratos Administrativos de Servicios",
    categoria: "Contratos y Licitaciones",
    organismo: "ChileCompra / BCN",
    descripcion:
      "Ley de Compras Públicas. Regula licitaciones públicas (LP), privadas (LL), trato directo y convenio marco. Umbral LP: >1.000 UTM (~$65M CLP 2026). Portal: mercadopublico.cl.",
    vigencia: "2003 mod.2021",
    estado: "Vigente",
    url_oficial: "https://www.mercadopublico.cl",
    modulo_obrapro: "/licitacion",
    notas_2026:
      "Reglamento vigente: DS 661/2024 del Ministerio de Hacienda (publicado el 12-dic-2024), que reemplazó al DS 250/2004. Algunas disposiciones entran en vigencia diferida: verifica el texto oficial.",
  },
  {
    id: "cch_contrato_tipo",
    codigo: "CChC — Contrato Tipo 2024",
    titulo: "Contrato Tipo de Construcción a Suma Alzada (CChC)",
    categoria: "Contratos y Licitaciones",
    organismo: "Cámara Chilena de la Construcción",
    descripcion:
      "Modelo de contrato privado con cláusulas estándar: alcance de obras, precio alzado, plazo, garantías, multas por atraso (0.1%/día hábil), reajuste UF y procedimiento de variaciones.",
    vigencia: "2024",
    estado: "Vigente",
    notas_2026:
      "La CChC actualiza bianualmente. Incluye cláusula de fuerza mayor específica para contingencias (COVID, huelgas, catástrofes naturales).",
  },
  {
    id: "contrato_por_adm",
    codigo: "Contrato por Administración Delegada",
    titulo: "Contrato a Costo Más Honorarios (Cost Plus Fee)",
    categoria: "Contratos y Licitaciones",
    organismo: "Derecho Civil Chileno (CC Art. 1999+)",
    descripcion:
      "Modalidad donde el mandante paga los costos reales de obra + un honorario fijo o porcentual (5-12%). Requiere rendición de cuentas mensual y libro de obra auditable.",
    vigencia: "Marco CC vigente",
    estado: "Vigente",
    notas_2026:
      "Usado en proyectos de remodelación con alta incertidumbre de alcance. Requiere presupuesto techo (Upset Price). Libro de obra es el documento clave de control.",
  },

  // ══════════════════════ PRESUPUESTO Y COSTOS ═════════════════════════════

  {
    id: "nch1156",
    codigo: "NCh 1156 Of.1999 (Partes 1 a 5)",
    titulo: "Construcción — Especificaciones técnicas — Ordenación y designación de partidas",
    categoria: "Presupuesto y Costos",
    organismo: "INN",
    descripcion:
      "Ordena y designa las partidas de las especificaciones técnicas de obras de edificación. La Parte 4 trata las instalaciones. NO fija porcentajes de gastos generales, imprevistos, utilidad ni IVA: esos son parámetros de ObraPro/contrato.",
    vigencia: "Of.1999 — verificar versión vigente con el INN",
    estado: "En Revisión",
    modulo_obrapro: "APU + Presupuesto Maestro",
    notas_2026:
      "Verificado contra el texto de la Parte 4 (Instalaciones). La versión vigente y el contenido de las demás partes quedan por verificar con el INN.",
  },
  {
    id: "nch353",
    codigo: "NCh 353:1972",
    titulo: "Cubicaciones de Obras — Reglas de Medición",
    categoria: "Presupuesto y Costos",
    organismo: "INN",
    descripcion:
      "Criterios de cubicación y medición de partidas de construcción. Define mermas estándar: tierra 20-45%, madera 5-10%, áridos 5-15%. Base del factor merma en motores APU.",
    vigencia: "1972 (vigente)",
    estado: "Vigente",
    modulo_obrapro: "Motor APU (factores merma)",
  },
  {
    id: "cci_ine",
    codigo: "Índice de Costos de la Construcción (INE)",
    titulo: "IPC Construcción — Publicación Mensual INE",
    categoria: "Presupuesto y Costos",
    organismo: "INE Chile",
    descripcion:
      "Índice mensual que mide la variación de costos de mano de obra, materiales y subcontratos de construcción. Base para cláusulas de reajuste de contratos indexados a IPC o UF.",
    vigencia: "Publicación mensual",
    estado: "Vigente",
    url_oficial: "https://www.ine.cl",
    notas_2026:
      "CCI acumulado 2025-2026: ~4.2% (estimado). MINVU usa el IPC-CCI para reajuste de contratos de vivienda pública.",
  },

  // ══════════════════════ AMBIENTAL Y SUSTENTABILIDAD ══════════════════════

  {
    id: "seia",
    codigo: "Ley N°19.300 (SEIA vigente)",
    titulo:
      "Ley de Bases del Medio Ambiente — Sistema de Evaluación de Impacto Ambiental",
    categoria: "Ambiental y Sustentabilidad",
    organismo: "SEA (Servicio de Evaluación Ambiental)",
    descripcion:
      "Proyectos que requieren EIA o DIA según Art. 10: edificios>5000 m² en zona saturada, proyectos inmobiliarios>60 ha, obras en áreas protegidas. Plazos: DIA 60 días; EIA 120 días.",
    vigencia: "1994 mod.2010 (Ley 20.417)",
    estado: "Vigente",
    url_oficial: "https://www.sea.gob.cl",
    notas_2026:
      "Ley 21.455/2022 (Cambio Climático) introduce nuevas obligaciones de adaptación para proyectos costeros e infraestructura crítica.",
  },
  {
    id: "nch3262",
    codigo: "NCh 3262:2012",
    titulo: "Sustentabilidad en la Construcción — Terminología",
    categoria: "Ambiental y Sustentabilidad",
    organismo: "INN",
    descripcion:
      "Vocabulario y definiciones de sustentabilidad en construcción: ciclo de vida, huella de carbono, materiales reciclados y certificación LEED/BREEAM/CES.",
    vigencia: "2012",
    estado: "Vigente",
  },
  {
    id: "ces_chile",
    codigo: "CES Chile — LGUC mod.2022",
    titulo: "Certificación Edificio Sustentable (CES) — Chile",
    categoria: "Ambiental y Sustentabilidad",
    organismo: "CDT / MINVU",
    descripcion:
      "Sistema voluntario de certificación para edificios en Chile: agua, energía, residuos, transporte. Las municipalidades pueden exigirla como requisito para permisos en zonas PROT.",
    vigencia: "Sistema activo 2022+",
    estado: "Vigente",
    notas_2026:
      "CDT publicó versión 2.0 en 2024 con nuevos criterios de circularidad y adaptación climática.",
  },

  // ══════════════════════ SUELOS Y GEOTECNIA ════════════════════════════════

  {
    id: "nch3171",
    codigo: "NCh 3171:2010",
    titulo: "Geotecnia — Exploración y Muestreo del Subsuelo",
    categoria: "Suelos y Geotecnia",
    organismo: "INN",
    descripcion:
      "Metodología de calicatas, sondajes, SPT (Standard Penetration Test) y ensayos de campo. Frecuencia mínima de muestreo según área del proyecto (1 sondaje × 500 m²).",
    vigencia: "2010",
    estado: "Vigente",
    notas_2026:
      "Complementar con NCh433 para clasificación de suelos sísmicos (NSPT/Vs30).",
  },
  {
    id: "mcv_vol5",
    codigo: "Manual de Carreteras Vol.5 (MOP 2020)",
    titulo: "Suelos, Geología, Estudios Geotécnicos — MOP",
    categoria: "Suelos y Geotecnia",
    organismo: "MOP",
    descripcion:
      "Clasificación y diseño geotécnico para infraestructura vial: CBR mínimo para base (≥80%), sub-base (≥25%), subrasante (≥8%). Límites de Atterberg, Proctor modificado y cono de arena.",
    vigencia: "2020",
    estado: "Vigente",
    modulo_obrapro: "/licitacion — Mecánica de Suelos",
  },

  // ══════════════════════ INCENDIO ══════════════════════════════════════════

  {
    id: "oguc_incendio",
    codigo: "OGUC Cap. 4.3 / DS N°18/2009 MINVU",
    titulo: "Condiciones de Seguridad contra Incendio en Edificios",
    categoria: "Incendio",
    organismo: "MINVU / USACH",
    descripcion:
      "Resistencia al fuego (RF) de elementos estructurales y de compartimentación según destino y altura: RF60, RF90, RF120. Distancias de evacuación, anchuras de escaleras y sistemas activos (rociadores).",
    vigencia: "2009 (mod.2020)",
    estado: "Vigente",
    notas_2026:
      "DS 56/2024 MINVU actualiza requisitos de escaleras de evacuación y presurización en edificios de altura.",
  },
  {
    id: "nfpa13_chile",
    codigo: "NCh/NFPA 13 (adoptada)",
    titulo: "Instalación de Sistemas de Rociadores Automáticos",
    categoria: "Incendio",
    organismo: "NFPA / INN",
    descripcion:
      "Norma técnica para sistemas de rociadores. Obligatorio para edificios de uso público >3000 m², hospitales, hoteles y bodegas. Adoptada por referencia en la OGUC.",
    vigencia: "NFPA 13-2022",
    estado: "Vigente",
  },

  // ══════════════════════ DISCAPACIDAD Y ACCESIBILIDAD ══════════════════════

  {
    id: "ley20422",
    codigo: "Ley N°20.422/2010",
    titulo:
      "Normas sobre Igualdad de Oportunidades e Inclusión Social de Personas con Discapacidad",
    categoria: "Discapacidad y Accesibilidad",
    organismo: "SENADIS / MINVU",
    descripcion:
      "Exige accesibilidad universal en edificios de uso público y proyectos con financiamiento estatal. Rampa máx. 8%, ancho mínimo 90cm, espacios de rotación 150×150cm, señalética Braille.",
    vigencia: "2010",
    estado: "Vigente",
    notas_2026:
      "OGUC Art. 4.1.7 especifica los requisitos técnicos de accesibilidad. Municipalidades exigen cumplimiento como condición para permiso de edificación.",
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const CATEGORIAS_NORMATIVA = [
  "Todas",
  "Estructural",
  "Eléctrico",
  "Sanitario",
  "Gas",
  "Térmico",
  "Seguridad e Higiene",
  "Urbanismo y Permisos",
  "Contratos y Licitaciones",
  "Presupuesto y Costos",
  "Ambiental y Sustentabilidad",
  "Suelos y Geotecnia",
  "Incendio",
  "Discapacidad y Accesibilidad",
] as const;

export function getNormativasPorCategoria(cat: string): Normativa[] {
  if (cat === "Todas") return NORMATIVA_CHILENA_2026;
  return NORMATIVA_CHILENA_2026.filter((n) => n.categoria === cat);
}

export function getNormativaConMotor(): Normativa[] {
  return NORMATIVA_CHILENA_2026.filter((n) => n.modulo_obrapro);
}

export function buscarNormativa(q: string): Normativa[] {
  const n = q
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
  return NORMATIVA_CHILENA_2026.filter((norm) =>
    [
      norm.codigo,
      norm.titulo,
      norm.descripcion,
      norm.organismo,
      norm.categoria,
    ].some((s) =>
      s
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .includes(n),
    ),
  );
}
