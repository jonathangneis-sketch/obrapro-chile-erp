/**
 * OBRAPRO CHILE — Resumen de la asistencia del día (lógica pura)
 *
 * Responde las tres preguntas que abren la jornada de un jefe de obra:
 * cuánta gente debería estar, cuánta marcó, y por qué vía lo hizo.
 *
 * Vive acá y no dentro del hook porque es aritmética con reglas —fecha local,
 * trabajadores únicos, rango horario— y eso se prueba sin React ni Firestore,
 * igual que el resto de `domain/hr`. El hook solo trae los datos y llama a
 * `resumirAsistenciaDelDia`.
 */

/** Métodos con que se puede registrar una marca (ver `@/types/asistencia`). */
export type MetodoMarcajeResumen = "qr_scan" | "capataz" | "manual_supervisor";

/**
 * Lo mínimo que este módulo necesita de una marca. Se declara estructural a
 * propósito: así se puede probar con objetos planos, sin construir un
 * `Timestamp` de Firestore ni un `MarcajeAsistencia` completo.
 */
export interface MarcajeParaResumen {
  trabajadorId: string;
  metodo: MetodoMarcajeResumen;
  /** `Timestamp` de Firestore, `Date`, o null si `serverTimestamp()` no resolvió aún. */
  timestamp: unknown;
}

export interface ResumenAsistenciaDia {
  dotacionEsperada: number;
  /** Trabajadores DISTINTOS con al menos una marca — no el total de marcas. */
  presentes: number;
  /** dotacionEsperada − presentes, nunca negativo. */
  sinMarca: number;
  totalMarcas: number;
  marcasPorQR: number;
  marcasPorCapataz: number;
  marcasPorSupervisor: number;
  /** "HH:MM" de la primera marca del día, null si no hubo ninguna con hora válida. */
  primeraMarca: string | null;
  ultimaMarca: string | null;
}

export const ZONA_HORARIA_CHILE = "America/Santiago";

/**
 * Fecha de HOY en Chile, "YYYY-MM-DD".
 *
 * NO usar `new Date().toISOString().slice(0, 10)`: eso entrega la fecha UTC y
 * Chile va 3 o 4 horas atrás según el horario de verano. Pasadas las 20:00
 * (21:00 en invierno) el UTC ya corrió al día siguiente, así que el panel de
 * asistencia se vaciaría solo justo durante el turno de noche — que es cuando
 * más importa saber quién está en obra.
 */
export function fechaHoyChile(ahora: Date = new Date()): string {
  // "en-CA" entrega YYYY-MM-DD directamente, sin armar el string a mano.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA_CHILE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(ahora);
}

/** Hora "HH:MM" en horario de Chile. */
export function horaChile(fecha: Date): string {
  return new Intl.DateTimeFormat("es-CL", {
    timeZone: ZONA_HORARIA_CHILE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(fecha);
}

/**
 * Normaliza el `timestamp` de una marca a `Date`.
 *
 * Firestore entrega un `Timestamp` con `.toDate()`, pero una escritura
 * optimista puede traer null mientras `serverTimestamp()` no resuelve. Esas
 * marcas se cuentan igual en los totales —existen— pero quedan fuera del
 * rango horario en vez de romper el panel.
 */
export function fechaDeMarcaje(timestamp: unknown): Date | null {
  if (timestamp instanceof Date) {
    return Number.isNaN(timestamp.getTime()) ? null : timestamp;
  }
  if (
    timestamp &&
    typeof timestamp === "object" &&
    "toDate" in timestamp &&
    typeof (timestamp as { toDate: unknown }).toDate === "function"
  ) {
    const d = (timestamp as { toDate: () => Date }).toDate();
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
  }
  return null;
}

/**
 * Resume las marcas válidas de un día contra la dotación activa.
 *
 * `marcajes` deben venir ya filtradas por fecha y por estado "valido" — este
 * módulo no sabe de estados ni de queries, solo cuenta.
 */
export function resumirAsistenciaDelDia(
  marcajes: readonly MarcajeParaResumen[],
  totalTrabajadoresActivos: number,
): ResumenAsistenciaDia {
  const dotacionEsperada = Math.max(0, totalTrabajadoresActivos || 0);

  // Trabajadores distintos, no marcas: una persona que marca entrada, colación
  // y salida es UNA persona presente, no cuatro.
  const presentes = new Set(marcajes.map((m) => m.trabajadorId)).size;

  const fechas = marcajes
    .map((m) => fechaDeMarcaje(m.timestamp))
    .filter((d): d is Date => d !== null)
    .sort((a, b) => a.getTime() - b.getTime());

  return {
    dotacionEsperada,
    presentes,
    // Un trabajador dado de baja que igual marcó puede dejar presentes >
    // dotación: el faltante es 0, nunca un negativo que confunda el panel.
    sinMarca: Math.max(0, dotacionEsperada - presentes),
    totalMarcas: marcajes.length,
    marcasPorQR: marcajes.filter((m) => m.metodo === "qr_scan").length,
    marcasPorCapataz: marcajes.filter((m) => m.metodo === "capataz").length,
    marcasPorSupervisor: marcajes.filter(
      (m) => m.metodo === "manual_supervisor",
    ).length,
    primeraMarca: fechas.length > 0 ? horaChile(fechas[0]) : null,
    ultimaMarca: fechas.length > 0 ? horaChile(fechas[fechas.length - 1]) : null,
  };
}

/**
 * Dotación que va en el libro de asistencia del día: solo fichas activas o con
 * licencia (mismo criterio que la identificación por QR). Finiquitados e
 * inactivos no deben aparecer como «pendiente» ni inflar los totales.
 */
export function dotacionParaAsistencia<T extends { estado?: string | null }>(trabajadores: readonly T[]): T[] {
  return trabajadores.filter((t) => t.estado === "activo" || t.estado === "licencia");
}
