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

/**
 * Dirección de la obra en una línea para los documentos del parte. En la ficha
 * de obra `ubicacion` es un objeto ({ direccion, comuna, region }); las obras
 * antiguas la guardaron como texto.
 */
export function direccionDeObra(proyecto: Record<string, unknown>): string {
  const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const { ubicacion } = proyecto;
  const u = (ubicacion && typeof ubicacion === "object" ? ubicacion : {}) as Record<string, unknown>;
  const calle = texto(u.direccion) || texto(proyecto.direccion) || texto(ubicacion);
  const comuna = texto(u.comuna) || texto(proyecto.comuna);
  if (!comuna || calle.toLowerCase().includes(comuna.toLowerCase())) return calle;
  return calle ? `${calle}, ${comuna}` : comuna;
}
