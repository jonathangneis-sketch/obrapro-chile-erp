/**
 * Respuesta de `/api/portal/verificar/[id]` y cómo se lee en la pantalla pública.
 */

export interface DocumentoVerificado {
  tipo?: "liquidacion" | "contrato" | "carta162" | "anexo";
  periodo: string | null;
  empresa: string;
  rutTrabajador: string;
  emitidaEn: string | null;
  firmada: boolean;
  firmadaEn: string | null;
  codigoVerificacion: string;
}

export interface RespuestaVerificacion {
  encontrado: boolean;
  requiereCodigo?: boolean;
  valido?: boolean;
  /** `true`: el contenido sigue igual. `false`: cambió. `null`: no se pudo comprobar (contratos). */
  integro?: boolean | null;
  mensaje?: string;
  aviso?: string;
  documento?: DocumentoVerificado;
}

export type ResultadoVerificacion =
  | "inexistente"
  | "requiere-codigo"
  | "codigo-incorrecto"
  | "alterado"
  | "valido"
  | "valido-sin-integridad";

/** Qué mostrar según lo que respondió la API. */
export function interpretarRespuesta(r: RespuestaVerificacion | null): ResultadoVerificacion | null {
  if (!r) return null;
  if (!r.encontrado) return "inexistente";
  if (r.requiereCodigo) return "requiere-codigo";
  if (!r.valido) return "codigo-incorrecto";
  if (r.integro === false) return "alterado";
  if (r.integro === null || r.integro === undefined) return "valido-sin-integridad";
  return "valido";
}
