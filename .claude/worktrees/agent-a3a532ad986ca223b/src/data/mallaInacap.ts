export interface Unidad {
  id: number;
  nombre: string;
  documentos: { nombre: string; tipo: 'pdf' | 'excel' | 'dwg' | 'word'; url?: string }[];
  cuestionario?: { pregunta: string; opciones: string[]; respuesta: number }[];
}

export interface Asignatura {
  codigo: string;
  nombre: string;
  semestre: number;
  descripcion: string;
  unidades?: Unidad[];
}

export const MALLA_INACAP: Asignatura[] = [
  // SEMESTRE 1
  { codigo: "CCCC01", nombre: "Principios de Ciencias de la Construcción", semestre: 1, descripcion: "Fundamentos físicos y químicos aplicados a los procesos constructivos." },
  { codigo: "CCCM01", nombre: "Materiales de Construcción", semestre: 1, descripcion: "Estudio de las propiedades físicas y mecánicas de los materiales básicos." },
  { 
    codigo: "CCCP01", 
    nombre: "Taller de Interpretación de Planos", 
    semestre: 1, 
    descripcion: "Lectura e interpretación técnica de planimetría de arquitectura y estructuras.",
    unidades: [
      { 
        id: 1, 
        nombre: "Simbología y Escalas", 
        documentos: [
          { nombre: "Guía de Simbología NCh677.pdf", tipo: "pdf" },
          { nombre: "Plantilla de Escalas.dwg", tipo: "dwg" }
        ],
        cuestionario: [
          { pregunta: "¿Qué escala se utiliza comúnmente para detalles constructivos?", opciones: ["1:100", "1:50", "1:10", "1:500"], respuesta: 2 }
        ]
      }
    ]
  },
  { codigo: "CCCS01", nombre: "Seguridad y Salud Ocupacional", semestre: 1, descripcion: "Normativas de prevención de riesgos y seguridad en entornos de obra." },
  { codigo: "FGFC03", nombre: "Formación Ciudadana", semestre: 1, descripcion: "Ética, responsabilidad social y competencias ciudadanas." },
  { codigo: "MTAE02", nombre: "Resolución de Problemas en Álgebra", semestre: 1, descripcion: "Álgebra aplicada a la resolución de problemas técnicos de ingeniería." },

  // SEMESTRE 2
  { codigo: "ATAN01", nombre: "Administración", semestre: 2, descripcion: "Principios de gestión administrativa aplicados a la empresa constructora." },
  { codigo: "CCCM02", nombre: "Taller BIM", semestre: 2, descripcion: "Modelado básico de información de construcción mediante herramientas digitales." },
  { 
    codigo: "CCCP02", 
    nombre: "Taller de Cubicación y Presupuesto", 
    semestre: 2, 
    descripcion: "Cuantificación de partidas y análisis de precios unitarios.",
    unidades: [
      { 
        id: 1, 
        nombre: "Cubicación de Obra Gruesa", 
        documentos: [
          { nombre: "Formulario de Cubicación.xlsx", tipo: "excel" },
          { nombre: "Manual de Partidas.pdf", tipo: "pdf" }
        ]
      }
    ]
  },
  { codigo: "CCCP12", nombre: "Aspectos Legales y Contratos", semestre: 2, descripcion: "Legislación aplicada al sector construcción y gestión contractual." },
  { codigo: "CCCP22", nombre: "Obra Gruesa", semestre: 2, descripcion: "Procesos constructivos de fundaciones y estructuras soportantes." },
  { codigo: "CCCP32", nombre: "Terminaciones", semestre: 2, descripcion: "Sistemas de revestimientos, pavimentos y acabados finales." },
  { codigo: "MTFG01", nombre: "Funciones y Geometría", semestre: 2, descripcion: "Geometría analítica y funciones para el diseño de ingeniería." },

  // SEMESTRE 3
  { codigo: "CCCE13", nombre: "Electivo de Tendencias del Sector Productivo I", semestre: 3, descripcion: "Análisis de innovaciones tecnológicas en el sector productivo." },
  { codigo: "CCCP13", nombre: "Taller de Obras Civiles", semestre: 3, descripcion: "Prácticas operativas en obras de infraestructura civil." },
  { codigo: "CCCP23", nombre: "Calidad y Supervisión de Obras", semestre: 3, descripcion: "Control de procesos y gestión de estándares de calidad en terreno." },
  { codigo: "CCCP33", nombre: "Programación de Partidas", semestre: 3, descripcion: "Planificación temporal y secuenciación de actividades de construcción." },
  { codigo: "CCCS03", nombre: "Suelos y Hormigones", semestre: 3, descripcion: "Mecánica básica de suelos y tecnología avanzada del hormigón." },
  { codigo: "CCCT03", nombre: "Topografía de Obras", semestre: 3, descripcion: "Levantamientos y replanteos topográficos de precisión." },
  { codigo: "FGES01", nombre: "Inglés Inicial", semestre: 3, descripcion: "Inglés básico para comunicación en entornos profesionales." },

  // SEMESTRE 4
  { 
    codigo: "CCCD04", 
    nombre: "Instalaciones Eléctricas", 
    semestre: 4, 
    descripcion: "Diseño y cálculo de redes eléctricas según norma RIC.",
    unidades: [
      {
        id: 1,
        nombre: "Alumbrado y Potencia",
        documentos: [{ nombre: "Manual de Instalador.pdf", tipo: "pdf" }]
      }
    ]
  },
  { codigo: "CCCE24", nombre: "Electivo de Tendencias del Sector Productivo II", semestre: 4, descripcion: "Profundización en tendencias tecnológicas emergentes." },
  { codigo: "CCCH14", nombre: "Proyecto Integrado", semestre: 4, descripcion: "Taller transversal de integración de especialidades técnicas." },
  { codigo: "CCCI04", nombre: "Instalaciones Sanitarias", semestre: 4, descripcion: "Diseño de redes de agua potable y alcantarillado bajo norma RIDDA." },
  { codigo: "CCCM04", nombre: "Diseño, Instalación y Mantenimiento de Gas", semestre: 4, descripcion: "Protocolos de seguridad y diseño de redes de gas según SEC." },
  { codigo: "CCCS04", nombre: "Construcción Sustentable", semestre: 4, descripcion: "Eficiencia energética y estrategias de construcción amigables con el medio ambiente." },
  { codigo: "FICE01", nombre: "Creación de empresas", semestre: 4, descripcion: "Modelos de negocio y emprendimiento en el sector construcción." },

  // SEMESTRE 5
  { codigo: "ATGP01", nombre: "Gestión de Personas", semestre: 5, descripcion: "Liderazgo y manejo de equipos humanos en entornos de alta exigencia." },
  { 
    codigo: "CBCD01", 
    nombre: "Cálculo Diferencial", 
    semestre: 5, 
    descripcion: "Análisis de funciones y cálculo infinitesimal aplicado a ingeniería.",
    unidades: [
      {
        id: 1,
        nombre: "Derivadas y Aplicaciones",
        documentos: [{ nombre: "Guía de Derivadas.pdf", tipo: "pdf" }],
        cuestionario: [
          { pregunta: "¿Cuál es la derivada de x²?", opciones: ["2x", "x", "2", "x²"], respuesta: 0 }
        ]
      }
    ]
  },
  { codigo: "CCCE05", nombre: "Estabilidad de Estructuras", semestre: 5, descripcion: "Análisis de cargas, estática y resistencia de materiales." },
  { codigo: "CCCL05", nombre: "Licitación de Proyectos", semestre: 5, descripcion: "Procesos de adjudicación, bases administrativas y técnicas." },
  { 
    codigo: "CCCM05", 
    nombre: "Mecánica de Suelos", 
    semestre: 5, 
    descripcion: "Estudio del comportamiento mecánico del terreno y fundaciones.",
    unidades: [
      {
        id: 1,
        nombre: "Propiedades Físicas y Clasificación de Suelos",
        documentos: [
          { nombre: "Guía de Granulometría NCh1500.pdf", tipo: "pdf" },
          { nombre: "Plantilla de Límites de Atterberg.xlsx", tipo: "excel" }
        ],
        cuestionario: [
          { pregunta: "¿Qué ensayo determina el límite líquido de un suelo?", opciones: ["Ensayo Proctor", "Cuchara de Casagrande", "Ensayo Triaxial", "Corte Directo"], respuesta: 1 }
        ]
      },
      {
        id: 2,
        nombre: "Compactación y Resistencia al Corte",
        documentos: [
          { nombre: "Método Proctor Modificado NCh1533.pdf", tipo: "pdf" }
        ],
        cuestionario: [
          { pregunta: "¿Cuál es el objetivo principal del ensayo Proctor?", opciones: ["Medir la permeabilidad", "Determinar la densidad máxima seca y humedad óptima", "Calcular la cohesión del suelo", "Establecer la capacidad de soporte (CBR)"], respuesta: 1 }
        ]
      }
    ]
  },
  { codigo: "CCCO05", nombre: "Obras Civiles", semestre: 5, descripcion: "Construcción de infraestructura de mediana y gran envergadura." },
  { codigo: "FIPS01", nombre: "Innovación en productos y servicios", semestre: 5, descripcion: "Metodologías de diseño centrado en el usuario e innovación." },

  // SEMESTRE 6
  { codigo: "ATFI01", nombre: "Finanzas", semestre: 6, descripcion: "Gestión de recursos financieros y flujos de caja en construcción." },
  { codigo: "CCCA06", nombre: "Análisis de Costos", semestre: 6, descripcion: "Control presupuestario y evaluación de desviaciones financieras." },
  { codigo: "CCCC06", nombre: "Comportamiento de Estructuras", semestre: 6, descripcion: "Análisis dinámico y respuesta sísmica de estructuras." },
  { codigo: "CCCH06", nombre: "Hormigones y Morteros", semestre: 6, descripcion: "Dosificación y control de calidad de mezclas cementicias." },
  { codigo: "CCCO06", nombre: "Planificación de Obras de Construcción", semestre: 6, descripcion: "Gestión de cronogramas y optimización de recursos en obra." },
  { codigo: "FGES02", nombre: "Inglés Habilitante", semestre: 6, descripcion: "Inglés para fines específicos de la construcción civil." },

  // SEMESTRE 7
  { codigo: "ATFP01", nombre: "Formulación y Gestión de Proyectos", semestre: 7, descripcion: "Evaluación económica y preparación de carteras de inversión." },
  { codigo: "CCCC07", nombre: "Gestión de Contratos de Construcción", semestre: 7, descripcion: "Administración de riesgos contractuales y resolución de conflictos." },
  { codigo: "CCCE37", nombre: "Electivo de Tendencias del Sector Productivo III", semestre: 7, descripcion: "Tópicos avanzados en digitalización de la construcción." },
  { codigo: "CCCF07", nombre: "Gestión Financiera de la Construcción", semestre: 7, descripcion: "Análisis de estados financieros y rentabilidad de activos." },
  { codigo: "CCCG07", nombre: "Gestión de Proyectos BIM", semestre: 7, descripcion: "Coordinación multidimensional (4D/5D) bajo metodología BIM." },
  { codigo: "CCCO07", nombre: "Obras Viales", semestre: 7, descripcion: "Construcción y diseño de carreteras, pavimentos y vialidad urbana." },
  { codigo: "FGES03", nombre: "Inglés Intermedio", semestre: 7, descripcion: "Inglés técnico avanzado para reportes de ingeniería." },

  // SEMESTRE 8
  { codigo: "CCCA08", nombre: "Gestión Ambiental", semestre: 8, descripcion: "Protocolos de impacto ambiental y normativas ISO 14001 aplicadas." },
  { codigo: "CCCE48", nombre: "Electivo de Tendencias del Sector Productivo IV", semestre: 8, descripcion: "Inteligencia artificial y Big Data en la gestión de obra." },
  { codigo: "CCCE58", nombre: "Electivo de Tendencias del Sector Productivo V", semestre: 8, descripcion: "Nuevas fronteras de la construcción industrializada." },
  { codigo: "CCCH28", nombre: "Proyecto de Título Profesional", semestre: 8, descripcion: "Desarrollo y defensa de tesis de grado técnica." },
  { codigo: "CCCR08", nombre: "Gestión de Riesgos de la Construcción", semestre: 8, descripcion: "Identificación y mitigación de riesgos críticos en el ciclo de vida del proyecto." },
  { codigo: "CCCS08", nombre: "Sustentabilidad y Economía Circular", semestre: 8, descripcion: "Modelos de economía circular y gestión de residuos de construcción (RCD)." },
  { codigo: "FINI01", nombre: "Oportunidades en negocios innovadores", semestre: 8, descripcion: "Evaluación de startups y desarrollo de nuevos mercados." },
];
