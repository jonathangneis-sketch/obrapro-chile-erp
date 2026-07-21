/**
 * ObraPro Chile — Seed de Datos Demo para Firestore
 * ─────────────────────────────────────────────────
 * Puebla Firestore con datos de demo realistas para Chile.
 *
 * Ejecución:
 *   npx ts-node --project tsconfig.seed.json src/scripts/seed-demo.ts
 *
 * Requiere variables en .env.local:
 *   FIREBASE_PRIVATE_KEY, FIREBASE_CLIENT_EMAIL, NEXT_PUBLIC_FIREBASE_PROJECT_ID
 */

import { getApps, initializeApp, cert } from "firebase-admin/app";
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";
import * as dotenv from "dotenv";
import { createRequire } from "module";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

// ── Cargar .env.local ────────────────────────────────────────────────────────
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: resolve(__dirname, "../../.env.local") });

// ── Inicializar Firebase Admin SDK ───────────────────────────────────────────
function initAdmin(): FirebaseFirestore.Firestore {
  if (getApps().length === 0) {
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

    if (!privateKey || !clientEmail || !projectId) {
      throw new Error(
        "Faltan variables de entorno: FIREBASE_PRIVATE_KEY, FIREBASE_CLIENT_EMAIL, NEXT_PUBLIC_FIREBASE_PROJECT_ID",
      );
    }

    initializeApp({
      credential: cert({ projectId, privateKey, clientEmail }),
    });
  }
  const db = getFirestore();
  db.settings({ ignoreUndefinedProperties: true });
  return db;
}

// ── Constantes ───────────────────────────────────────────────────────────────
const ORG_ID = "demo-org-001";
const OWNER_UID = "demo-owner-001";
const PROYECTO_LAS_CONDES_ID = "demo-proyecto-las-condes";
const PROYECTO_QUILICURA_ID = "demo-proyecto-quilicura";
const NOW_ISO = new Date().toISOString();

function fechaHaceNDias(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

// ── 1. Organizacion ──────────────────────────────────────────────────────────
const organizacion = {
  id: ORG_ID,
  nombre: "Constructora Pérez & Asociados SpA",
  tipo: "empresa",
  rut: "76.543.210-K",
  razonSocial: "Constructora Pérez & Asociados SpA",
  giro: "Construcción de edificios residenciales y obras civiles",
  members: { [OWNER_UID]: "owner" },
  creadoEn: NOW_ISO,
  creadoPor: OWNER_UID,
};

// ── 2. Proyectos ─────────────────────────────────────────────────────────────
const proyectos = [
  {
    id: PROYECTO_LAS_CONDES_ID,
    nombre: "Edificio Habitacional Las Condes",
    tipo: "Edificio Habitacional",
    region: "Región Metropolitana",
    comuna: "Las Condes",
    estado: "activo",
    avance: 45,
    especialidades: ["estructural", "electricidad", "sanitario", "termico"],
    organizationId: ORG_ID,
    userId: OWNER_UID,
    direccion: "Av. Apoquindo 4501, Las Condes, RM",
    cliente: "Inmobiliaria Altos del Valle S.A.",
    superficieTotal: 4200,
    pisos: 12,
    presupuestoTotal: 2850000000,
    fechaInicio: "2026-01-15T12:00:00.000Z",
    moneda: "CLP",
    creadoEn: NOW_ISO,
    actualizadoEn: NOW_ISO,
  },
  {
    id: PROYECTO_QUILICURA_ID,
    nombre: "Ampliación Industrial Quilicura",
    tipo: "Obra Industrial",
    region: "Región Metropolitana",
    comuna: "Quilicura",
    estado: "activo",
    avance: 12,
    especialidades: ["estructural", "electricidad", "sanitario"],
    organizationId: ORG_ID,
    userId: OWNER_UID,
    direccion: "Panamericana Norte 7890, Quilicura, RM",
    cliente: "Logística del Norte SpA",
    superficieTotal: 8500,
    pisos: 1,
    presupuestoTotal: 1200000000,
    fechaInicio: "2026-05-10T12:00:00.000Z",
    moneda: "CLP",
    creadoEn: NOW_ISO,
    actualizadoEn: NOW_ISO,
  },
  {
    id: "demo-proyecto-estudio",
    nombre: "Licitación Hospital Zona Sur",
    tipo: "Salud",
    region: "Región de Los Lagos",
    comuna: "Puerto Montt",
    estado: "estudio",
    avance: 0,
    especialidades: ["estructural", "electricidad", "sanitario", "termico", "gases_clinicos"],
    organizationId: ORG_ID,
    userId: OWNER_UID,
    direccion: "Ruta 5 Sur Km 1024",
    cliente: "MOP - Dirección de Arquitectura",
    superficieTotal: 15400,
    pisos: 4,
    presupuestoTotal: 15800000000,
    fechaInicio: null,
    moneda: "CLP",
    creadoEn: NOW_ISO,
    actualizadoEn: NOW_ISO,
  },
  {
    id: "demo-proyecto-cierre",
    nombre: "Condominio Los Robles",
    tipo: "Vivienda en Extensión",
    region: "Región de Valparaíso",
    comuna: "Villa Alemana",
    estado: "cierre",
    avance: 98,
    especialidades: ["estructural", "electricidad", "sanitario"],
    organizationId: ORG_ID,
    userId: OWNER_UID,
    direccion: "Av. Valparaíso 3300",
    cliente: "Constructora e Inmobiliaria Pacífico",
    superficieTotal: 12000,
    pisos: 2,
    presupuestoTotal: 4500000000,
    fechaInicio: "2025-02-01T12:00:00.000Z",
    moneda: "CLP",
    creadoEn: NOW_ISO,
    actualizadoEn: NOW_ISO,
  },
  {
    id: "demo-proyecto-historico",
    nombre: "Centro Comercial Nueva Etapa",
    tipo: "Comercial",
    region: "Región del Bío Bío",
    comuna: "Concepción",
    estado: "completado",
    avance: 100,
    especialidades: ["estructural", "electricidad", "sanitario", "clima"],
    organizationId: ORG_ID,
    userId: OWNER_UID,
    direccion: "Av. Los Carrera 2001",
    cliente: "Retail Sur S.A.",
    superficieTotal: 22000,
    pisos: 3,
    presupuestoTotal: 8900000000,
    fechaInicio: "2023-01-15T12:00:00.000Z",
    fechaTermino: "2024-11-30T12:00:00.000Z",
    moneda: "CLP",
    creadoEn: NOW_ISO,
    actualizadoEn: NOW_ISO,
  },
];

// ── 3. Partes Diarios ────────────────────────────────────────────────────────
function generarPartesDiarios(proyectoId: string, nombreProyecto: string) {
  const condiciones = [
    "DESPEJADO",
    "NUBLADO",
    "DESPEJADO",
    "LLUVIA_LEVE",
    "DESPEJADO",
  ] as const;

  const actividadesPorProyecto =
    proyectoId === PROYECTO_LAS_CONDES_ID
      ? [
          {
            descripcion: "Hormigonado losa piso 4",
            unidad: "m3",
            cantidadEjecutada: 18,
          },
          {
            descripcion: "Moldaje tabique eje D",
            unidad: "m2",
            cantidadEjecutada: 45,
          },
          {
            descripcion: "Enfierradura vigas piso 4",
            unidad: "kg",
            cantidadEjecutada: 320,
          },
          {
            descripcion: "Albañilería muro perimetral piso 3",
            unidad: "m2",
            cantidadEjecutada: 28,
          },
          {
            descripcion: "Instalación ventanas piso 3",
            unidad: "un",
            cantidadEjecutada: 6,
          },
        ]
      : [
          {
            descripcion: "Excavación foso maquinaria zona A",
            unidad: "m3",
            cantidadEjecutada: 35,
          },
          {
            descripcion: "Hormigonado ciclópeo fundación",
            unidad: "m3",
            cantidadEjecutada: 22,
          },
          {
            descripcion: "Montaje estructura metálica tramo A",
            unidad: "kg",
            cantidadEjecutada: 1800,
          },
          {
            descripcion: "Cubierta tipo sandwich módulo 2",
            unidad: "m2",
            cantidadEjecutada: 120,
          },
          {
            descripcion: "Instalación puertas seccionales",
            unidad: "un",
            cantidadEjecutada: 2,
          },
        ];

  return Array.from({ length: 5 }, (_, i) => ({
    fecha: fechaHaceNDias(i + 1),
    proyectoId,
    organizationId: ORG_ID,
    condicionClimatica: condiciones[i],
    temperaturaCelsius: 15 + i,
    trabajoCompleto: i !== 3,
    razonParo:
      i === 3 ? "Lluvia moderada suspende faenas exteriores" : undefined,
    dotacion: [
      { categoria: "CAPATAZ", cantidad: 1 },
      { categoria: "MAESTRO_PRIMERA", cantidad: 3 },
      { categoria: "MAESTRO_SEGUNDA", cantidad: 4 },
      { categoria: "AYUDANTE", cantidad: 6 },
    ],
    equipos: [
      {
        nombre:
          proyectoId === PROYECTO_LAS_CONDES_ID
            ? "Grúa torre GT-01"
            : "Grúa pluma GP-50",
        tipo: "Grúa",
        estado: "OPERATIVO",
        horasOperacion: i === 3 ? 0 : 8,
        observacion: i === 3 ? "Sin uso por lluvia" : undefined,
      },
      {
        nombre:
          proyectoId === PROYECTO_LAS_CONDES_ID
            ? "Mixer Hormigonero M-03"
            : "Excavadora CAT 330",
        tipo:
          proyectoId === PROYECTO_LAS_CONDES_ID ? "Hormigonero" : "Excavadora",
        estado: i === 1 ? "EN_MANTENCIÓN" : "OPERATIVO",
        horasOperacion: i === 1 ? 0 : 7,
        observacion: i === 1 ? "Revisión preventiva programada" : undefined,
      },
    ],
    actividades: [actividadesPorProyecto[i]],
    incidentes:
      i === 2
        ? "Trabajador reportó lumbalgia leve. Derivado a mutualidad ACHS."
        : "",
    observacionesCalidad: `Control de calidad ${nombreProyecto}. Sin no-conformidades abiertas.`,
    observacionITO: i === 4 ? "ITO presente, sin observaciones." : undefined,
    visitas:
      i === 4
        ? "Arq. María González (proyectista), Ing. Roberto Fuentes (ITO)"
        : "",
    version: 1,
    creadoEn: new Date(Date.now() - (i + 1) * 86400000).toISOString(),
    creadoPor: OWNER_UID,
    actualizadoEn: new Date(Date.now() - (i + 1) * 86400000).toISOString(),
    actualizadoPor: OWNER_UID,
    razon: "Registro diario de faena",
    _ts: FieldValue.serverTimestamp(),
  }));
}

// ── 4. Trabajadores ──────────────────────────────────────────────────────────
const trabajadores = [
  {
    id: "12345678-9",
    organizationId: ORG_ID,
    rut: "12.345.678-9",
    nombres: "Carlos Andrés",
    apellidos: "Pérez Morales",
    cargoId: "CAPATAZ",
    proyectoId: PROYECTO_LAS_CONDES_ID,
    tipoContrato: "indefinido",
    fechaIngreso: Timestamp.fromDate(new Date("2023-03-15")),
    sueldoBase: 980000,
    afp: "Habitat",
    prevision: "fonasa",
    mutual: "achs",
    estado: "activo",
    tieneODI: true,
    fechaEntregaEPP: Timestamp.fromDate(new Date("2023-03-15")),
    tallaRopa: "L",
    numeroCalzado: "42",
    creadoPor: OWNER_UID,
  },
  {
    id: "9876543-2",
    organizationId: ORG_ID,
    rut: "9.876.543-2",
    nombres: "Rosa Elena",
    apellidos: "Gutiérrez Valenzuela",
    cargoId: "MAESTRO_PRIMERA",
    proyectoId: PROYECTO_QUILICURA_ID,
    tipoContrato: "plazo_fijo",
    fechaIngreso: Timestamp.fromDate(new Date("2024-01-08")),
    fechaTermino: Timestamp.fromDate(new Date("2024-12-31")),
    sueldoBase: 760000,
    afp: "Provida",
    prevision: "isapre",
    mutual: "ist",
    estado: "activo",
    tieneODI: true,
    fechaEntregaEPP: Timestamp.fromDate(new Date("2024-01-08")),
    tallaRopa: "M",
    numeroCalzado: "38",
    creadoPor: OWNER_UID,
  },
  {
    id: "15432678-K",
    organizationId: ORG_ID,
    rut: "15.432.678-K",
    nombres: "Miguel Antonio",
    apellidos: "Soto Fuentes",
    cargoId: "OPERADOR_MAQUINARIA",
    proyectoId: PROYECTO_QUILICURA_ID,
    tipoContrato: "por_faena",
    fechaIngreso: Timestamp.fromDate(new Date("2024-06-01")),
    sueldoBase: 850000,
    afp: "Capital",
    prevision: "fonasa",
    mutual: "isl",
    estado: "activo",
    tieneODI: true,
    fechaEntregaEPP: Timestamp.fromDate(new Date("2024-06-01")),
    tallaRopa: "XL",
    numeroCalzado: "43",
    creadoPor: OWNER_UID,
  },
  {
    id: "11222333-4",
    organizationId: ORG_ID,
    rut: "11.222.333-4",
    nombres: "Loreto Ignacia",
    apellidos: "Cárdenas Riquelme",
    cargoId: "PREVENCIONISTA",
    proyectoId: PROYECTO_LAS_CONDES_ID,
    tipoContrato: "indefinido",
    fechaIngreso: Timestamp.fromDate(new Date("2024-02-15")),
    sueldoBase: 1250000,
    afp: "Cuprum",
    prevision: "isapre",
    mutual: "museg",
    estado: "activo",
    tieneODI: true,
    fechaEntregaEPP: Timestamp.fromDate(new Date("2024-02-15")),
    tallaRopa: "S",
    numeroCalzado: "37",
    creadoPor: OWNER_UID,
  },
  {
    id: "18555666-7",
    organizationId: ORG_ID,
    rut: "18.555.666-7",
    nombres: "Luis Felipe",
    apellidos: "Jara Pizarro",
    cargoId: "JORNAL",
    proyectoId: PROYECTO_QUILICURA_ID,
    tipoContrato: "plazo_fijo",
    fechaIngreso: Timestamp.fromDate(new Date("2024-05-10")),
    sueldoBase: 500000,
    afp: "Modelo",
    prevision: "fonasa",
    mutual: "achs",
    estado: "activo",
    tieneODI: false,
    fechaEntregaEPP: Timestamp.fromDate(new Date("2024-05-10")),
    tallaRopa: "M",
    numeroCalzado: "41",
    creadoPor: OWNER_UID,
  },
  {
    id: "16777888-9",
    organizationId: ORG_ID,
    rut: "16.777.888-9",
    nombres: "Francisco Javier",
    apellidos: "Mendoza Cortés",
    cargoId: "MAESTRO_SEGUNDA",
    proyectoId: PROYECTO_LAS_CONDES_ID,
    tipoContrato: "indefinido",
    fechaIngreso: Timestamp.fromDate(new Date("2023-11-20")),
    sueldoBase: 650000,
    afp: "Planvital",
    prevision: "fonasa",
    mutual: "ist",
    estado: "activo",
    tieneODI: true,
    fechaEntregaEPP: Timestamp.fromDate(new Date("2023-11-20")),
    tallaRopa: "L",
    numeroCalzado: "42",
    creadoPor: OWNER_UID,
  },
  {
    id: "19888999-0",
    organizationId: ORG_ID,
    rut: "19.888.999-0",
    nombres: "Catalina Andrea",
    apellidos: "Roa Flores",
    cargoId: "ADMINISTRATIVO",
    proyectoId: PROYECTO_LAS_CONDES_ID,
    tipoContrato: "indefinido",
    fechaIngreso: Timestamp.fromDate(new Date("2024-01-02")),
    sueldoBase: 800000,
    afp: "Uno",
    prevision: "isapre",
    mutual: "achs",
    estado: "activo",
    tieneODI: true,
    fechaEntregaEPP: Timestamp.fromDate(new Date("2024-01-02")),
    tallaRopa: "M",
    numeroCalzado: "38",
    creadoPor: OWNER_UID,
  }
];

// ── 4.b Tareas Gantt (Cronograma) ────────────────────────────────────────────
function generarGanttTasks(proyectoId: string) {
  const isLasCondes = proyectoId === PROYECTO_LAS_CONDES_ID;
  const hoyStr = new Date().toISOString().split("T")[0];
  const ayerStr = fechaHaceNDias(1);
  const m1Str = fechaHaceNDias(-1);
  const m3Str = fechaHaceNDias(-3);
  const m7Str = fechaHaceNDias(-7);
  const m10Str = fechaHaceNDias(-10);

  return [
    {
      id: "t-001",
      proyectoId,
      partidaId: "apu-excav-mec-002",
      nombre: "Excavación Mecánica y Mov. Tierra",
      fechaInicioPlanificada: fechaHaceNDias(15),
      fechaFinPlanificada: ayerStr,
      fechaInicioLineaBase: fechaHaceNDias(15),
      fechaFinLineaBase: ayerStr,
      predecesoras: [],
      avanceCalculado: 100,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    {
      id: "t-002",
      proyectoId,
      partidaId: "apu-fundacion-strip-007",
      nombre: "Fundaciones Corridas H25",
      fechaInicioPlanificada: ayerStr,
      fechaFinPlanificada: m3Str,
      fechaInicioLineaBase: ayerStr,
      fechaFinLineaBase: m3Str,
      predecesoras: ["t-001"],
      avanceCalculado: isLasCondes ? 40 : 15,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    {
      id: "t-003",
      proyectoId,
      partidaId: "apu-muro-horm-009",
      nombre: "Muros H30 1er Piso",
      fechaInicioPlanificada: m3Str,
      fechaFinPlanificada: m7Str,
      fechaInicioLineaBase: m3Str,
      fechaFinLineaBase: m7Str,
      predecesoras: ["t-002"],
      avanceCalculado: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    {
      id: "t-004",
      proyectoId,
      partidaId: "apu-horm-losa-001",
      nombre: "Losa H30 2do Piso",
      fechaInicioPlanificada: m7Str,
      fechaFinPlanificada: m10Str,
      fechaInicioLineaBase: m7Str,
      fechaFinLineaBase: m10Str,
      predecesoras: ["t-003"],
      avanceCalculado: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
  ];
}

// ── 5. APUs obras gruesas (10) ───────────────────────────────────────────────
const apus = [
  {
    id: "apu-horm-losa-001",
    organizationId: ORG_ID,
    codigo: "OG-001",
    version: 1,
    estado: "VIGENTE",
    descripcion: "Hormigón armado en losa, H30, incluye moldaje y enfierradura",
    unidad: "m3",
    rendimientoDiario: 8,
    leyesSocialesPct: 0.45,
    costoDirecto: 285000,
    detalles: [
      {
        id: "d001-mat",
        recurso: {
          recursoId: "r-horm-h30",
          codigo: "MAT-001",
          descripcion: "Hormigón H30 premezclado",
          categoria: "MATERIAL",
          unidad: "m3",
          precioSnapshot: 105000,
        },
        rendimiento: 1.05,
        factorAjuste: 1.03,
        subtotal: 113535,
      },
      {
        id: "d001-mo",
        recurso: {
          recursoId: "r-of-horm",
          codigo: "MO-001",
          descripcion: "Oficial hormigonero",
          categoria: "MANO_OBRA",
          unidad: "hh",
          precioSnapshot: 4800,
        },
        rendimiento: 8,
        factorAjuste: 1.0,
        subtotal: 55680,
      },
      {
        id: "d001-eq",
        recurso: {
          recursoId: "r-vibrador",
          codigo: "EQ-001",
          descripcion: "Vibrador de inmersión",
          categoria: "EQUIPO",
          unidad: "día",
          precioSnapshot: 18000,
        },
        rendimiento: 0.125,
        factorAjuste: 1.0,
        subtotal: 2250,
      },
    ],
    recursosIds: ["r-horm-h30", "r-of-horm", "r-vibrador"],
    creadoEn: NOW_ISO,
    actualizadoEn: NOW_ISO,
  },
  {
    id: "apu-excav-mec-002",
    organizationId: ORG_ID,
    codigo: "OG-002",
    version: 1,
    estado: "VIGENTE",
    descripcion:
      "Excavación mecánica en terreno semiduro, profundidad hasta 3m",
    unidad: "m3",
    rendimientoDiario: 120,
    leyesSocialesPct: 0.45,
    costoDirecto: 12800,
    detalles: [
      {
        id: "d002-eq",
        recurso: {
          recursoId: "r-retroexcav",
          codigo: "EQ-002",
          descripcion: "Retroexcavadora CAT 320",
          categoria: "EQUIPO",
          unidad: "hr",
          precioSnapshot: 85000,
        },
        rendimiento: 0.083,
        factorAjuste: 1.1,
        subtotal: 7755,
      },
      {
        id: "d002-mo",
        recurso: {
          recursoId: "r-op-maq",
          codigo: "MO-002",
          descripcion: "Operador maquinaria pesada",
          categoria: "MANO_OBRA",
          unidad: "hh",
          precioSnapshot: 5500,
        },
        rendimiento: 1,
        factorAjuste: 1.0,
        subtotal: 5045,
      },
    ],
    recursosIds: ["r-retroexcav", "r-op-maq"],
    creadoEn: NOW_ISO,
    actualizadoEn: NOW_ISO,
  },
  {
    id: "apu-relleno-comp-003",
    organizationId: ORG_ID,
    codigo: "OG-003",
    version: 1,
    estado: "VIGENTE",
    descripcion: "Relleno compactado con material seleccionado, capas de 20cm",
    unidad: "m3",
    rendimientoDiario: 60,
    leyesSocialesPct: 0.45,
    costoDirecto: 22500,
    detalles: [
      {
        id: "d003-mat",
        recurso: {
          recursoId: "r-mat-sel",
          codigo: "MAT-002",
          descripcion: "Material seleccionado",
          categoria: "MATERIAL",
          unidad: "m3",
          precioSnapshot: 8500,
        },
        rendimiento: 1.2,
        factorAjuste: 1.0,
        subtotal: 10200,
      },
      {
        id: "d003-eq",
        recurso: {
          recursoId: "r-placa-vib",
          codigo: "EQ-003",
          descripcion: "Placa vibradora 500kg",
          categoria: "EQUIPO",
          unidad: "día",
          precioSnapshot: 35000,
        },
        rendimiento: 0.05,
        factorAjuste: 1.0,
        subtotal: 1750,
      },
      {
        id: "d003-mo",
        recurso: {
          recursoId: "r-of-comp",
          codigo: "MO-003",
          descripcion: "Oficial compactador",
          categoria: "MANO_OBRA",
          unidad: "hh",
          precioSnapshot: 4200,
        },
        rendimiento: 2,
        factorAjuste: 1.0,
        subtotal: 10550,
      },
    ],
    recursosIds: ["r-mat-sel", "r-placa-vib", "r-of-comp"],
    creadoEn: NOW_ISO,
    actualizadoEn: NOW_ISO,
  },
  {
    id: "apu-radier-004",
    organizationId: ORG_ID,
    codigo: "OG-004",
    version: 1,
    estado: "VIGENTE",
    descripcion: "Radier H-20 e=10cm, incluye malla C-92 y membrana humectante",
    unidad: "m2",
    rendimientoDiario: 80,
    leyesSocialesPct: 0.45,
    costoDirecto: 28500,
    detalles: [
      {
        id: "d004-mat1",
        recurso: {
          recursoId: "r-horm-h20",
          codigo: "MAT-003",
          descripcion: "Hormigón H20 premezclado",
          categoria: "MATERIAL",
          unidad: "m3",
          precioSnapshot: 92000,
        },
        rendimiento: 0.11,
        factorAjuste: 1.05,
        subtotal: 10626,
      },
      {
        id: "d004-mat2",
        recurso: {
          recursoId: "r-malla-c92",
          codigo: "MAT-004",
          descripcion: "Malla de acero C-92",
          categoria: "MATERIAL",
          unidad: "m2",
          precioSnapshot: 4800,
        },
        rendimiento: 1.1,
        factorAjuste: 1.0,
        subtotal: 5280,
      },
      {
        id: "d004-mo",
        recurso: {
          recursoId: "r-of-rad",
          codigo: "MO-004",
          descripcion: "Oficial radierador",
          categoria: "MANO_OBRA",
          unidad: "hh",
          precioSnapshot: 4500,
        },
        rendimiento: 2.5,
        factorAjuste: 1.0,
        subtotal: 12594,
      },
    ],
    recursosIds: ["r-horm-h20", "r-malla-c92", "r-of-rad"],
    creadoEn: NOW_ISO,
    actualizadoEn: NOW_ISO,
  },
  {
    id: "apu-viga-horm-005",
    organizationId: ORG_ID,
    codigo: "OG-005",
    version: 1,
    estado: "VIGENTE",
    descripcion:
      "Viga de hormigón armado H30, sección 30x60cm, incluye moldaje",
    unidad: "m",
    rendimientoDiario: 12,
    leyesSocialesPct: 0.45,
    costoDirecto: 98000,
    detalles: [
      {
        id: "d005-mat1",
        recurso: {
          recursoId: "r-horm-h30",
          codigo: "MAT-001",
          descripcion: "Hormigón H30 premezclado",
          categoria: "MATERIAL",
          unidad: "m3",
          precioSnapshot: 105000,
        },
        rendimiento: 0.18,
        factorAjuste: 1.05,
        subtotal: 19845,
      },
      {
        id: "d005-mat2",
        recurso: {
          recursoId: "r-acero-a630",
          codigo: "MAT-005",
          descripcion: "Acero A630-420H Ø16mm",
          categoria: "MATERIAL",
          unidad: "kg",
          precioSnapshot: 850,
        },
        rendimiento: 25,
        factorAjuste: 1.05,
        subtotal: 22313,
      },
      {
        id: "d005-mat3",
        recurso: {
          recursoId: "r-moldaje-met",
          codigo: "MAT-006",
          descripcion: "Moldaje metálico (amortización)",
          categoria: "MATERIAL",
          unidad: "m2",
          precioSnapshot: 12000,
        },
        rendimiento: 3.6,
        factorAjuste: 1.0,
        subtotal: 43200,
      },
      {
        id: "d005-mo",
        recurso: {
          recursoId: "r-of-enfierr",
          codigo: "MO-005",
          descripcion: "Oficial enfierrador",
          categoria: "MANO_OBRA",
          unidad: "hh",
          precioSnapshot: 4900,
        },
        rendimiento: 2.5,
        factorAjuste: 1.0,
        subtotal: 12642,
      },
    ],
    recursosIds: [
      "r-horm-h30",
      "r-acero-a630",
      "r-moldaje-met",
      "r-of-enfierr",
    ],
    creadoEn: NOW_ISO,
    actualizadoEn: NOW_ISO,
  },
  {
    id: "apu-albanileria-006",
    organizationId: ORG_ID,
    codigo: "OG-006",
    version: 1,
    estado: "VIGENTE",
    descripcion: "Albañilería ladrillo fiscal doble, mortero 1:4, e=14cm",
    unidad: "m2",
    rendimientoDiario: 15,
    leyesSocialesPct: 0.45,
    costoDirecto: 42000,
    detalles: [
      {
        id: "d006-mat1",
        recurso: {
          recursoId: "r-ladr-fiscal",
          codigo: "MAT-007",
          descripcion: "Ladrillo fiscal doble",
          categoria: "MATERIAL",
          unidad: "un",
          precioSnapshot: 350,
        },
        rendimiento: 68,
        factorAjuste: 1.05,
        subtotal: 24990,
      },
      {
        id: "d006-mat2",
        recurso: {
          recursoId: "r-mortero-1-4",
          codigo: "MAT-008",
          descripcion: "Mortero cemento 1:4",
          categoria: "MATERIAL",
          unidad: "m3",
          precioSnapshot: 65000,
        },
        rendimiento: 0.05,
        factorAjuste: 1.1,
        subtotal: 3575,
      },
      {
        id: "d006-mo",
        recurso: {
          recursoId: "r-of-alb",
          codigo: "MO-006",
          descripcion: "Oficial albañil",
          categoria: "MANO_OBRA",
          unidad: "hh",
          precioSnapshot: 4700,
        },
        rendimiento: 2.8,
        factorAjuste: 1.0,
        subtotal: 13435,
      },
    ],
    recursosIds: ["r-ladr-fiscal", "r-mortero-1-4", "r-of-alb"],
    creadoEn: NOW_ISO,
    actualizadoEn: NOW_ISO,
  },
  {
    id: "apu-fundacion-strip-007",
    organizationId: ORG_ID,
    codigo: "OG-007",
    version: 1,
    estado: "VIGENTE",
    descripcion: "Fundación corrida de hormigón armado H25, 60x80cm",
    unidad: "m",
    rendimientoDiario: 10,
    leyesSocialesPct: 0.45,
    costoDirecto: 125000,
    detalles: [
      {
        id: "d007-mat1",
        recurso: {
          recursoId: "r-horm-h25",
          codigo: "MAT-009",
          descripcion: "Hormigón H25 premezclado",
          categoria: "MATERIAL",
          unidad: "m3",
          precioSnapshot: 98000,
        },
        rendimiento: 0.48,
        factorAjuste: 1.05,
        subtotal: 49392,
      },
      {
        id: "d007-mat2",
        recurso: {
          recursoId: "r-acero-a630",
          codigo: "MAT-005",
          descripcion: "Acero A630-420H Ø16mm",
          categoria: "MATERIAL",
          unidad: "kg",
          precioSnapshot: 850,
        },
        rendimiento: 35,
        factorAjuste: 1.05,
        subtotal: 31238,
      },
      {
        id: "d007-mo",
        recurso: {
          recursoId: "r-of-horm",
          codigo: "MO-001",
          descripcion: "Oficial hormigonero",
          categoria: "MANO_OBRA",
          unidad: "hh",
          precioSnapshot: 4800,
        },
        rendimiento: 9.2,
        factorAjuste: 1.0,
        subtotal: 44370,
      },
    ],
    recursosIds: ["r-horm-h25", "r-acero-a630", "r-of-horm"],
    creadoEn: NOW_ISO,
    actualizadoEn: NOW_ISO,
  },
  {
    id: "apu-pilote-excav-008",
    organizationId: ORG_ID,
    codigo: "OG-008",
    version: 1,
    estado: "VIGENTE",
    descripcion: "Pilote excavado in-situ Ø400mm, H30, hasta 12m profundidad",
    unidad: "m",
    rendimientoDiario: 6,
    leyesSocialesPct: 0.45,
    costoDirecto: 185000,
    detalles: [
      {
        id: "d008-mat1",
        recurso: {
          recursoId: "r-horm-h30",
          codigo: "MAT-001",
          descripcion: "Hormigón H30 premezclado",
          categoria: "MATERIAL",
          unidad: "m3",
          precioSnapshot: 105000,
        },
        rendimiento: 0.13,
        factorAjuste: 1.08,
        subtotal: 14742,
      },
      {
        id: "d008-subcon",
        recurso: {
          recursoId: "r-subcon-pil",
          codigo: "SC-001",
          descripcion: "Subcontrato perforación pilotes",
          categoria: "SUBCONTRATO",
          unidad: "m",
          precioSnapshot: 145000,
        },
        rendimiento: 1,
        factorAjuste: 1.0,
        subtotal: 145000,
      },
      {
        id: "d008-mo",
        recurso: {
          recursoId: "r-of-horm",
          codigo: "MO-001",
          descripcion: "Oficial hormigonero (supervisión)",
          categoria: "MANO_OBRA",
          unidad: "hh",
          precioSnapshot: 4800,
        },
        rendimiento: 5.25,
        factorAjuste: 1.0,
        subtotal: 25258,
      },
    ],
    recursosIds: ["r-horm-h30", "r-subcon-pil", "r-of-horm"],
    creadoEn: NOW_ISO,
    actualizadoEn: NOW_ISO,
  },
  {
    id: "apu-muro-horm-009",
    organizationId: ORG_ID,
    codigo: "OG-009",
    version: 1,
    estado: "VIGENTE",
    descripcion: "Muro de hormigón armado H30, e=20cm, con moldaje jumbo",
    unidad: "m2",
    rendimientoDiario: 35,
    leyesSocialesPct: 0.45,
    costoDirecto: 68500,
    detalles: [
      {
        id: "d009-mat1",
        recurso: {
          recursoId: "r-horm-h30",
          codigo: "MAT-001",
          descripcion: "Hormigón H30 premezclado",
          categoria: "MATERIAL",
          unidad: "m3",
          precioSnapshot: 105000,
        },
        rendimiento: 0.22,
        factorAjuste: 1.05,
        subtotal: 24255,
      },
      {
        id: "d009-mat2",
        recurso: {
          recursoId: "r-acero-a630",
          codigo: "MAT-005",
          descripcion: "Acero A630-420H Ø12mm",
          categoria: "MATERIAL",
          unidad: "kg",
          precioSnapshot: 820,
        },
        rendimiento: 18,
        factorAjuste: 1.05,
        subtotal: 15498,
      },
      {
        id: "d009-eq",
        recurso: {
          recursoId: "r-moldaje-jumbo",
          codigo: "EQ-004",
          descripcion: "Moldaje jumbo (amortización)",
          categoria: "EQUIPO",
          unidad: "m2",
          precioSnapshot: 8500,
        },
        rendimiento: 1,
        factorAjuste: 1.0,
        subtotal: 8500,
      },
      {
        id: "d009-mo",
        recurso: {
          recursoId: "r-cuadrilla-muro",
          codigo: "MO-007",
          descripcion: "Cuadrilla moldaje+hormigón (hh)",
          categoria: "MANO_OBRA",
          unidad: "hh",
          precioSnapshot: 4650,
        },
        rendimiento: 4.4,
        factorAjuste: 1.0,
        subtotal: 20247,
      },
    ],
    recursosIds: [
      "r-horm-h30",
      "r-acero-a630",
      "r-moldaje-jumbo",
      "r-cuadrilla-muro",
    ],
    creadoEn: NOW_ISO,
    actualizadoEn: NOW_ISO,
  },
  {
    id: "apu-estucoexterno-010",
    organizationId: ORG_ID,
    codigo: "OG-010",
    version: 1,
    estado: "VIGENTE",
    descripcion: "Estuco exterior cemento 1:5, e=15mm, sobre muro de ladrillo",
    unidad: "m2",
    rendimientoDiario: 25,
    leyesSocialesPct: 0.45,
    costoDirecto: 18500,
    detalles: [
      {
        id: "d010-mat1",
        recurso: {
          recursoId: "r-cemento-42",
          codigo: "MAT-010",
          descripcion: "Cemento Melón 42.5R (saco 25kg)",
          categoria: "MATERIAL",
          unidad: "un",
          precioSnapshot: 8200,
        },
        rendimiento: 0.35,
        factorAjuste: 1.1,
        subtotal: 3157,
      },
      {
        id: "d010-mat2",
        recurso: {
          recursoId: "r-arena-fina",
          codigo: "MAT-011",
          descripcion: "Arena fina lavada",
          categoria: "MATERIAL",
          unidad: "m3",
          precioSnapshot: 22000,
        },
        rendimiento: 0.02,
        factorAjuste: 1.1,
        subtotal: 484,
      },
      {
        id: "d010-mo",
        recurso: {
          recursoId: "r-of-estuq",
          codigo: "MO-008",
          descripcion: "Oficial estuquero",
          categoria: "MANO_OBRA",
          unidad: "hh",
          precioSnapshot: 4500,
        },
        rendimiento: 3.2,
        factorAjuste: 1.0,
        subtotal: 14859,
      },
    ],
    recursosIds: ["r-cemento-42", "r-arena-fina", "r-of-estuq"],
    creadoEn: NOW_ISO,
    actualizadoEn: NOW_ISO,
  },
];

// ── ESCRITURA EN FIRESTORE ───────────────────────────────────────────────────
async function seed() {
  console.log("Iniciando seed de datos demo ObraPro Chile...\n");
  const db = initAdmin();

  let totalDocs = 0;
  const BATCH_LIMIT = 400;
  let currentBatch = db.batch();
  let opsInBatch = 0;

  async function flushBatch() {
    if (opsInBatch > 0) {
      await currentBatch.commit();
      console.log(`  -> Batch de ${opsInBatch} documentos confirmado.`);
      currentBatch = db.batch();
      opsInBatch = 0;
    }
  }

  async function batchSet(
    ref: FirebaseFirestore.DocumentReference,
    data: object,
  ) {
    if (opsInBatch >= BATCH_LIMIT) await flushBatch();
    currentBatch.set(ref, data, { merge: false });
    opsInBatch++;
    totalDocs++;
  }

  // 1. Organizacion
  console.log("[1/5] Creando organizacion...");
  await batchSet(db.collection("organizaciones").doc(ORG_ID), organizacion);
  console.log(`      -> ${organizacion.nombre} (${organizacion.rut})`);

  // 2. Proyectos
  console.log("[2/5] Creando proyectos...");
  for (const proyecto of proyectos) {
    const { id, ...data } = proyecto;
    await batchSet(db.collection("proyectos").doc(id), data);
    console.log(`      -> ${data.nombre}`);
  }

  // 3. Partes diarios
  console.log("[3/5] Creando partes diarios...");
  const todosLosPartes = [
    ...generarPartesDiarios(PROYECTO_LAS_CONDES_ID, "Las Condes"),
    ...generarPartesDiarios(PROYECTO_QUILICURA_ID, "Quilicura"),
  ];
  for (const parte of todosLosPartes) {
    const ref = db.collection("partes_diarios").doc();
    await batchSet(ref, parte);
  }
  console.log(`      -> ${todosLosPartes.length} partes diarios`);

  // 4. Trabajadores
  console.log("[4/5] Creando trabajadores...");
  for (const t of trabajadores) {
    const { id, ...data } = t;
    await batchSet(db.collection("trabajadores").doc(id), data);
    console.log(`      -> ${data.nombres} ${data.apellidos} (${data.rut})`);
  }

  // 5. APUs
  console.log("[5/5] Creando APUs...");
  for (const apu of apus) {
    const { id, ...data } = apu;
    await batchSet(db.collection("apus").doc(id), data);
    console.log(`      -> [${data.codigo}] ${data.descripcion}`);
  }

  // 6. Gantt (Cronograma)
  console.log("[6/6] Creando Cronogramas (Gantt)...");
  const ganttLasCondes = generarGanttTasks(PROYECTO_LAS_CONDES_ID);
  for (const tarea of ganttLasCondes) {
    const ref = db.collection("proyectos").doc(PROYECTO_LAS_CONDES_ID).collection("cronograma").doc(tarea.id);
    await batchSet(ref, tarea);
  }
  const ganttQuilicura = generarGanttTasks(PROYECTO_QUILICURA_ID);
  for (const tarea of ganttQuilicura) {
    const ref = db.collection("proyectos").doc(PROYECTO_QUILICURA_ID).collection("cronograma").doc(tarea.id);
    await batchSet(ref, tarea);
  }
  console.log(`      -> ${ganttLasCondes.length + ganttQuilicura.length} tareas programadas`);

  await flushBatch();

  console.log(`\nSeed completado. Total documentos: ${totalDocs}`);
  console.log("\nColecciones pobladas:");
  console.log(`  organizaciones    -> 1 doc  (ID: ${ORG_ID})`);
  console.log(`  proyectos         -> ${proyectos.length} docs`);
  console.log(`  partes_diarios    -> ${todosLosPartes.length} docs`);
  console.log(`  trabajadores      -> ${trabajadores.length} docs`);
  console.log(`  apus              -> ${apus.length} docs`);
  console.log(`  cronogramas       -> ${ganttLasCondes.length + ganttQuilicura.length} tareas`);
  console.log(`\norganizationId demo: "${ORG_ID}"`);

  process.exit(0);
}

seed().catch((err) => {
  console.error("Error durante el seed:", err);
  process.exit(1);
});
