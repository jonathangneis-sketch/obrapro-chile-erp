export type GrupoProyecto = "resumen" | "presupuesto" | "programacion" | "compras" | "ejecucion" | "finanzas" | "ingenieria";

export interface ItemProyectoNav {
  id: string;
  nombre: string;
  href: (proyectoId: string) => string;
  grupo: GrupoProyecto;
  permiso?: string;
}

export const GRUPOS_PROYECTO: Record<GrupoProyecto, { nombre: string }> = {
  resumen: { nombre: "Resumen" },
  presupuesto: { nombre: "Presupuesto" },
  programacion: { nombre: "Programación" },
  compras: { nombre: "Compras" },
  ejecucion: { nombre: "Ejecución" },
  finanzas: { nombre: "Finanzas" },
  ingenieria: { nombre: "Ingeniería" },
};

export const ITEMS_PROYECTO_NAV: ItemProyectoNav[] = [
  { id: "resumen", nombre: "Resumen", href: (id) => `/dashboard/proyectos/${id}`, grupo: "resumen" },
  { id: "presupuesto", nombre: "Presupuesto", href: (id) => `/dashboard/proyectos/${id}/presupuesto`, grupo: "presupuesto", permiso: "proyectos" },
  { id: "cubicacion", nombre: "Cubicación", href: (id) => `/dashboard/proyectos/${id}/cubicacion`, grupo: "presupuesto", permiso: "proyectos" },
  { id: "apu", nombre: "APU", href: (id) => `/dashboard/proyectos/${id}/presupuesto/apu`, grupo: "presupuesto", permiso: "proyectos" },
  { id: "cronograma", nombre: "Cronograma", href: (id) => `/dashboard/proyectos/${id}/programacion/cronograma`, grupo: "programacion", permiso: "proyectos" },
  { id: "compras", nombre: "Compras", href: (id) => `/dashboard/proyectos/${id}/compras`, grupo: "compras", permiso: "abastecimiento" },
  { id: "partes", nombre: "Partes diarios", href: (id) => `/dashboard/proyectos/${id}/ejecucion/partes-diarios`, grupo: "ejecucion", permiso: "proyectos" },
  { id: "edp", nombre: "Estados de pago", href: (id) => `/dashboard/proyectos/${id}/finanzas/edp`, grupo: "finanzas", permiso: "finanzas" },
  { id: "ingenieria", nombre: "Ingeniería", href: (id) => `/dashboard/proyectos/${id}/ingenieria`, grupo: "ingenieria", permiso: "proyectos" },
];
