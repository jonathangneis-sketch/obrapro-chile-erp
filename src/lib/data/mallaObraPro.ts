export interface Unidad {
  id: number;
  nombre: string;
  documentos: {
    nombre: string;
    tipo: "pdf" | "excel" | "dwg" | "word";
    url?: string;
  }[];
  cuestionario?: { pregunta: string; opciones: string[]; respuesta: number }[];
}

export interface Asignatura {
  codigo: string;
  nombre: string;
  semestre: number;
  descripcion: string;
  unidades?: Unidad[];
  /**
   * Códigos de asignaturas que deben estar aprobadas antes de tomar esta.
   *
   * ⚠ Agenda (oct-2026): está en la interfaz pero **vacío en todos los
   * registros de `MALLA_OBRAPRO`**. Sin él, ninguna validación de
   * prerrequisitos puede ser correcta — devolver `true` para todo equivale a
   * decir que no existe la materia. `AcademyEngine.canTakeCourse` devuelve
   * `sin_datos` mientras tanto, en vez de mentir.
   *
   * Llenar esto es una decisión curricular, no técnica: la debe tomar quien
   * conoce el plan de estudios.
   */
  prerrequisitos?: string[];
}

export const MALLA_OBRAPRO: Asignatura[] = [
  // SEMESTRE 1
  {
    codigo: "OP-101",
    nombre: "Principios de Construcción Civil",
    semestre: 1,
    descripcion:
      "Fundamentos físicos y químicos aplicados a los procesos constructivos.",
  },
  {
    codigo: "OP-102",
    nombre: "Materiales de Construcción",
    semestre: 1,
    descripcion:
      "Estudio de propiedades físicas y mecánicas de los materiales básicos.",
  },
  {
    codigo: "OP-103",
    nombre: "Interpretación de Planos",
    semestre: 1,
    descripcion:
      "Lectura e interpretación técnica de planimetría de arquitectura y estructuras.",
    unidades: [
      {
        id: 1,
        nombre: "Simbología y Escalas",
        documentos: [
          { nombre: "Guía de Simbología NCh677.pdf", tipo: "pdf" },
          { nombre: "Plantilla de Escalas.dwg", tipo: "dwg" },
        ],
        cuestionario: [
          {
            pregunta:
              "¿Qué escala se utiliza comúnmente para detalles constructivos?",
            opciones: ["1:100", "1:50", "1:10", "1:500"],
            respuesta: 2,
          },
        ],
      },
    ],
  },
  {
    codigo: "OP-104",
    nombre: "Seguridad y Salud Ocupacional",
    semestre: 1,
    descripcion:
      "Normativas DS N°594 de prevención de riesgos y seguridad en obra.",
  },
  {
    codigo: "OP-105",
    nombre: "Matemáticas Aplicadas",
    semestre: 1,
    descripcion:
      "Álgebra y trigonometría aplicadas a la ingeniería de la construcción.",
  },

  // SEMESTRE 2
  {
    codigo: "OP-201",
    nombre: "Administración de Proyectos",
    semestre: 2,
    descripcion:
      "Principios de gestión administrativa aplicados a la empresa constructora.",
  },
  {
    codigo: "OP-202",
    nombre: "Cubicación y Presupuesto",
    semestre: 2,
    descripcion:
      "Cuantificación de partidas y análisis de precios unitarios NCh 1156.",
    unidades: [
      {
        id: 1,
        nombre: "Cubicación NCh 353",
        documentos: [
          { nombre: "NCh353_Medición.pdf", tipo: "pdf" },
          { nombre: "Planilla_Cubicacion.xlsx", tipo: "excel" },
        ],
        cuestionario: [
          {
            pregunta: "¿Cómo se mide el hormigón según NCh 353?",
            opciones: ["En m²", "En m³", "En kg", "En ml"],
            respuesta: 1,
          },
        ],
      },
      {
        id: 2,
        nombre: "APU — Análisis de Precios Unitarios",
        documentos: [{ nombre: "Guía_APU_NCh1156.pdf", tipo: "pdf" }],
        cuestionario: [
          {
            pregunta: "El APU incluye:",
            opciones: [
              "Solo materiales",
              "Materiales + Mano de Obra",
              "Solo mano de obra",
              "Equipos + transporte",
            ],
            respuesta: 1,
          },
        ],
      },
    ],
  },
  {
    codigo: "OP-203",
    nombre: "Topografía Básica",
    semestre: 2,
    descripcion: "Levantamiento topográfico, nivelación y replanteo en obra.",
  },
  {
    codigo: "OP-204",
    nombre: "Dibujo Técnico y BIM",
    semestre: 2,
    descripcion:
      "Modelado de información de construcción y planimetría técnica.",
  },

  // SEMESTRE 3
  {
    codigo: "OP-301",
    nombre: "Mecánica de Suelos",
    semestre: 3,
    descripcion:
      "Clasificación USCS, Terzaghi, SPT y fundaciones según NCh 1508.",
  },
  {
    codigo: "OP-302",
    nombre: "Hormigón Armado",
    semestre: 3,
    descripcion:
      "Diseño de elementos de hormigón armado según NCh 430 y ACI 318.",
  },
  {
    codigo: "OP-303",
    nombre: "Instalaciones Eléctricas",
    semestre: 3,
    descripcion: "Instalaciones de baja tensión según RIC N°4 SEC Chile.",
    unidades: [
      {
        id: 1,
        nombre: "RIC N°4 — Cuadro de Cargas",
        documentos: [
          { nombre: "RIC_N4_SEC.pdf", tipo: "pdf" },
          { nombre: "Planilla_Cuadro_Cargas.xlsx", tipo: "excel" },
        ],
        cuestionario: [
          {
            pregunta: "¿Qué factor de simultaneidad aplica SEC para vivienda?",
            opciones: ["0.5", "0.7", "1.0", "0.9"],
            respuesta: 1,
          },
        ],
      },
    ],
  },
  {
    codigo: "OP-304",
    nombre: "Instalaciones Sanitarias",
    semestre: 3,
    descripcion: "Agua potable y alcantarillado según NCh 2485 y RIDDA.",
  },

  // SEMESTRE 4
  {
    codigo: "OP-401",
    nombre: "Estructuras Metálicas",
    semestre: 4,
    descripcion: "Diseño de estructuras de acero según NCh 427 y AISC 360.",
  },
  {
    codigo: "OP-402",
    nombre: "Diseño Sísmico",
    semestre: 4,
    descripcion:
      "Análisis sísmico según NCh433.Of1996 Mod.2009 (DS61/2011) y DS N°61.",
  },
  {
    codigo: "OP-403",
    nombre: "Instalaciones de Gas",
    semestre: 4,
    descripcion: "Red de gas interior según DS N°66/GN y DS N°20/GLP SEC.",
  },
  {
    codigo: "OP-404",
    nombre: "Programación de Obras",
    semestre: 4,
    descripcion: "Carta Gantt, CPM, ruta crítica y control de avance.",
  },

  // SEMESTRE 5
  {
    codigo: "OP-501",
    nombre: "Gestión de Calidad en Construcción",
    semestre: 5,
    descripcion:
      "NCh-ISO 9001, ITO y control de calidad de materiales y procesos.",
  },
  {
    codigo: "OP-502",
    nombre: "Permisos de Edificación",
    semestre: 5,
    descripcion: "OGUC, MINVU y tramitación de permisos municipales.",
  },
  {
    codigo: "OP-503",
    nombre: "Licitaciones Públicas",
    semestre: 5,
    descripcion: "Mercado Público, pliegos, propuestas y contratos de obra.",
  },
  {
    codigo: "OP-504",
    nombre: "Térmica en Edificios",
    semestre: 5,
    descripcion: "Transmitancia térmica U, condensación y OGUC 4.1.10 NCh 853.",
  },

  // SEMESTRE 6
  {
    codigo: "OP-601",
    nombre: "Proyecto de Título",
    semestre: 6,
    descripcion:
      "Proyecto integral de diseño, presupuesto y planificación de obra.",
  },
  {
    codigo: "OP-602",
    nombre: "Práctica Profesional",
    semestre: 6,
    descripcion: "Experiencia en terreno en empresa constructora o consultora.",
  },
];
