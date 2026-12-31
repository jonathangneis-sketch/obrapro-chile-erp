import { fechaISOChile } from "@/lib/utils/fechaChile";
/**
 * Registro de vigencias y trazabilidad de normas legales — ObraPro Chile
 *
 * Fuente única de verdad sobre las normas técnicas, reglamentarias y laborales
 * citadas en el sistema.
 *
 * Regla de honestidad del producto:
 * - Una norma solo tiene estado 'vigente' si fue contrastada formalmente contra
 *   el texto consolidado oficial (BCN LeyChile, SEC, MINVU, DT) a la fecha de última
 *   verificación.
 * - Toda norma no contrastada queda en estado 'verificar'.
 * - Ninguna cifra o exigencia normativa se inventa ni se rellena con supuestos.
 */

export type TipoNormaLegal =
  | "ley"
  | "decreto"
  | "pliego_ric"
  | "norma_chilena"
  | "ordenanza"
  | "resolucion";

export type EstadoNormaLegal =
  | "vigente"
  | "derogada"
  | "por_entrar_en_vigencia"
  | "verificar";

export type EspecialidadNorma =
  | "electrica"
  | "rrhh"
  | "sanitaria"
  | "gas"
  | "termica"
  | "general";

export interface ArticuloCitado {
  readonly articulo: string;
  readonly uso: string;
}

export interface ProximoCambioNorma {
  readonly fecha: string; // AAAA-MM-DD
  readonly descripcion: string;
}

export interface NormaLegal {
  readonly id: string;
  readonly tipo: TipoNormaLegal;
  readonly denominacionOficial: string;
  readonly numeroAnio: string;
  readonly organismoEmisor: string;
  readonly fechaPublicacion: string; // AAAA-MM-DD
  readonly fechaVigencia: string; // AAAA-MM-DD
  readonly estado: EstadoNormaLegal;
  readonly ultimaVerificacion: string; // AAAA-MM-DD
  readonly urlFuenteOficial: string;
  readonly articulosCitados: readonly ArticuloCitado[];
  readonly especialidad: EspecialidadNorma;
  readonly proximoCambio?: {
    readonly fecha: string;
    readonly descripcion: string;
  };
}

export const REGISTRO_NORMAS_VIGENTES: readonly NormaLegal[] = [
  // ─── 1. DS 92/1983 (Minería / SEC) ──────────────────────────────────────────
  {
    id: "ds-92-1983",
    tipo: "decreto",
    denominacionOficial:
      "Reglamento de Instaladores Eléctricos y de Electricistas de Recintos de Espectáculos Públicos",
    numeroAnio: "DS N°92/1983",
    organismoEmisor: "Ministerio de Minería / SEC",
    fechaPublicacion: "1983-11-22",
    fechaVigencia: "1983-11-22",
    estado: "vigente",
    ultimaVerificacion: "2026-11-01",
    urlFuenteOficial: "https://www.bcn.cl/leychile/navegar?idNorma=12140",
    articulosCitados: [
      {
        articulo: "Art. 6°",
        uso: "Clasificación de instalaciones eléctricas de consumo en tipos A, B, C1, C2, D, E, F y G según tensión, potencia y recintos.",
      },
      {
        articulo: "Art. 7°",
        uso: "Alcance y atribuciones por clase de instalador (A, B, C y D) para proyectar, ejecutar o dirigir cada tipo de instalación.",
      },
      {
        articulo: "Art. 8°",
        uso: "Requisitos de titulación profesional o técnica exigidos para la obtención de licencias clases A, B, C y D.",
      },
    ],
    especialidad: "electrica",
  },

  // ─── 2. DS 8/2019 (Energía) ─────────────────────────────────────────────────
  {
    id: "ds-8-2019",
    tipo: "decreto",
    denominacionOficial:
      "Reglamento de Seguridad de las Instalaciones de Consumo de Energía Eléctrica",
    numeroAnio: "DS N°8/2019",
    organismoEmisor: "Ministerio de Energía",
    fechaPublicacion: "2020-03-05",
    fechaVigencia: "2021-07-12",
    estado: "vigente",
    ultimaVerificacion: "2026-11-01",
    urlFuenteOficial: "https://www.bcn.cl/leychile/navegar?idNorma=1143003",
    articulosCitados: [
      {
        articulo: "Art. 8°",
        uso: "Exigencia de que el diseño y ejecución sean realizados por instaladores autorizados por la SEC según la clase de la instalación.",
      },
    ],
    especialidad: "electrica",
  },

  // ─── 3. Pliegos Técnicos Normativos RIC N°01 a RIC N°19 ──────────────────────
  {
    id: "ric-01-19",
    tipo: "pliego_ric",
    denominacionOficial:
      "Pliegos Técnicos Normativos RIC N°01 a RIC N°19 (Reglamento de Seguridad de Instalaciones de Consumo)",
    numeroAnio: "Res. Exenta N°33.877/2020",
    organismoEmisor: "Superintendencia de Electricidad y Combustibles (SEC)",
    fechaPublicacion: "2020-12-30",
    fechaVigencia: "2021-07-12",
    estado: "vigente",
    ultimaVerificacion: "2026-11-01",
    urlFuenteOficial:
      "https://www.sec.cl/normativas/electricidad/pliegos-tecnicos-normativos-ric/",
    articulosCitados: [
      {
        articulo: "RIC N°01 a RIC N°19",
        uso: "Diseño, empalmes, alimentadores, protecciones, puesta a tierra y verificación de instalaciones eléctricas.",
      },
      {
        articulo: "RIC N°18 5.2",
        uso: "Remisión obligatoria a las clases de licencia de instalador autorizadas.",
      },
      {
        articulo: "RIC N°18 6.2 y Anexo 18.4",
        uso: "Requisitos de la memoria explicativa y formatos de cuadros de carga y resumen.",
      },
      {
        articulo: "RIC N°19 9.1.4",
        uso: "Puesta en servicio y responsabilidades profesionales del instalador.",
      },
    ],
    especialidad: "electrica",
  },

  // ─── 4. Ley 21.830 (Ingreso Mínimo Mensual) ──────────────────────────────────
  {
    id: "ley-21830",
    tipo: "ley",
    denominacionOficial:
      "Reajuste del Ingreso Mínimo Mensual, asignaciones familiar y maternal, y subsidio familiar",
    numeroAnio: "Ley N°21.830",
    organismoEmisor: "Ministerio del Trabajo y Previsión Social",
    fechaPublicacion: "2026-06-22",
    fechaVigencia: "2026-05-01",
    estado: "vigente",
    ultimaVerificacion: "2026-11-01",
    urlFuenteOficial: "https://www.diariooficial.interior.gob.cl/publicaciones/2026/06/22/44481-B/01/2829298.pdf",
    articulosCitados: [
      {
        articulo: "Art. 1°",
        uso: "Ingreso mínimo mensual de $553.553 con efecto retroactivo desde el 1 de mayo de 2026 (ley publicada el 22 de junio de 2026; base de cálculo de gratificación legal art. 50 Código del Trabajo).",
      },
    ],
    especialidad: "rrhh",
    proximoCambio: {
      fecha: "2027-01-01",
      descripcion:
        "Reajuste por IPC mayo-diciembre 2026; decreto a más tardar el 15-01-2027.",
    },
  },

  // ─── 5. Ley 21.735 (Reforma Previsional - Cotización adicional del empleador) ─
  {
    id: "ley-21735",
    tipo: "ley",
    denominacionOficial:
      "Reforma al Sistema de Pensiones y creación del Fondo Previsional de Seguridad Social",
    numeroAnio: "Ley N°21.735",
    organismoEmisor: "Ministerio del Trabajo y Previsión Social",
    // D.O. 26-03-2025 según el historial de modificaciones del texto de la Ley
    // 19.728 de la Superintendencia de Pensiones (act. junio 2026), consultado
    // el 2026-12-11. Antes figuraba 2025-01-28 sin fuente.
    fechaPublicacion: "2025-03-26",
    // La cotización adicional del empleador empezó con las remuneraciones de
    // agosto de 2025 (1 %); desde agosto de 2026 es 3,5 % (incluye el SIS).
    fechaVigencia: "2025-08-01",
    estado: "vigente",
    ultimaVerificacion: "2026-12-11",
    urlFuenteOficial: "https://www.bcn.cl/leychile/navegar?idNorma=1210000",
    articulosCitados: [
      {
        articulo: "Cotización de cargo empleador",
        uso: "Cotización adicional previsional de cargo del empleador: 1 % desde las remuneraciones de agosto 2025, 3,5 % desde agosto 2026 (el SIS queda incluido) y escalones anuales cada agosto hasta 8,5 % en 2033. Calendario y fuentes en previredIndicadores.ts (REFORMA_TASAS_POR_PERIODO).",
      },
    ],
    especialidad: "rrhh",
    proximoCambio: {
      // Corregido 2026-12-11: el escalón es con las remuneraciones de agosto
      // de 2027 (1-ago-2027), no el 1-jul-2027. Fuente: Subsecretaría de
      // Previsión Social, "Nueva cotización del empleador"
      // (previsionsocial.gob.cl/wp-content/uploads/2025/08/REFORMA-DE-PENSIONES_NUEVA-COTIZACION-EMPLEADOR.pdf).
      fecha: "2027-08-01",
      descripcion:
        "Sube la cotización del empleador de 3,5 % a 4,25 % (0,25 % cuenta individual + 1,5 % rentabilidad protegida + 2,5 % seguro social); luego cada agosto hasta 8,5 % en agosto de 2033.",
    },
  },

  // ─── 6. Ley 21.561 (Jornada 42 horas) ───────────────────────────────────────
  {
    id: "ley-21561",
    tipo: "ley",
    denominacionOficial:
      "Modifica el Código del Trabajo con el objeto de reducir la jornada laboral ordinaria a 40 horas semanales",
    numeroAnio: "Ley N°21.561",
    organismoEmisor: "Ministerio del Trabajo y Previsión Social",
    fechaPublicacion: "2023-04-26",
    fechaVigencia: "2024-04-26",
    estado: "vigente",
    ultimaVerificacion: "2026-11-01",
    urlFuenteOficial: "https://www.bcn.cl/leychile/navegar?idNorma=1191060",
    articulosCitados: [
      {
        articulo: "Art. 22",
        uso: "Jornada ordinaria máxima semanal fijada en 42 horas en el régimen transitorio aplicable al año 2026.",
      },
    ],
    especialidad: "rrhh",
    proximoCambio: {
      fecha: "2028-04-26",
      descripcion: "La jornada ordinaria baja de 42 a 40 horas semanales.",
    },
  },

  // ─── 7. Ley 21.719 (Protección de Datos Personales) ──────────────────────────
  {
    id: "ley-21719",
    tipo: "ley",
    denominacionOficial:
      "Regula la protección y el tratamiento de los datos personales y crea la Agencia de Protección de Datos Personales",
    numeroAnio: "Ley N°21.719",
    organismoEmisor: "Ministerio de Hacienda",
    // Publicada en el D.O. el 13-12-2024 (así la fecha el enlace de la ficha BCN y la
    // síntesis del 11-12-2026); antes figuraba 2024-09-12 sin fuente.
    fechaPublicacion: "2024-12-13",
    // Ley 21.855 (D.O. 23-11-2026, promulgada 19-11-2026) reemplazó la fecha del
    // art. 1° transitorio ("primer día del mes 24 posterior a la publicación",
    // 1-dic-2026) por el 15 de octubre de 2027, y amplió el Consejo de la Agencia
    // de 3 a 5 miembros. No cambia obligaciones ni sanciones.
    // https://www.diariooficial.interior.gob.cl/publicaciones/2026/11/23/44606/01/2907953.pdf
    fechaVigencia: "2027-10-15",
    estado: "por_entrar_en_vigencia",
    // 11-12-2026: leído el texto de la Ley 21.855 en el Diario Oficial.
    ultimaVerificacion: "2026-12-11",
    urlFuenteOficial: "https://www.bcn.cl/leychile/navegar?idNorma=1206120",
    articulosCitados: [
      {
        articulo: "Título II y III",
        uso: "Principios de minimización, exactitud, conservación restringida y derechos ARCOP (acceso, rectificación, cancelación, oposición).",
      },
    ],
    especialidad: "general",
  },

  // ─── 7b. Resolución Ex. SII N°43/2002 (vidas útiles de activos fijos) ────────
  {
    id: "sii-reso-43-2002",
    tipo: "resolucion",
    denominacionOficial:
      "Fija la nueva Tabla de Vida Útil de los bienes físicos del activo inmovilizado para efectos de su depreciación (art. 31 N°5 de la Ley de Impuesto a la Renta)",
    numeroAnio: "Resolución Exenta SII N°43 de 2002",
    organismoEmisor: "Servicio de Impuestos Internos",
    fechaPublicacion: "2002-12-26",
    fechaVigencia: "2003-01-01",
    // Se deja en 'verificar': las secciones A y B se cargaron en
    // `domain/finanzas/depreciacion.ts` (archivo retirado en la limpieza de
    // dic-2026 por no estar conectado a ninguna pantalla; sigue en el historial
    // de git) desde una lectura automática de la página del SII (25-11-2026);
    // falta el cotejo humano contra el documento oficial y las modificaciones
    // posteriores (p. ej. Res. Ex. N°56/2021).
    estado: "verificar",
    ultimaVerificacion: "2026-11-25",
    urlFuenteOficial: "https://www.sii.cl/documentos/resoluciones/2002/reso43.htm",
    articulosCitados: [
      {
        articulo: "Secciones A y B",
        uso: "Vida útil normal de activos genéricos y de la industria de la construcción (maquinaria pesada, bombas, grupos electrógenos) en el módulo de depreciación.",
      },
    ],
    especialidad: "general",
  },

  // ─── DS 44 (gestión preventiva). Leídos los arts. 1 a 57 en el Diario Oficial el
  // 2026-12-30; faltan los arts. 58 a 72 y las tablas de los arts. 54 y 55. El
  // art. 72 se cita por el Formulario Único de Fiscalización. Por eso «verificar».
  {
    id: "ds-44-2024",
    tipo: "decreto",
    denominacionOficial: "Reglamento sobre gestión preventiva de los riesgos laborales para un entorno de trabajo seguro y saludable",
    numeroAnio: "DS N°44/2024",
    organismoEmisor: "Ministerio del Trabajo y Previsión Social",
    fechaPublicacion: "2024-07-27",
    fechaVigencia: "2025-02-01",
    estado: "verificar",
    ultimaVerificacion: "2026-12-30",
    urlFuenteOficial: "https://www.diariooficial.interior.gob.cl/publicaciones/2024/07/27/43910/01/2523218.pdf",
    articulosCitados: [
      { articulo: "Art. 13", uso: "Capacitación de al menos 1 hora sobre uso y mantención de EPP, reforzada cada año, con cada ingreso y al cambiar el tipo de EPP; se registran asistentes, relatores y evaluación." },
      { articulo: "Art. 15", uso: "Información de riesgos antes de iniciar labores y ante cambios de proceso, tecnología, materiales o sustancias." },
      { articulo: "Art. 16", uso: "Capacitación de al menos 8 horas, con periodicidad que no exceda dos años." },
      { articulo: "Art. 72", uso: "Registro y respaldo documental de la gestión de riesgos." },
    ],
    especialidad: "rrhh",
  },

  // ─── 8. Normas adicionales citadas en el repo (Estado: verificar) ───────────
  {
    id: "oguc-ds-47-1992",
    tipo: "ordenanza",
    denominacionOficial:
      "Ordenanza General de Urbanismo y Construcciones (OGUC)",
    numeroAnio: "DS N°47/1992",
    organismoEmisor: "Ministerio de Vivienda y Urbanismo (MINVU)",
    fechaPublicacion: "1992-05-19",
    fechaVigencia: "1992-05-19",
    estado: "vigente",
    ultimaVerificacion: "2026-11-06",
    urlFuenteOficial: "https://www.bcn.cl/leychile/navegar?idNorma=8201",
    articulosCitados: [
      {
        articulo: "Art. 4.1.10 (texto del DS N°15 V. y U., D.O. 27-05-2024, vigente desde 28-11-2025)",
        uso: "Exigencias de acondicionamiento térmico de la envolvente por zona térmica A a I (NCh1079:2019). Fuente del cotejo: MINVU, «Nueva Reglamentación Térmica».",
      },
    ],
    especialidad: "termica",
  },
  {
    id: "ridaa-ds-50-2002",
    tipo: "decreto",
    denominacionOficial:
      "Reglamento de Instalaciones Domiciliarias de Agua Potable y de Alcantarillado (RIDAA)",
    numeroAnio: "DS N°50/2002",
    organismoEmisor: "Ministerio de Obras Públicas (MOP)",
    fechaPublicacion: "2003-01-28",
    fechaVigencia: "2003-01-28",
    estado: "verificar",
    ultimaVerificacion: "2026-11-01",
    urlFuenteOficial: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
    articulosCitados: [
      {
        articulo: "Título V",
        uso: "Cálculo de gastos instalados y máximos probables de agua potable y unidades de equivalencia hidráulica de alcantarillado.",
      },
    ],
    especialidad: "sanitaria",
  },
  {
    id: "ds-66-2007",
    tipo: "decreto",
    denominacionOficial:
      "Reglamento de Instalaciones Interiores y Medidores de Gas",
    numeroAnio: "DS N°66/2007",
    organismoEmisor: "Ministerio de Economía, Fomento y Reconstrucción / SEC",
    fechaPublicacion: "2007-11-13",
    fechaVigencia: "2008-05-13",
    estado: "vigente",
    ultimaVerificacion: "2026-11-06",
    urlFuenteOficial: "https://www.bcn.cl/leychile/navegar?idNorma=266555",
    articulosCitados: [
      {
        articulo: "Título III y IV",
        uso: "Trazado, dimensionamiento de tuberías, ventilación y evacuación de productos de la combustión.",
      },
      {
        articulo: "Arts. 23 y 45.4 (modificados por D. N°13/2026 de Energía, D.O. 10-08-2026)",
        uso: "Tuberías multicapa con capa central de aluminio: manual del fabricante, instalación y dimensionamiento según el fabricante.",
      },
    ],
    especialidad: "gas",
  },
  {
    id: "nch-853-2007",
    tipo: "norma_chilena",
    denominacionOficial:
      "Acondicionamiento térmico - Envolvente térmica de edificios - Cálculo de resistencias y transmitancias térmicas",
    numeroAnio: "NCh853:2007",
    organismoEmisor: "Instituto Nacional de Normalización (INN)",
    fechaPublicacion: "2007-06-20",
    fechaVigencia: "2007-06-20",
    // Reemplazada como norma oficial por NCh 853:2021 desde el 27-11-2025
    // (D.Ex. N°40 V. y U. 2025, D.O. 10-05-2025). Ver ficha nch-853-2021.
    estado: "derogada",
    ultimaVerificacion: "2026-11-06",
    urlFuenteOficial:
      "https://www.diariooficial.interior.gob.cl/publicaciones/2025/05/10/44145/01/2642356.pdf",
    articulosCitados: [
      {
        articulo: "Cláusulas 5 y 6",
        uso: "Fórmulas de cálculo de transmitancia térmica U para elementos constructivos complejos.",
      },
    ],
    especialidad: "termica",
  },
  {
    id: "nch-853-2021",
    tipo: "norma_chilena",
    denominacionOficial:
      "Acondicionamiento térmico - Envolvente térmica de edificios - Métodos de cálculo",
    numeroAnio: "NCh853:2021",
    organismoEmisor: "Instituto Nacional de Normalización (INN) / declarada oficial por MINVU",
    // Fecha de publicación en el Diario Oficial del decreto que la declara
    // norma oficial (D.Ex. N°40 V. y U., 30-04-2025); rige desde 27-11-2025.
    fechaPublicacion: "2025-05-10",
    fechaVigencia: "2025-11-27",
    estado: "vigente",
    ultimaVerificacion: "2026-11-06",
    urlFuenteOficial:
      "https://www.diariooficial.interior.gob.cl/publicaciones/2025/05/10/44145/01/2642356.pdf",
    articulosCitados: [
      {
        articulo: "Métodos de cálculo",
        uso: "Cálculo de resistencias y transmitancias térmicas U de los elementos de la envolvente (motor térmico y memoria).",
      },
    ],
    especialidad: "termica",
  },
  {
    id: "nch-1079-2008",
    tipo: "norma_chilena",
    denominacionOficial:
      "Arquitectura y construcción - Zonificación climático habitacional para Chile y recomendaciones para el diseño arquitectónico",
    numeroAnio: "NCh1079:2008",
    organismoEmisor: "Instituto Nacional de Normalización (INN)",
    fechaPublicacion: "2008-10-15",
    fechaVigencia: "2008-10-15",
    estado: "verificar",
    ultimaVerificacion: "2026-11-01",
    urlFuenteOficial: "https://www.inn.cl",
    articulosCitados: [
      {
        articulo: "Zonas climáticas 1 a 9",
        uso: "Determinación de la zona térmica según la comuna del proyecto.",
      },
    ],
    especialidad: "termica",
  },
  {
    id: "nch-2485-2000",
    tipo: "norma_chilena",
    denominacionOficial:
      "Instalaciones domiciliarias de agua potable - Diseño y cálculo",
    numeroAnio: "NCh2485:2000",
    organismoEmisor: "Instituto Nacional de Normalización (INN)",
    fechaPublicacion: "2000-08-30",
    fechaVigencia: "2000-08-30",
    estado: "verificar",
    ultimaVerificacion: "2026-11-01",
    urlFuenteOficial: "https://www.inn.cl",
    articulosCitados: [
      {
        articulo: "Cláusula 6",
        uso: "Velocidades máximas, pérdidas de carga y presión mínima en artefactos desfavorables.",
      },
    ],
    especialidad: "sanitaria",
  },
  {
    id: "nch-1105-1999",
    tipo: "norma_chilena",
    denominacionOficial:
      "Ingeniería sanitaria - Alcantarillado de aguas residuales - Diseño y cálculo de redes",
    numeroAnio: "NCh1105:1999",
    organismoEmisor: "Instituto Nacional de Normalización (INN)",
    fechaPublicacion: "1999-12-28",
    fechaVigencia: "1999-12-28",
    estado: "verificar",
    ultimaVerificacion: "2026-11-01",
    urlFuenteOficial: "https://www.inn.cl",
    articulosCitados: [
      {
        articulo: "Cláusula 5",
        uso: "Pendientes mínimas, diámetros y autolimpieza en colectores sanitarios.",
      },
    ],
    especialidad: "sanitaria",
  },
];

export interface NormaPorEntrarEnVigencia extends NormaLegal {
  readonly diasRestantes: number;
}

export interface ReporteVigencias {
  readonly fechaReferencia: string;
  readonly vigentesAlDia: readonly NormaLegal[];
  readonly porEntrarEnVigencia: readonly NormaPorEntrarEnVigencia[];
  readonly pendientesVerificacion: readonly NormaLegal[];
  readonly derogadas: readonly NormaLegal[];
  readonly desactualizadas: readonly NormaLegal[];
  readonly conCambioProximo: readonly NormaPorEntrarEnVigencia[];
  readonly resumen: {
    readonly total: number;
    readonly vigentes: number;
    readonly porEntrar: number;
    readonly verificar: number;
    readonly derogadas: number;
    readonly desactualizadas: number;
  };
  readonly especialidades: Record<
    EspecialidadNorma,
    {
      readonly todasVerificadas: boolean;
      readonly estadoGlobal: "verificada" | "por_verificar";
      readonly leyendaPie: string;
    }
  >;
}

const MS_POR_DIA = 24 * 60 * 60 * 1000;

function parsearFechaUTC(iso: string): Date {
  const [anio, mes, dia] = iso.split("-").map(Number);
  return new Date(Date.UTC(anio, (mes ?? 1) - 1, dia ?? 1));
}

function formatearFechaDDMMAAAA(iso: string): string {
  const [anio, mes, dia] = iso.split("-");
  return `${dia}-${mes}-${anio}`;
}

/**
 * Función pura que audita y categoriza el registro de normas legales contra una fecha de referencia.
 */
export function verificarRegistro(
  fechaReferencia: string = fechaISOChile(),
  normas: readonly NormaLegal[] = REGISTRO_NORMAS_VIGENTES,
): ReporteVigencias {
  const refTime = parsearFechaUTC(fechaReferencia).getTime();

  const vigentesAlDia: NormaLegal[] = [];
  const porEntrarEnVigencia: NormaPorEntrarEnVigencia[] = [];
  const pendientesVerificacion: NormaLegal[] = [];
  const derogadas: NormaLegal[] = [];
  const desactualizadas: NormaLegal[] = [];
  const conCambioProximo: NormaPorEntrarEnVigencia[] = [];

  for (const n of normas) {
    if (n.proximoCambio?.fecha) {
      const cambioTime = parsearFechaUTC(n.proximoCambio.fecha).getTime();
      const diasRestantes = Math.ceil((cambioTime - refTime) / MS_POR_DIA);
      if (diasRestantes >= 0 && diasRestantes <= 30) {
        conCambioProximo.push({ ...n, diasRestantes });
      }
    }

    if (n.estado === "verificar") {
      pendientesVerificacion.push(n);
      continue;
    }
    if (n.estado === "derogada") {
      derogadas.push(n);
      continue;
    }
    const vigenciaTime = parsearFechaUTC(n.fechaVigencia).getTime();
    if (vigenciaTime > refTime || n.estado === "por_entrar_en_vigencia") {
      const diasRestantes = Math.max(
        0,
        Math.ceil((vigenciaTime - refTime) / MS_POR_DIA),
      );
      porEntrarEnVigencia.push({ ...n, diasRestantes });
    } else {
      const ultimaVerifTime = parsearFechaUTC(n.ultimaVerificacion).getTime();
      const diasDesdeVerif = Math.round((refTime - ultimaVerifTime) / MS_POR_DIA);
      if (diasDesdeVerif > 90) {
        desactualizadas.push(n);
      } else {
        vigentesAlDia.push(n);
      }
    }
  }

  const especialidadesKeys: EspecialidadNorma[] = [
    "electrica",
    "rrhh",
    "sanitaria",
    "gas",
    "termica",
    "general",
  ];

  const especialidades = {} as Record<
    EspecialidadNorma,
    {
      readonly todasVerificadas: boolean;
      readonly estadoGlobal: "verificada" | "por_verificar";
      readonly leyendaPie: string;
    }
  >;

  for (const esp of especialidadesKeys) {
    const normasEsp = normas.filter((n) => n.especialidad === esp);
    const tienePendientes = normasEsp.some((n) => {
      if (n.estado === "verificar" || n.estado === "por_entrar_en_vigencia") {
        return true;
      }
      const vigenciaTime = parsearFechaUTC(n.fechaVigencia).getTime();
      if (vigenciaTime > refTime) {
        return true;
      }
      if (n.estado === "vigente") {
        const diasDesdeVerif = Math.round(
          (refTime - parsearFechaUTC(n.ultimaVerificacion).getTime()) / MS_POR_DIA,
        );
        if (diasDesdeVerif > 90) {
          return true;
        }
      }
      return false;
    });
    const todasVerificadas = normasEsp.length > 0 && !tienePendientes;
    const estadoGlobal = todasVerificadas ? "verificada" : "por_verificar";
    const leyendaPie = todasVerificadas
      ? `Normativa verificada al ${formatearFechaDDMMAAAA(fechaReferencia)}`
      : "Normativa por verificar";

    especialidades[esp] = {
      todasVerificadas,
      estadoGlobal,
      leyendaPie,
    };
  }

  return {
    fechaReferencia,
    vigentesAlDia,
    porEntrarEnVigencia,
    pendientesVerificacion,
    derogadas,
    desactualizadas,
    conCambioProximo,
    resumen: {
      total: normas.length,
      vigentes: vigentesAlDia.length,
      porEntrar: porEntrarEnVigencia.length,
      verificar: pendientesVerificacion.length,
      derogadas: derogadas.length,
      desactualizadas: desactualizadas.length,
    },
    especialidades,
  };
}

/**
 * Devuelve la leyenda para el pie de página o portada de un documento según su especialidad.
 */
export function leyendaNormativaEspecialidad(
  especialidad: EspecialidadNorma,
  fechaReferencia: string = fechaISOChile(),
): string {
  const reporte = verificarRegistro(fechaReferencia);
  return reporte.especialidades[especialidad]?.leyendaPie ?? "Normativa por verificar";
}

