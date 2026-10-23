/**
 * Fuente única de presión admisible para el predimensionamiento de zapatas.
 * El valor se transcribe del informe geotécnico firmado; no se infiere desde
 * N-SPT ni se recalcula mediante una correlación sin fuente normativa.
 */
export interface EstudioGeotecnicoInput {
  tensionAdmisibleKNm2: number | null;
  referenciaInforme: string;
  fechaInforme: string;
  profesionalResponsable: string;
}

export const ESTUDIO_GEOTECNICO_VACIO: EstudioGeotecnicoInput = {
  tensionAdmisibleKNm2: null,
  referenciaInforme: "",
  fechaInforme: "",
  profesionalResponsable: "",
};

export function fechaIsoValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const parsed = new Date(`${fecha}T00:00:00.000Z`);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === fecha
  );
}

/** Devuelve q_adm solo con trazabilidad mínima al informe profesional. */
export function resolverTensionAdmisibleInforme(
  estudio: Partial<EstudioGeotecnicoInput> | null | undefined,
): number | null {
  if (!estudio) return null;
  const qAdm = estudio.tensionAdmisibleKNm2;
  if (
    typeof qAdm !== "number" ||
    !Number.isFinite(qAdm) ||
    qAdm <= 0 ||
    !estudio.referenciaInforme?.trim() ||
    !fechaIsoValida(estudio.fechaInforme ?? "") ||
    !estudio.profesionalResponsable?.trim()
  ) {
    return null;
  }
  return qAdm;
}
