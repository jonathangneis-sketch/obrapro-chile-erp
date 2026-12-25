/**
 * Conciliación entre el marcaje legal y la asistencia que paga (gap G-02).
 *
 * ── El problema ─────────────────────────────────────────────────────────────
 * ObraPro tiene DOS registros del mismo día de trabajo:
 *
 *   1. `resumen_jornada` — derivado de los marcajes QR. Tiene respaldo legal:
 *      timestamp de servidor, cadena de hashes SHA-256, geocerca y bitácora
 *      inmutable (Res. Ex. N°38 de la Dirección del Trabajo). Se calcula, se
 *      persiste y está blindado en `firestore.rules`.
 *
 *   2. `asistencia_diaria` — lo que el capataz digita a mano. Es lo que alimenta
 *      la liquidación de sueldo y, desde 2026-08-13, la imputación de costo a
 *      la partida.
 *
 * Verificado el 2026-08-13: `resumen_jornada` tiene CERO consumidores en la UI.
 * O sea, las horas con respaldo legal se calculan y se ignoran, y las horas que
 * pagan son las tecleadas a mano. Ante un reclamo en la Inspección del Trabajo,
 * la empresa tendría que explicar por qué liquidó horas distintas de las que su
 * propio sistema registró.
 *
 * ── Criterio de conciliación ────────────────────────────────────────────────
 * NO se resuelve en silencio a favor de ninguno de los dos, y la razón importa:
 *
 *   · El marcaje manda en las HORAS. Es la evidencia legal; si se dejara ganar
 *     al dato tecleado, el marcaje sería decorativo y el sistema pagaría cifras
 *     que no puede acreditar.
 *
 *   · El registro manual manda en la PARTIDA. El QR no sabe —ni puede saber— en
 *     qué partida del presupuesto trabajó la persona ese día. Ese dato solo lo
 *     tiene el capataz.
 *
 *   · Las diferencias se REPORTAN, no se ocultan. Un trabajador que olvidó
 *     marcar la salida genera una discrepancia legítima que alguien debe
 *     resolver a mano. Sobrescribir sin avisar convertiría un error corregible
 *     en un dato perdido.
 *
 * Es una función pura: se testea sin Firestore.
 */

/** Datos del marcaje legal que importan para conciliar. */
export interface JornadaMarcada {
  horasOrdinarias: number;
  /** OJO: en `ResumenJornada` el campo es `horasExtra` (singular). */
  horasExtra: number;
  /** OJO: en `ResumenJornada` el campo es `minutosAtraso` (invertido). */
  minutosAtraso: number;
  estadoJornada: "completa" | "parcial" | "ausente" | "justificada";
  anomalias?: string[];
}

/** Datos del registro manual del capataz. */
export interface JornadaManual {
  estado: "presente" | "ausente" | "licencia" | "vacaciones";
  horasOrdinarias?: number;
  /** OJO: acá el campo es `horasExtras` (plural). */
  horasExtras?: number;
  /** OJO: acá el campo es `atrasoMinutos` (invertido). */
  atrasoMinutos?: number;
  partidaId?: string;
}

export type TipoDiscrepancia =
  | "sin_marcaje"
  | "sin_registro_manual"
  | "horas_ordinarias"
  | "horas_extras"
  | "atraso"
  | "estado"
  | "anomalia_marcaje";

export type SeveridadDiscrepancia = "info" | "revisar" | "bloqueante";

export interface Discrepancia {
  tipo: TipoDiscrepancia;
  severidad: SeveridadDiscrepancia;
  /** Qué dice el marcaje. `null` cuando no hay marcaje. */
  valorMarcaje: number | string | null;
  /** Qué dice el registro manual. `null` cuando no hay registro. */
  valorManual: number | string | null;
  mensaje: string;
}

export interface JornadaConciliada {
  /** Horas que deben liquidarse y costearse. */
  horasOrdinarias: number;
  horasExtras: number;
  atrasoMinutos: number;
  estado: "presente" | "ausente" | "licencia" | "vacaciones";
  /** Partida a la que se imputa el costo. Solo puede venir del registro manual. */
  partidaId?: string;
  /** true si las horas provienen de marcajes con respaldo legal. */
  respaldadaPorMarcaje: boolean;
  discrepancias: Discrepancia[];
  /** true si hay algo que impide liquidar sin revisión humana. */
  requiereRevision: boolean;
}

/** Diferencia de horas que se considera ruido de redondeo y no se reporta. */
const TOLERANCIA_HORAS = 0.05; // 3 minutos
/** Diferencia de minutos de atraso que se considera ruido. */
const TOLERANCIA_MINUTOS = 5;

function estadoDesdeMarcaje(
  estadoJornada: JornadaMarcada["estadoJornada"],
): JornadaConciliada["estado"] {
  return estadoJornada === "ausente" ? "ausente" : "presente";
}

/**
 * Concilia el marcaje legal con el registro manual de un día.
 *
 * @param marcaje Resumen derivado de los marcajes QR. `null` si no hubo.
 * @param manual  Registro tecleado por el capataz. `null` si no existe.
 */
export function conciliarJornada(
  marcaje: JornadaMarcada | null,
  manual: JornadaManual | null,
): JornadaConciliada {
  const discrepancias: Discrepancia[] = [];

  // ── Caso 1: no hay nada ────────────────────────────────────────────────────
  if (!marcaje && !manual) {
    return {
      horasOrdinarias: 0,
      horasExtras: 0,
      atrasoMinutos: 0,
      estado: "ausente",
      respaldadaPorMarcaje: false,
      discrepancias: [],
      requiereRevision: false,
    };
  }

  // ── Caso 2: solo registro manual, sin marcaje ──────────────────────────────
  // Es el caso legalmente delicado: se pagaría un día que el sistema no puede
  // acreditar. Se permite (hay motivos válidos: falla del equipo, trabajo fuera
  // de faena), pero queda marcado para que exista un responsable de la decisión.
  if (!marcaje && manual) {
    const presente = manual.estado === "presente";
    if (presente) {
      discrepancias.push({
        tipo: "sin_marcaje",
        severidad: "revisar",
        valorMarcaje: null,
        valorManual: manual.horasOrdinarias ?? 0,
        mensaje:
          "Día registrado como presente sin ningún marcaje que lo respalde. " +
          "Requiere justificación documentada.",
      });
    }
    return {
      horasOrdinarias: manual.horasOrdinarias ?? 0,
      horasExtras: manual.horasExtras ?? 0,
      atrasoMinutos: manual.atrasoMinutos ?? 0,
      estado: manual.estado,
      partidaId: manual.partidaId,
      respaldadaPorMarcaje: false,
      discrepancias,
      requiereRevision: presente,
    };
  }

  // ── Caso 3: hay marcaje ────────────────────────────────────────────────────
  const m = marcaje!;

  // Sin registro manual no hay partida: el costo del día no se puede imputar.
  if (!manual) {
    discrepancias.push({
      tipo: "sin_registro_manual",
      severidad: "revisar",
      valorMarcaje: m.horasOrdinarias,
      valorManual: null,
      mensaje:
        "Hay marcajes del día pero nadie asignó la partida. " +
        "Las horas no se pueden imputar a costo de obra.",
    });
    return {
      horasOrdinarias: m.horasOrdinarias,
      horasExtras: m.horasExtra,
      atrasoMinutos: m.minutosAtraso,
      estado: estadoDesdeMarcaje(m.estadoJornada),
      respaldadaPorMarcaje: true,
      discrepancias,
      requiereRevision: true,
    };
  }

  // Ambos existen: el marcaje gana en horas, el manual aporta la partida.
  const estadoMarcaje = estadoDesdeMarcaje(m.estadoJornada);

  if (manual.estado !== estadoMarcaje) {
    // Licencia y vacaciones NO son contradicciones: son justificaciones
    // administrativas que el marcaje no puede conocer.
    const esJustificacion =
      manual.estado === "licencia" || manual.estado === "vacaciones";
    discrepancias.push({
      tipo: "estado",
      severidad: esJustificacion ? "info" : "revisar",
      valorMarcaje: estadoMarcaje,
      valorManual: manual.estado,
      mensaje: esJustificacion
        ? `Registrado como ${manual.estado}; el marcaje no conoce las justificaciones administrativas.`
        : `El marcaje indica "${estadoMarcaje}" y el registro manual dice "${manual.estado}".`,
    });
  }

  // Si el capataz justificó el día, la justificación manda sobre el marcaje.
  const esDiaJustificado =
    manual.estado === "licencia" || manual.estado === "vacaciones";
  if (esDiaJustificado) {
    return {
      horasOrdinarias: 0,
      horasExtras: 0,
      atrasoMinutos: 0,
      estado: manual.estado,
      partidaId: manual.partidaId,
      respaldadaPorMarcaje: true,
      discrepancias,
      requiereRevision: false,
    };
  }

  const compararHoras = (
    tipo: TipoDiscrepancia,
    etiqueta: string,
    delMarcaje: number,
    delManual: number | undefined,
  ) => {
    if (delManual === undefined) return;
    if (Math.abs(delMarcaje - delManual) > TOLERANCIA_HORAS) {
      discrepancias.push({
        tipo,
        severidad: "revisar",
        valorMarcaje: delMarcaje,
        valorManual: delManual,
        mensaje:
          `${etiqueta}: el marcaje registra ${delMarcaje} y el capataz anotó ${delManual}. ` +
          "Prevalece el marcaje.",
      });
    }
  };

  compararHoras("horas_ordinarias", "Horas ordinarias", m.horasOrdinarias, manual.horasOrdinarias);
  compararHoras("horas_extras", "Horas extraordinarias", m.horasExtra, manual.horasExtras);

  if (
    manual.atrasoMinutos !== undefined &&
    Math.abs(m.minutosAtraso - manual.atrasoMinutos) > TOLERANCIA_MINUTOS
  ) {
    discrepancias.push({
      tipo: "atraso",
      severidad: "info",
      valorMarcaje: m.minutosAtraso,
      valorManual: manual.atrasoMinutos,
      mensaje: `Atraso: marcaje ${m.minutosAtraso} min, registro manual ${manual.atrasoMinutos} min.`,
    });
  }

  for (const anomalia of m.anomalias ?? []) {
    discrepancias.push({
      tipo: "anomalia_marcaje",
      // Un marcaje fuera de la geocerca es la anomalía que más se usa para
      // impugnar un registro de asistencia: bloquea hasta que alguien la revise.
      severidad: anomalia === "fuera_geocerca" ? "bloqueante" : "revisar",
      valorMarcaje: anomalia,
      valorManual: null,
      mensaje: `Anomalía detectada en el marcaje: ${anomalia}.`,
    });
  }

  return {
    horasOrdinarias: m.horasOrdinarias,
    horasExtras: m.horasExtra,
    atrasoMinutos: m.minutosAtraso,
    estado: estadoMarcaje,
    partidaId: manual.partidaId,
    respaldadaPorMarcaje: true,
    discrepancias,
    requiereRevision: discrepancias.some(
      (d) => d.severidad === "revisar" || d.severidad === "bloqueante",
    ),
  };
}

// ─── Resumen de PERIODO para precargar la liquidación (gap "asistencia → liquidación") ──
//
// `conciliarJornada`/`resumirConciliacion` trabajan día a día (el panel de
// conciliación). Para precargar horas extra y días trabajados en el
// formulario de liquidación se necesita, además, un agregado del MES
// completo — pero la fuente sigue siendo la misma: el marcaje con respaldo
// legal (`resumen_jornada`), nunca el registro manual. Ver la nota de
// cabecera de este archivo sobre por qué el marcaje manda en las horas.
//
// Es deliberado que esta agregación NO cruce contra `asistencia_diaria`: acá
// no se decide qué paga (eso lo sigue confirmando quien liquida, mirando el
// número sugerido), solo se resume lo que el sistema de marcaje acreditó.

/** Un día del periodo con su jornada marcada (o `null` si ese día no hubo marcaje). */
export interface DiaJornadaPeriodo {
  /** "YYYY-MM-DD" */
  fecha: string;
  jornada: JornadaMarcada;
  /** Decisión de RR.HH. sobre las horas extra del día; sin dato se trata como "pendiente". */
  estadoHorasExtra?: "pendiente" | "aprobado" | "rechazado";
  /** Horas extra que RR.HH. aprobó (puede ser menos que las marcadas). */
  horasExtraAprobadas?: number;
}

export interface ResumenPeriodoAsistencia {
  /** Días del periodo con al menos un marcaje. */
  diasConMarcaje: number;
  diasCompletos: number;
  diasParciales: number;
  diasAusentes: number;
  diasJustificados: number;
  horasOrdinariasTotales: number;
  /**
   * Horas extra APROBADAS por RR.HH. en el periodo: las únicas que se sugieren
   * para pagar. Las pendientes y las rechazadas no entran (pagar horas
   * rechazadas, o dejar sin pagar las aprobadas, es un pasivo laboral).
   */
  horasExtrasTotales: number;
  /** Horas extra marcadas que aún esperan decisión de RR.HH. (no se suman a `horasExtrasTotales`). */
  horasExtrasPendientes: number;
  /** Días con al menos una anomalía reportada por el marcaje. */
  diasConAnomalias: number;
  /** Fechas con una anomalía que la conciliación trata como bloqueante (fuera de geocerca). */
  fechasConAnomaliaBloqueante: string[];
  /**
   * Sugerencia de "días trabajados" para el prorrateo de la liquidación
   * (`InputLiquidacionCompleta.diasTrabajados`): completos + parciales +
   * justificados. Un día "ausente" no cuenta como trabajado aunque tenga
   * marcaje (p. ej. solo un marcaje suelto sin salida registrada como tal).
   */
  diasTrabajadosSugeridos: number;
}

/**
 * Agrega las jornadas marcadas de un periodo en la sugerencia que precarga
 * el formulario de liquidación. Función pura: no consulta Firestore, no
 * decide nada — el llamador sigue siendo quien confirma o ajusta el valor
 * antes de guardar.
 */
export function resumirPeriodoParaLiquidacion(
  dias: DiaJornadaPeriodo[],
): ResumenPeriodoAsistencia {
  let diasCompletos = 0;
  let diasParciales = 0;
  let diasAusentes = 0;
  let diasJustificados = 0;
  let horasOrdinariasTotales = 0;
  let horasExtrasTotales = 0;
  let horasExtrasPendientes = 0;
  let diasConAnomalias = 0;
  const fechasConAnomaliaBloqueante: string[] = [];

  for (const { fecha, jornada, estadoHorasExtra, horasExtraAprobadas } of dias) {
    switch (jornada.estadoJornada) {
      case "completa":
        diasCompletos++;
        break;
      case "parcial":
        diasParciales++;
        break;
      case "ausente":
        diasAusentes++;
        break;
      case "justificada":
        diasJustificados++;
        break;
    }

    horasOrdinariasTotales += jornada.horasOrdinarias;
    const estadoHE = estadoHorasExtra ?? "pendiente";
    if (estadoHE === "aprobado") {
      horasExtrasTotales += Math.max(0, Math.min(horasExtraAprobadas ?? 0, jornada.horasExtra));
    } else if (estadoHE === "pendiente") {
      horasExtrasPendientes += jornada.horasExtra;
    }

    const anomalias = jornada.anomalias ?? [];
    if (anomalias.length > 0) {
      diasConAnomalias++;
      if (anomalias.includes("fuera_geocerca")) {
        fechasConAnomaliaBloqueante.push(fecha);
      }
    }
  }

  return {
    diasConMarcaje: dias.length,
    diasCompletos,
    diasParciales,
    diasAusentes,
    diasJustificados,
    horasOrdinariasTotales: Math.round(horasOrdinariasTotales * 100) / 100,
    horasExtrasTotales: Math.round(horasExtrasTotales * 100) / 100,
    horasExtrasPendientes: Math.round(horasExtrasPendientes * 100) / 100,
    diasConAnomalias,
    fechasConAnomaliaBloqueante,
    diasTrabajadosSugeridos: diasCompletos + diasParciales + diasJustificados,
  };
}

/** Resumen para el panel de conciliación del día. */
export function resumirConciliacion(jornadas: JornadaConciliada[]): {
  total: number;
  conRespaldo: number;
  sinRespaldo: number;
  requierenRevision: number;
  bloqueantes: number;
} {
  return {
    total: jornadas.length,
    conRespaldo: jornadas.filter((j) => j.respaldadaPorMarcaje).length,
    sinRespaldo: jornadas.filter((j) => !j.respaldadaPorMarcaje).length,
    requierenRevision: jornadas.filter((j) => j.requiereRevision).length,
    bloqueantes: jornadas.filter((j) =>
      j.discrepancias.some((d) => d.severidad === "bloqueante"),
    ).length,
  };
}
