/**
 * OBRAPRO CHILE — Dominio de Privacidad y Retención de Datos (Ley N° 21.719)
 *
 * Funciones puras para determinar los plazos de custodia legal obligatoria,
 * el momento en que se permite el bloqueo o anonimización, y la protección
 * de la integridad referencial contable y laboral (Art. 514 Código del Trabajo
 * y Art. 200 Código Tributario).
 */

export type TipoDatoPersonal =
  | "documento_laboral"
  | "registro_asistencia"
  | "documento_tributario"
  | "denuncia_karin"
  | "log_auditoria";

export interface EvaluacionRetencion {
  tipoDato: TipoDatoPersonal;
  fechaEvento: string;
  fechaReferencia: string;
  aniosCustodiaExigida: number;
  fechaLimiteCustodia: string;
  enCustodiaObligatoria: boolean;
  permiteBorradoFisico: boolean;
  accionRecomendada: "conservar" | "anonimizar_y_bloquear" | "purgar";
  fundamentoLegal: string;
  advertenciaIntegridad?: string;
}

const REGLAS_RETENCION: Record<
  TipoDatoPersonal,
  { anios: number; fundamento: string; preservaIntegridadHistorica: boolean }
> = {
  documento_laboral: {
    anios: 5,
    fundamento:
      "Art. 514 del Código del Trabajo (plazo de prescripción de acciones y fiscalización de la DT).",
    preservaIntegridadHistorica: true,
  },
  registro_asistencia: {
    anios: 5,
    fundamento:
      "Resoluciones Exentas de la Dirección del Trabajo sobre custodia de registros de control de jornada.",
    preservaIntegridadHistorica: true,
  },
  documento_tributario: {
    anios: 6,
    fundamento:
      "Arts. 200 y 201 del Código Tributario (plazo extraordinario de revisión y prescripción del SII).",
    preservaIntegridadHistorica: true,
  },
  denuncia_karin: {
    anios: 5,
    fundamento:
      "Ley N° 21.643 (Ley Karin) y plazos de archivo confidencial de sumarios e investigaciones laborales.",
    preservaIntegridadHistorica: false,
  },
  log_auditoria: {
    anios: 2,
    fundamento:
      "Ley N° 21.719 Art. 14 (responsabilidad proactiva y trazabilidad de accesos).",
    preservaIntegridadHistorica: false,
  },
};

function parsearFecha(iso: string): Date {
  const [anio, mes, dia] = iso.split("-").map(Number);
  return new Date(Date.UTC(anio, (mes ?? 1) - 1, dia ?? 1));
}

function sumarAnios(iso: string, anios: number): string {
  const [a, m, d] = iso.split("-");
  const nuevoAnio = Number(a) + anios;
  return `${nuevoAnio}-${m}-${d}`;
}

/**
 * Evalúa si un registro personal se encuentra en período de retención legal obligatoria
 * o si procede su bloqueo, anonimización o purga bajo la Ley 21.719.
 *
 * @param tipoDato - Categoría de dato o documento
 * @param fechaEvento - Fecha de término del contrato, emisión de DTE, o cierre del evento (AAAA-MM-DD)
 * @param fechaReferencia - Fecha contra la que se evalúa (por defecto 2026-11-01)
 */
export function calcularRetencionDatos(
  tipoDato: TipoDatoPersonal,
  fechaEvento: string,
  fechaReferencia: string = "2026-11-01",
): EvaluacionRetencion {
  const regla = REGLAS_RETENCION[tipoDato];
  const fechaLimiteCustodia = sumarAnios(fechaEvento, regla.anios);

  const tRef = parsearFecha(fechaReferencia).getTime();
  const tLimite = parsearFecha(fechaLimiteCustodia).getTime();

  const enCustodiaObligatoria = tRef < tLimite;

  let accionRecomendada: EvaluacionRetencion["accionRecomendada"];
  let permiteBorradoFisico: boolean;
  let advertenciaIntegridad: string | undefined;

  if (enCustodiaObligatoria) {
    accionRecomendada = "conservar";
    permiteBorradoFisico = false;
    advertenciaIntegridad =
      "El derecho de cancelación (borrado) está suspendido legalmente por deber de custodia ante la DT/SII.";
  } else {
    permiteBorradoFisico = !regla.preservaIntegridadHistorica;
    accionRecomendada = regla.preservaIntegridadHistorica
      ? "anonimizar_y_bloquear"
      : "purgar";
    if (regla.preservaIntegridadHistorica) {
      advertenciaIntegridad =
        "Para no corromper la trazabilidad histórica de libros o declaraciones contables, se anonimiza en lugar de borrar físicamente.";
    }
  }

  return {
    tipoDato,
    fechaEvento,
    fechaReferencia,
    aniosCustodiaExigida: regla.anios,
    fechaLimiteCustodia,
    enCustodiaObligatoria,
    permiteBorradoFisico,
    accionRecomendada,
    fundamentoLegal: regla.fundamento,
    advertenciaIntegridad,
  };
}

export interface RegistroPersonalCustodia {
  id: string;
  tipoDato: TipoDatoPersonal;
  fechaEvento: string;
  referencia?: string;
}

/**
 * Función pura que, dada una lista de registros y una fecha de corte/referencia,
 * lista aquellos registros cuyo plazo de custodia obligatoria ha expirado.
 */
export function listarRegistrosFueraDePlazo<T extends RegistroPersonalCustodia>(
  registros: T[],
  fechaReferencia: string = "2026-11-01",
): Array<{ registro: T; evaluacion: EvaluacionRetencion }> {
  return registros
    .map((registro) => ({
      registro,
      evaluacion: calcularRetencionDatos(
        registro.tipoDato,
        registro.fechaEvento,
        fechaReferencia,
      ),
    }))
    .filter((item) => !item.evaluacion.enCustodiaObligatoria);
}
