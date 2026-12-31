/**
 * Lista blanca de lo que el cliente puede escribir en un APU o un recurso, la
 * misma al crear (POST) y al editar (PUT).
 */

/**
 * Campos que el cliente puede editar en un APU. Quedan fuera `id`,
 * `organizationId`, `creadoEn`, `actualizadoEn` (los pone el servidor) y
 * `costoDirecto` / `recursosIds` (los recalcula el servidor desde `detalles`).
 */
export const CAMPOS_EDITABLES_APU = [
  "codigo",
  "version",
  "estado",
  "descripcion",
  "unidad",
  "codigoClasificacion",
  "rendimientoDiario",
  "unidadRendimiento",
  "duracion",
  "leyesSocialesPct",
  "dependencies",
  "predecesoras",
  "sucesoras",
  "cuadrillaSugerida",
  "tipoActividad",
  "detalles",
] as const;

/**
 * Campos que el cliente puede editar en un recurso. Quedan fuera `id`,
 * `organizationId`, `codigo` (lo asigna el servidor), `activo` (solo vía
 * `action`) y `actualizadoEn`.
 */
export const CAMPOS_EDITABLES_RECURSO = [
  "descripcion",
  "categoria",
  "unidad",
  "precioBase",
  "moneda",
  "codigoClasificacion",
  "proveedor",
  "observaciones",
] as const;
