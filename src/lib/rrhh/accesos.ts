/**
 * Accesos del Centro de Operaciones de RRHH.
 *
 * Fuente única de "qué hay en RRHH". Desde el 30-dic-2026 el hub muestra todos
 * los accesos a la vista, ordenados por tema (`grupo`) y con una línea que dice
 * qué hay adentro; ya no hay botón «Más». Los principales van primero en su tema. Un test comprueba que cada acceso apunta
 * a una página real y que NINGUNA página de RRHH queda sin acceso desde el hub
 * (antes un módulo nuevo podía quedar huérfano sin que nadie lo notara).
 */

export type IconoRrhh =
  | "personas"
  | "asistencia"
  | "contratos"
  | "liquidaciones"
  | "documentos"
  | "vacaciones"
  | "cumplimiento"
  | "previred"
  | "finiquitos"
  | "costos"
  | "trato"
  | "mas"
  | "certificados"
  | "conciliacion"
  | "marcaje"
  | "arcop"
  | "karin"
  | "fiscalizacion"
  | "cphs"
  | "sence"
  | "cumpleanos"
  | "cotizaciones"
  | "licencias";

/** Temas en que se ordenan todos los accesos, a la vista y sin botón «Más». */
export type GrupoRrhh = "personas" | "jornada" | "pagos" | "cumplimiento" | "equipo";

export const GRUPOS_RRHH: { id: GrupoRrhh; titulo: string }[] = [
  { id: "personas", titulo: "Personas y contratos" },
  { id: "jornada", titulo: "Jornada y asistencia" },
  { id: "pagos", titulo: "Sueldos y cotizaciones" },
  { id: "cumplimiento", titulo: "Cumplimiento legal" },
  { id: "equipo", titulo: "Equipo" },
];

export interface AccesoRrhh {
  href: string;
  etiqueta: string;
  icono: IconoRrhh;
  grupo: GrupoRrhh;
  /** Qué hay adentro, en una línea (se muestra bajo el nombre). */
  descripcion: string;
  /** Referencia legal que se muestra en pequeño, si corresponde. */
  nota?: string;
}

/** Los 11 de uso diario: van primero dentro de su tema. */
export const ACCESOS_PRINCIPALES_RRHH: AccesoRrhh[] = [
  {
    href: "/dashboard/rrhh/trabajadores",
    grupo: "personas",
    descripcion: "Ficha de cada trabajador y su expediente",
    etiqueta: "Personas y expedientes",
    icono: "personas",
  },
  {
    href: "/dashboard/rrhh/asistencia",
    grupo: "jornada",
    descripcion: "Marcas diarias con QR y geocerca",
    etiqueta: "Asistencia y jornada",
    icono: "asistencia",
  },
  {
    href: "/dashboard/rrhh/contratos",
    grupo: "personas",
    descripcion: "Contratos de trabajo y sus anexos",
    etiqueta: "Contratos",
    icono: "contratos",
  },
  {
    href: "/dashboard/rrhh/liquidaciones",
    grupo: "pagos",
    descripcion: "Sueldos del mes, cálculo y archivo",
    etiqueta: "Liquidaciones",
    icono: "liquidaciones",
  },
  {
    href: "/dashboard/rrhh/documentos-empresa",
    grupo: "personas",
    descripcion: "Documentos legales de la empresa",
    etiqueta: "Documentos",
    icono: "documentos",
  },
  {
    href: "/dashboard/rrhh/vacaciones",
    grupo: "jornada",
    descripcion: "Saldos de feriado y solicitudes",
    etiqueta: "Vacaciones",
    icono: "vacaciones",
    nota: "Art. 67 CT",
  },
  {
    href: "/dashboard/rrhh/vencimientos",
    grupo: "cumplimiento",
    descripcion: "Contratos, exámenes, visas y EPP por vencer",
    etiqueta: "Cumplimiento",
    icono: "cumplimiento",
    nota: "Vencimientos",
  },
  {
    href: "/dashboard/rrhh/previred-mutual",
    grupo: "pagos",
    descripcion: "Cotizaciones AFP, salud y mutual",
    etiqueta: "Previred",
    icono: "previred",
    nota: "Ley 16.744",
  },
  {
    href: "/dashboard/rrhh/finiquitos",
    grupo: "personas",
    descripcion: "Cálculo, causales e indemnizaciones",
    etiqueta: "Finiquitos",
    icono: "finiquitos",
  },
  {
    href: "/dashboard/rrhh/costos-por-obra",
    grupo: "pagos",
    descripcion: "Aportes y retenciones por centro de costo",
    etiqueta: "Costos por obra",
    icono: "costos",
  },
  {
    href: "/dashboard/rrhh/ausencias",
    grupo: "jornada",
    descripcion: "Licencias médicas y permisos con o sin goce",
    etiqueta: "Licencias y permisos",
    icono: "licencias",
    nota: "Art. 66 CT",
  },
];

/** El resto de los módulos. */
export const ACCESOS_MAS_RRHH: AccesoRrhh[] = [
  {
    href: "/dashboard/rrhh/trabajadores/importar",
    grupo: "personas",
    descripcion: "Sube la nómina desde una planilla",
    etiqueta: "Carga masiva de nómina",
    icono: "personas",
    nota: "Excel o CSV",
  },
  {
    href: "/dashboard/rrhh/tratos",
    grupo: "pagos",
    descripcion: "Trabajo a trato: cantidad hecha y monto ganado",
    etiqueta: "Trato",
    icono: "trato",
    nota: "Art. 44 CT",
  },
  {
    href: "/dashboard/rrhh/certificados",
    grupo: "personas",
    descripcion: "Certificados laborales y previsionales",
    etiqueta: "Certificados laborales",
    icono: "certificados",
  },
  {
    href: "/dashboard/rrhh/conciliacion",
    grupo: "jornada",
    descripcion: "Aprobación de horas extra antes de pagar",
    etiqueta: "Control y conciliación",
    icono: "conciliacion",
    nota: "Art. 33 CT",
  },
  {
    href: "/dashboard/rrhh/asistencia/legal",
    grupo: "jornada",
    descripcion: "Compara el marcaje QR con lo digitado",
    etiqueta: "Marcaje legal (QR)",
    icono: "marcaje",
    nota: "Res. Ex. 38",
  },
  {
    href: "/dashboard/rrhh/cotizaciones-por-obra",
    grupo: "pagos",
    descripcion: "Cotizaciones pagadas, separadas por obra",
    etiqueta: "Cotizaciones por obra",
    icono: "cotizaciones",
  },
  {
    href: "/dashboard/rrhh/derechos-arcop",
    grupo: "cumplimiento",
    descripcion: "Solicitudes sobre datos personales",
    etiqueta: "Derechos ARCOP",
    icono: "arcop",
    nota: "Ley 21.719",
  },
  {
    href: "/dashboard/rrhh/rat",
    grupo: "cumplimiento",
    descripcion: "Qué datos personales trata la empresa",
    etiqueta: "Registro de tratamiento",
    icono: "arcop",
    nota: "RAT · Ley 21.719",
  },
  {
    href: "/dashboard/rrhh/ley-karin",
    grupo: "cumplimiento",
    descripcion: "Canal de denuncias por acoso o violencia",
    etiqueta: "Ley Karin",
    icono: "karin",
    nota: "Ley 21.643",
  },
  {
    href: "/dashboard/rrhh/fiscalizacion-dt",
    grupo: "cumplimiento",
    descripcion: "Archivos legales en el formato de Mi DT",
    etiqueta: "Fiscalización DT",
    icono: "fiscalizacion",
  },
  {
    href: "/dashboard/rrhh/cphs",
    grupo: "cumplimiento",
    descripcion: "Integrantes, cursos y actas mensuales",
    etiqueta: "Comité paritario",
    icono: "cphs",
    nota: "DS N°44",
  },
  {
    href: "/dashboard/rrhh/sence",
    grupo: "equipo",
    descripcion: "Cursos con franquicia tributaria",
    etiqueta: "Capacitación SENCE",
    icono: "sence",
  },
  {
    href: "/dashboard/rrhh/cumpleanos",
    grupo: "equipo",
    descripcion: "Cumpleaños del mes del equipo",
    etiqueta: "Cumpleaños",
    icono: "cumpleanos",
  },
];

/** Resumen de «Próximos vencimientos» a partir de las alertas de nivel "próximo". */
export function resumirProximos(alertas: { nivel: string; tipo: string }[]): {
  contratos: number;
  documentos: number;
} {
  let contratos = 0;
  let documentos = 0;
  for (const a of alertas) {
    if (a.nivel !== "proximo") continue;
    if (a.tipo === "contrato_plazo_fijo" || a.tipo === "escrituracion_contrato")
      contratos++;
    else documentos++;
  }
  return { contratos, documentos };
}
