/**
 * Accesos de la ficha de obra. Las rutas son relativas a
 * /dashboard/proyectos/{id}/ y el test comprueba que cada una tenga página.
 *
 * Los principales son lo que se usa en terreno todos los días (pensados para
 * el pulgar del jefe de obra); el resto queda detrás de «Más».
 */
export type IconoObra =
  | "parte" | "asistencia" | "plan" | "bodega" | "sso" | "calidad" | "oc"
  | "presupuesto" | "cubicacion" | "programacion" | "ingenieria" | "ejecucion"
  | "finanzas" | "subcontratos" | "compras" | "permisos" | "documentos" | "ia"
  | "expediente" | "gastos" | "edp";

export interface AccesoObra {
  ruta: string;
  etiqueta: string;
  icono: IconoObra;
}

export const ACCESOS_PRINCIPALES_OBRA: AccesoObra[] = [
  { ruta: "ejecucion/parte-diario", etiqueta: "Parte diario", icono: "parte" },
  { ruta: "ejecucion/rrhh/asistencia", etiqueta: "Asistencia", icono: "asistencia" },
  { ruta: "plan-semanal", etiqueta: "Plan semanal", icono: "plan" },
  { ruta: "bodega", etiqueta: "Bodega", icono: "bodega" },
  { ruta: "sso", etiqueta: "Prevención", icono: "sso" },
  { ruta: "calidad", etiqueta: "Calidad", icono: "calidad" },
  { ruta: "abastecimiento/aprobaciones", etiqueta: "Aprobar OC", icono: "oc" },
  { ruta: "presupuesto", etiqueta: "Presupuesto", icono: "presupuesto" },
];

export const ACCESOS_MAS_OBRA: AccesoObra[] = [
  { ruta: "ejecucion", etiqueta: "Ejecución", icono: "ejecucion" },
  { ruta: "programacion", etiqueta: "Programación", icono: "programacion" },
  { ruta: "cubicacion", etiqueta: "Cubicación", icono: "cubicacion" },
  { ruta: "ingenieria", etiqueta: "Ingeniería", icono: "ingenieria" },
  { ruta: "finanzas", etiqueta: "Finanzas", icono: "finanzas" },
  { ruta: "finanzas/gastos", etiqueta: "Gastos", icono: "gastos" },
  { ruta: "finanzas/edp", etiqueta: "Estados de pago", icono: "edp" },
  { ruta: "ejecucion/subcontratos", etiqueta: "Subcontratos", icono: "subcontratos" },
  { ruta: "compras", etiqueta: "Compras", icono: "compras" },
  { ruta: "permisos", etiqueta: "Permisos", icono: "permisos" },
  { ruta: "ejecucion/expediente-dom", etiqueta: "Expediente DOM", icono: "expediente" },
  { ruta: "documentacion", etiqueta: "Documentación", icono: "documentos" },
  { ruta: "asistentes", etiqueta: "Asistentes", icono: "ia" },
  { ruta: "ia", etiqueta: "Copiloto IA", icono: "ia" },
];
