/**
 * Accesos del Centro de Operaciones de RRHH.
 *
 * Fuente única de "qué hay en RRHH": la grilla principal muestra lo que se usa
 * a diario y «Más módulos» el resto. Un test comprueba que cada acceso apunta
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

export interface AccesoRrhh {
  href: string;
  etiqueta: string;
  icono: IconoRrhh;
  /** Referencia legal que se muestra en pequeño, si corresponde. */
  nota?: string;
}

/** Los 11 de uso diario (el 12.º botón de la grilla es «Más»). */
export const ACCESOS_PRINCIPALES_RRHH: AccesoRrhh[] = [
  {
    href: "/dashboard/rrhh/trabajadores",
    etiqueta: "Personas y expedientes",
    icono: "personas",
  },
  {
    href: "/dashboard/rrhh/asistencia",
    etiqueta: "Asistencia y jornada",
    icono: "asistencia",
  },
  {
    href: "/dashboard/rrhh/contratos",
    etiqueta: "Contratos",
    icono: "contratos",
  },
  {
    href: "/dashboard/rrhh/liquidaciones",
    etiqueta: "Liquidaciones",
    icono: "liquidaciones",
  },
  {
    href: "/dashboard/rrhh/documentos-empresa",
    etiqueta: "Documentos",
    icono: "documentos",
  },
  {
    href: "/dashboard/rrhh/vacaciones",
    etiqueta: "Vacaciones",
    icono: "vacaciones",
    nota: "Art. 67 CT",
  },
  {
    href: "/dashboard/rrhh/vencimientos",
    etiqueta: "Cumplimiento",
    icono: "cumplimiento",
    nota: "Vencimientos",
  },
  {
    href: "/dashboard/rrhh/previred-mutual",
    etiqueta: "Previred",
    icono: "previred",
    nota: "Ley 16.744",
  },
  {
    href: "/dashboard/rrhh/finiquitos",
    etiqueta: "Finiquitos",
    icono: "finiquitos",
  },
  {
    href: "/dashboard/rrhh/costos-por-obra",
    etiqueta: "Costos por obra",
    icono: "costos",
  },
  {
    href: "/dashboard/rrhh/ausencias",
    etiqueta: "Licencias y permisos",
    icono: "licencias",
    nota: "Art. 66 CT",
  },
];

/** El resto de los módulos, tras el botón «Más». */
export const ACCESOS_MAS_RRHH: AccesoRrhh[] = [
  {
    href: "/dashboard/rrhh/trabajadores/importar",
    etiqueta: "Carga masiva de nómina",
    icono: "personas",
    nota: "Excel o CSV",
  },
  {
    href: "/dashboard/rrhh/tratos",
    etiqueta: "Trato",
    icono: "trato",
    nota: "Art. 44 CT",
  },
  {
    href: "/dashboard/rrhh/certificados",
    etiqueta: "Certificados laborales",
    icono: "certificados",
  },
  {
    href: "/dashboard/rrhh/conciliacion",
    etiqueta: "Control y conciliación",
    icono: "conciliacion",
    nota: "Art. 33 CT",
  },
  {
    href: "/dashboard/rrhh/asistencia/legal",
    etiqueta: "Marcaje legal (QR)",
    icono: "marcaje",
    nota: "Res. Ex. 38",
  },
  {
    href: "/dashboard/rrhh/cotizaciones-por-obra",
    etiqueta: "Cotizaciones por obra",
    icono: "cotizaciones",
  },
  {
    href: "/dashboard/rrhh/derechos-arcop",
    etiqueta: "Derechos ARCOP",
    icono: "arcop",
    nota: "Ley 21.719",
  },
  {
    href: "/dashboard/rrhh/rat",
    etiqueta: "Registro de tratamiento",
    icono: "arcop",
    nota: "RAT · Ley 21.719",
  },
  {
    href: "/dashboard/rrhh/ley-karin",
    etiqueta: "Ley Karin",
    icono: "karin",
    nota: "Ley 21.643",
  },
  {
    href: "/dashboard/rrhh/fiscalizacion-dt",
    etiqueta: "Fiscalización DT",
    icono: "fiscalizacion",
  },
  {
    href: "/dashboard/rrhh/cphs",
    etiqueta: "Comité paritario",
    icono: "cphs",
    nota: "DS N°44",
  },
  {
    href: "/dashboard/rrhh/sence",
    etiqueta: "Capacitación SENCE",
    icono: "sence",
  },
  {
    href: "/dashboard/rrhh/cumpleanos",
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
