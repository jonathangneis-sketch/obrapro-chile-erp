/**
 * Accesos de la ficha de obra. Las rutas son relativas a
 * /dashboard/proyectos/{id}/ y el test comprueba que cada una tenga página.
 *
 * Los principales son lo que se usa en terreno todos los días y van primero en
 * su tema. Desde el 30-dic-2026 la ficha muestra todos a la vista, por tema y
 * con una línea que dice qué hay adentro; ya no hay botón «Más».
 *
 * Nunca se enlaza una pantalla «aún no disponible»: un botón que lleva a un
 * aviso de «en construcción» le quita seriedad al producto frente a la
 * empresa (el test lo comprueba). Calidad (No Conformidades) y Documentación
 * (CDE) volvieron en dic-2026 porque ya tienen backend y reglas propias.
 */
export type IconoObra =
  | "parte" | "asistencia" | "plan" | "bodega" | "sso" | "calidad" | "oc"
  | "presupuesto" | "cubicacion" | "programacion" | "ingenieria" | "ejecucion"
  | "finanzas" | "subcontratos" | "compras" | "permisos" | "documentos" | "ia"
  | "expediente" | "gastos" | "edp";

/** Temas en que se ordenan todos los accesos, a la vista y sin botón «Más». */
export type GrupoObra = "terreno" | "dinero" | "tecnica" | "dom" | "asistentes";

export const GRUPOS_OBRA: { id: GrupoObra; titulo: string }[] = [
  { id: "terreno", titulo: "En terreno" },
  { id: "dinero", titulo: "Compras, costos y cobros" },
  { id: "tecnica", titulo: "Oficina técnica" },
  { id: "dom", titulo: "Permisos y municipalidad" },
  { id: "asistentes", titulo: "Asistentes" },
];

export interface AccesoObra {
  ruta: string;
  etiqueta: string;
  icono: IconoObra;
  grupo: GrupoObra;
  /** Qué hay adentro, en una línea (se muestra bajo el nombre). */
  descripcion: string;
}

export const ACCESOS_PRINCIPALES_OBRA: AccesoObra[] = [
  { ruta: "ejecucion/parte-diario", etiqueta: "Parte diario", icono: "parte", grupo: "terreno", descripcion: "Lo hecho hoy: avance, personal y novedades" },
  { ruta: "ejecucion/rrhh/asistencia", etiqueta: "Asistencia", icono: "asistencia", grupo: "terreno", descripcion: "Quién vino hoy a la obra" },
  { ruta: "plan-semanal", etiqueta: "Plan semanal", icono: "plan", grupo: "terreno", descripcion: "Cuadrillas, restricciones y tareas de la semana" },
  { ruta: "bodega", etiqueta: "Bodega", icono: "bodega", grupo: "terreno", descripcion: "Materiales que entran y salen de la obra" },
  { ruta: "sso", etiqueta: "Prevención", icono: "sso", grupo: "terreno", descripcion: "Charlas, AST y checklist de seguridad" },
  { ruta: "compras", etiqueta: "Compras", icono: "compras", grupo: "dinero", descripcion: "Pedidos y órdenes de compra de la obra" },
  { ruta: "abastecimiento/aprobaciones", etiqueta: "Aprobar OC", icono: "oc", grupo: "dinero", descripcion: "Órdenes de compra que esperan aprobación" },
  { ruta: "presupuesto", etiqueta: "Presupuesto", icono: "presupuesto", grupo: "dinero", descripcion: "Partidas y montos contratados" },
];

export const ACCESOS_MAS_OBRA: AccesoObra[] = [
  { ruta: "ejecucion", etiqueta: "Ejecución", icono: "ejecucion", grupo: "tecnica", descripcion: "Avance físico y valor ganado" },
  { ruta: "programacion", etiqueta: "Programación", icono: "programacion", grupo: "tecnica", descripcion: "Carta Gantt y plazos" },
  { ruta: "cubicacion", etiqueta: "Cubicación", icono: "cubicacion", grupo: "tecnica", descripcion: "Cantidades de obra por partida" },
  { ruta: "ingenieria", etiqueta: "Ingeniería", icono: "ingenieria", grupo: "tecnica", descripcion: "Cálculos de especialidades" },
  { ruta: "finanzas", etiqueta: "Finanzas", icono: "finanzas", grupo: "dinero", descripcion: "Lo invertido y lo cobrado en este contrato" },
  { ruta: "finanzas/gastos", etiqueta: "Gastos", icono: "gastos", grupo: "dinero", descripcion: "Gastos registrados de la obra" },
  { ruta: "finanzas/edp", etiqueta: "Estados de pago", icono: "edp", grupo: "dinero", descripcion: "Estados de pago al mandante" },
  { ruta: "ejecucion/subcontratos", etiqueta: "Subcontratos", icono: "subcontratos", grupo: "dinero", descripcion: "Contratos y pagos a subcontratistas" },
  { ruta: "permisos", etiqueta: "Permisos", icono: "permisos", grupo: "dom", descripcion: "Trámites y permisos municipales" },
  { ruta: "calidad", etiqueta: "Calidad", icono: "calidad", grupo: "terreno", descripcion: "No conformidades, hormigones y protocolos" },
  { ruta: "documentacion", etiqueta: "Documentación", icono: "documentos", grupo: "tecnica", descripcion: "Planos, especificaciones, certificados y actas" },
  { ruta: "ejecucion/expediente-dom", etiqueta: "Expediente DOM", icono: "expediente", grupo: "dom", descripcion: "Ingreso y seguimiento en la DOM" },
  { ruta: "asistentes", etiqueta: "Asistentes", icono: "ia", grupo: "asistentes", descripcion: "Lookahead, actas, reporte semanal y contratos" },
  { ruta: "ia", etiqueta: "Copiloto IA", icono: "ia", grupo: "asistentes", descripcion: "Preguntas sobre los documentos de la obra" },
];
