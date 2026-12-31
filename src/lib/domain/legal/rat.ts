/**
 * RAT — Registro de Actividades de Tratamiento (Ley 21.719).
 *
 * ── Por qué existe ───────────────────────────────────────────────────────────
 *
 * `CATALOGO_DATOS` describía qué datos trata el sistema y con qué base legal,
 * pero el RAT como **documento entregable** no existía. La ley 21.719 entra en
 * plena vigencia el 15 de octubre de 2027 (Ley 21.855, D.O. 23-11-2026; antes
 * 1 de diciembre de 2026) y exige poder acreditar, actividad
 * por actividad, qué se trata, para qué, con qué base, quién lo recibe y por
 * cuánto tiempo se conserva.
 *
 * Este módulo no inventa nada: arma el documento a partir del catálogo real y
 * de los datos de la organización. Lo que no está declarado **queda listado en
 * `faltantes`** en vez de rellenarse con una frase plausible. Un RAT con
 * campos inventados es peor que no tener RAT: se presenta ante la Agencia como
 * declaración formal.
 *
 * ── Lo que este archivo NO es ────────────────────────────────────────────────
 *
 * No es asesoría jurídica. Las bases de licitud y la calificación de datos
 * sensibles son una lectura razonada del equipo y deben revisarse con abogado
 * antes de presentarse. Esa advertencia viaja dentro del propio documento para
 * que no se pierda al exportarlo.
 */

import { neutralizarFormula } from "@/lib/export/celdaSegura";
import {
  CATALOGO_DATOS,
  ORDEN_CATEGORIAS,
  type CategoriaDato,
} from "./derechosArcop";

// ─── Tipos ───────────────────────────────────────────────────────────────────

/** Datos de la empresa que es Responsable del Tratamiento. */
export interface ResponsableRat {
  nombre: string;
  rut: string;
  domicilio?: string | null;
  emailContacto?: string | null;
  /**
   * Delegado de Protección de Datos. La ley lo exige; si la organización no lo
   * designó, se declara el vacío en `faltantes`.
   */
  dpoNombre?: string | null;
  dpoEmail?: string | null;
}

export interface ActividadRat {
  numero: number;
  categoria: CategoriaDato;
  /** Nombre de la actividad, en lenguaje entendible por un no abogado. */
  actividad: string;
  finalidad: string;
  baseLicitud: string;
  fundamentoLegal: string;
  titulares: string;
  datos: string;
  datosSensibles: boolean;
  destinatarios: string[];
  transferenciaInternacional: string;
  conservacion: string;
  medidasSeguridad: string[];
}

export interface RegistroActividadesTratamiento {
  titulo: string;
  version: string;
  generadoEn: string;
  responsable: ResponsableRat;
  encargado: {
    nombre: string;
    rol: string;
    subencargados: string[];
  };
  actividades: ActividadRat[];
  /** Campos que la ley espera y que la organización aún no declaró. */
  faltantes: string[];
  advertencia: string;
}

// ─── Contenido por categoría ─────────────────────────────────────────────────

/**
 * Quién recibe cada categoría fuera de ObraPro y de la propia empresa.
 *
 * Son los destinatarios que ya están implícitos en los módulos existentes
 * (DTE al SII, Previred, mutualidades, fiscalización de la DT). No se agregan
 * destinatarios hipotéticos: un RAT que declara comunicaciones que no ocurren
 * también es inexacto.
 */
const DESTINATARIOS_POR_CATEGORIA: Record<CategoriaDato, string[]> = {
  identificacion: [
    "Servicio de Impuestos Internos (emisión de documentos tributarios)",
    "Dirección del Trabajo (fiscalización)",
  ],
  contacto: [],
  contractual: [
    "Dirección del Trabajo (fiscalización)",
    "Servicio de Impuestos Internos (acreditación de gastos)",
  ],
  remuneracional: [
    "Servicio de Impuestos Internos (F29 y documentos tributarios)",
    "Previred (declaración y pago de cotizaciones)",
    "AFP",
    "Institución de salud (Fonasa o Isapre)",
    "Mutualidad de seguridad",
    "Dirección del Trabajo (fiscalización del libro de remuneraciones)",
  ],
  previsional: [
    "Previred (declaración y pago de cotizaciones)",
    "AFP",
    "Institución de salud (Fonasa o Isapre)",
    "Mutualidad de seguridad (Ley 16.744)",
  ],
  prevencion: [
    "Mutualidad de seguridad (Ley 16.744)",
    "Dirección del Trabajo (fiscalización)",
    "SEREMI de Salud cuando corresponde",
  ],
  asistencia: ["Dirección del Trabajo (fiscalización de jornada)"],
  documental: [
    "Dirección del Trabajo (fiscalización)",
    "Servicio de Impuestos Internos (acreditación de gastos)",
    "Tribunales de Justicia cuando son requeridos",
  ],
};

/** Nombre de la actividad para el RAT (distinto del título corto de la UI). */
const ACTIVIDAD_POR_CATEGORIA: Record<CategoriaDato, string> = {
  identificacion: "Individualización del trabajador",
  contacto: "Comunicaciones con el trabajador",
  contractual: "Gestión del contrato de trabajo",
  remuneracional: "Cálculo y pago de remuneraciones",
  previsional: "Cotizaciones previsionales y de salud",
  prevencion: "Prevención de riesgos y aptitud médica",
  asistencia: "Control de asistencia y jornada",
  documental: "Conservación de documentos firmados",
};

/**
 * Medidas de seguridad efectivamente implementadas.
 *
 * Cada una corresponde a código que existe en el repositorio; no son una lista
 * de buenas intenciones. Si una medida deja de existir, esta lista miente.
 */
const MEDIDAS_SEGURIDAD: string[] = [
  "Aislamiento por organización en las reglas de Firestore y verificación server-side del organizationId en cada API.",
  "Autenticación con Firebase y verificación de token revocado (checkRevoked) en las rutas de personal.",
  "Control de acceso por rol de aplicación (RBAC), cerrado por defecto cuando el claim de rol falta.",
  "Cifrado en tránsito (TLS) y en reposo provisto por Google Cloud.",
  "Registro de auditoría de las operaciones sensibles sobre la ficha del trabajador.",
  "PIN de firma almacenado con scrypt y sal individual, con bloqueo temporal por intentos fallidos.",
  "Retención documental por plazos legales y anonimización al cumplirse el plazo.",
  "Canal de derechos ARCOP con plazo de 30 días y trazabilidad de cada respuesta.",
];

// ─── Construcción ────────────────────────────────────────────────────────────

/**
 * Construye el RAT de una organización.
 *
 * Es una función pura: recibe los datos y devuelve el documento. No toca
 * Firestore, para que la exportación sea reproducible y testeable.
 */
export function construirRegistroActividades(input: {
  responsable: ResponsableRat;
  generadoEn?: Date;
}): RegistroActividadesTratamiento {
  const { responsable } = input;
  const generadoEn = input.generadoEn ?? new Date();

  const actividades: ActividadRat[] = ORDEN_CATEGORIAS.map((categoria, i) => {
    const descriptor = CATALOGO_DATOS[categoria];
    return {
      numero: i + 1,
      categoria,
      actividad: ACTIVIDAD_POR_CATEGORIA[categoria],
      finalidad: descriptor.finalidad,
      baseLicitud: descriptor.baseLegal,
      fundamentoLegal: descriptor.fundamento,
      titulares: "Trabajadores de la empresa y postulantes, según corresponda.",
      datos: descriptor.datos,
      datosSensibles: descriptor.sensible,
      destinatarios: DESTINATARIOS_POR_CATEGORIA[categoria],
      transferenciaInternacional:
        "El encargado almacena los datos en Google Cloud (Firebase), infraestructura que puede implicar transferencia internacional. Debe verificarse la región contratada y suscribirse el instrumento que exige la ley.",
      conservacion: descriptor.conservacion,
      medidasSeguridad: MEDIDAS_SEGURIDAD,
    };
  });

  return {
    titulo: "Registro de Actividades de Tratamiento",
    version: "1.0",
    generadoEn: generadoEn.toISOString(),
    responsable,
    encargado: {
      nombre: "ObraPro Chile",
      rol: "Encargado del Tratamiento: trata los datos por cuenta y según instrucciones de la empresa responsable.",
      subencargados: [
        "Google Cloud / Firebase (almacenamiento, autenticación y funciones)",
        "Resend (envío de correos transaccionales)",
        "Sentry (diagnóstico de errores; debe verificarse que no capture datos personales)",
        "Flow (procesamiento de pagos del plan contratado)",
        "Google Generative AI (asistente Copiloto; debe verificarse el contrato y la configuración de retención)",
      ],
    },
    actividades,
    faltantes: detectarFaltantes(responsable),
    advertencia:
      "Documento de trabajo generado por ObraPro. Las bases de licitud y la calificación de datos sensibles son una lectura razonada y NO constituyen asesoría jurídica: deben revisarse con abogado antes de presentarse como declaración formal ante la Agencia de Protección de Datos Personales.",
  };
}

/**
 * Qué le falta al RAT para ser presentable.
 *
 * La lista es explícita a propósito. Un RAT incompleto que se ve completo es
 * más peligroso que uno que dice «falta el DPO», porque el segundo se corrige.
 */
export function detectarFaltantes(responsable: ResponsableRat): string[] {
  const faltantes: string[] = [];
  if (!responsable.nombre?.trim()) {
    faltantes.push("Nombre legal de la empresa responsable.");
  }
  if (!responsable.rut?.trim()) {
    faltantes.push("RUT de la empresa responsable.");
  }
  if (!responsable.domicilio?.trim()) {
    faltantes.push("Domicilio de la empresa responsable.");
  }
  if (!responsable.emailContacto?.trim()) {
    faltantes.push("Correo de contacto para ejercer derechos.");
  }
  if (!responsable.dpoNombre?.trim() || !responsable.dpoEmail?.trim()) {
    faltantes.push(
      "Delegado de Protección de Datos (DPO): nombre y correo. La ley lo exige y la organización aún no lo declaró.",
    );
  }
  return faltantes;
}

// ─── Exportación ─────────────────────────────────────────────────────────────

/** Escapa una celda CSV y la entrecomilla. */
function celda(valor: string | number | boolean | null | undefined): string {
  const texto = valor === null || valor === undefined ? "" : String(neutralizarFormula(valor));
  return `"${texto.replace(/"/g, '""')}"`;
}

/**
 * CSV listo para Excel en español.
 *
 * · Separador `;` — Excel con configuración regional de Chile no interpreta
 *   la coma como separador y metería todo en una columna.
 * · BOM UTF-8 — sin él, Excel en Windows muestra «PrevisiÃ³n».
 * · Una fila por actividad; las listas se unen con ` | ` para no romper el
 *   formato tabular.
 */
export function ratACSV(rat: RegistroActividadesTratamiento): string {
  const encabezados = [
    "N°",
    "Actividad",
    "Finalidad",
    "Base de licitud",
    "Fundamento legal",
    "Titulares",
    "Categorías de datos",
    "¿Datos sensibles?",
    "Destinatarios",
    "Transferencia internacional",
    "Plazo de conservación",
    "Medidas de seguridad",
  ];

  const filas = rat.actividades.map((a) =>
    [
      a.numero,
      a.actividad,
      a.finalidad,
      a.baseLicitud,
      a.fundamentoLegal,
      a.titulares,
      a.datos,
      a.datosSensibles ? "Sí" : "No",
      a.destinatarios.length > 0
        ? a.destinatarios.join(" | ")
        : "Sin destinatarios externos",
      a.transferenciaInternacional,
      a.conservacion,
      a.medidasSeguridad.join(" | "),
    ]
      .map(celda)
      .join(";"),
  );

  const cabecera = encabezados.map(celda).join(";");

  const pie = [
    "",
    celda("Responsable del Tratamiento") + ";" + celda(rat.responsable.nombre),
    celda("RUT") + ";" + celda(rat.responsable.rut),
    celda("Domicilio") +
      ";" +
      celda(rat.responsable.domicilio ?? "No declarado"),
    celda("Contacto") +
      ";" +
      celda(rat.responsable.emailContacto ?? "No declarado"),
    celda("DPO") +
      ";" +
      celda(
        rat.responsable.dpoNombre
          ? `${rat.responsable.dpoNombre} <${rat.responsable.dpoEmail ?? "sin correo"}>`
          : "No designado",
      ),
    celda("Encargado") +
      ";" +
      celda(rat.encargado.nombre + " — " + rat.encargado.rol),
    celda("Subencargados") +
      ";" +
      celda(rat.encargado.subencargados.join(" | ")),
    celda("Generado") + ";" + celda(rat.generadoEn),
    celda("Versión") + ";" + celda(rat.version),
    "",
    celda("Campos pendientes") +
      ";" +
      celda(rat.faltantes.length > 0 ? rat.faltantes.join(" | ") : "Ninguno"),
    celda("Advertencia") + ";" + celda(rat.advertencia),
  ].join("\n");

  // BOM explícito: sin esto Excel no reconoce el archivo como UTF-8.
  return "\uFEFF" + cabecera + "\n" + filas.join("\n") + "\n" + pie + "\n";
}

/** Versión en texto plano, para pegar en un correo o imprimir. */
export function ratComoTexto(rat: RegistroActividadesTratamiento): string {
  const lineas: string[] = [
    rat.titulo.toUpperCase(),
    `Versión ${rat.version} · generado ${rat.generadoEn}`,
    "",
    "RESPONSABLE DEL TRATAMIENTO",
    `  ${rat.responsable.nombre || "(sin nombre)"}`,
    `  RUT: ${rat.responsable.rut || "(sin RUT)"}`,
    `  Domicilio: ${rat.responsable.domicilio || "no declarado"}`,
    `  Contacto: ${rat.responsable.emailContacto || "no declarado"}`,
    `  DPO: ${
      rat.responsable.dpoNombre
        ? `${rat.responsable.dpoNombre} <${rat.responsable.dpoEmail ?? "sin correo"}>`
        : "no designado"
    }`,
    "",
    "ENCARGADO",
    `  ${rat.encargado.nombre}`,
    `  ${rat.encargado.rol}`,
    "  Subencargados:",
    ...rat.encargado.subencargados.map((s) => `    · ${s}`),
    "",
    "ACTIVIDADES",
  ];

  for (const a of rat.actividades) {
    lineas.push(
      "",
      `${a.numero}. ${a.actividad}${a.datosSensibles ? "  [DATO SENSIBLE]" : ""}`,
      `   Finalidad: ${a.finalidad}`,
      `   Base de licitud: ${a.baseLicitud}`,
      `   Fundamento: ${a.fundamentoLegal}`,
      `   Titulares: ${a.titulares}`,
      `   Datos: ${a.datos}`,
      `   Destinatarios: ${
        a.destinatarios.length > 0
          ? a.destinatarios.join("; ")
          : "sin destinatarios externos"
      }`,
      `   Transferencia internacional: ${a.transferenciaInternacional}`,
      `   Conservación: ${a.conservacion}`,
      `   Medidas de seguridad: ${a.medidasSeguridad.join(" ")}`,
    );
  }

  lineas.push(
    "",
    "CAMPOS PENDIENTES",
    ...(rat.faltantes.length > 0
      ? rat.faltantes.map((f) => `  · ${f}`)
      : ["  Ninguno."]),
    "",
    "ADVERTENCIA",
    `  ${rat.advertencia}`,
    "",
  );

  return lineas.join("\n");
}

/** Nombre de archivo estable, sin caracteres que Windows rechaza. */
export function nombreArchivoRat(rat: RegistroActividadesTratamiento): string {
  const limpio = (rat.responsable.nombre || "organizacion")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 40);
  const fecha = rat.generadoEn.slice(0, 10);
  return `rat-${limpio || "organizacion"}-${fecha}.csv`;
}
