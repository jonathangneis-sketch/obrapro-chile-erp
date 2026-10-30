/**
 * Aviso fijo de alcance de los documentos eléctricos. Se imprime en la portada
 * de la memoria, en el unilineal (SVG y DXF) y en la pantalla de documentos:
 * lo que sale de este módulo es un borrador técnico para el proyectista, no el
 * expediente que se declara ante la SEC.
 */

export const AVISO_BORRADOR_CORTO =
  "BORRADOR TÉCNICO · no es e-Declarador · verificar en sec.cl";

export const AVISO_BORRADOR_LARGO =
  "Borrador técnico para revisión del instalador o profesional responsable. " +
  "No es el expediente del e-Declarador ni reemplaza los planos, las pruebas " +
  "ni el informe de imágenes que exige la SEC. Antes de presentar, verificar " +
  "el formulario y los requisitos vigentes en sec.cl.";

/** Versión sin tildes ni símbolos para DXF R12 (ASCII). */
export const AVISO_BORRADOR_ASCII =
  "BORRADOR TECNICO - no es e-Declarador - verificar en sec.cl";
