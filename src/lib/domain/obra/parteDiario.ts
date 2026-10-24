export interface DatosOperativosRdo {
  horaInicio: string;
  horaTermino: string;
  condicionManana: string;
  condicionTarde: string;
  horasPerdidas: string;
  causaParalizacion: string;
  actividades: string;
  frentes: string;
  restricciones: string;
  maquinaria: string;
  materiales: string;
  subcontratos: string;
  charlaSeguridad: string;
  asistentesCharla: string;
  incidentes: string;
  visitasInstrucciones: string;
  observaciones: string;
}

export const OPERATIVO_VACIO: DatosOperativosRdo = {
  horaInicio: "",
  horaTermino: "",
  condicionManana: "",
  condicionTarde: "",
  horasPerdidas: "",
  causaParalizacion: "",
  actividades: "",
  frentes: "",
  restricciones: "",
  maquinaria: "",
  materiales: "",
  subcontratos: "",
  charlaSeguridad: "",
  asistentesCharla: "",
  incidentes: "",
  visitasInstrucciones: "",
  observaciones: "",
};

/** Conversión estricta para persistir horas: un vacío significa dato faltante. */
export function horasPerdidasRegistradas(valor: string): number | null {
  if (!valor.trim()) return null;
  const numero = Number(valor);
  if (!Number.isFinite(numero) || numero < 0)
    throw new Error("Las horas perdidas deben ser un número no negativo.");
  return numero;
}
