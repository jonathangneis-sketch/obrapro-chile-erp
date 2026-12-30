/**
 * Botón "Volver" del panel — lógica pura (sin React) para poder probarla.
 *
 * Reglas:
 *  - Cada ruta de /dashboard sube a su ruta padre REAL. Las rutas con un
 *    padre sin página (apu/recursos/nuevo y aprobaciones de abastecimiento
 *    del proyecto) llevaban a un 404:
 *    PADRE_ESPECIAL las redirige a una pantalla que existe.
 *  - No se muestra en /dashboard (raíz).
 *  - No se muestra dentro de un proyecto concreto: el layout de
 *    proyectos/[id] gestiona su propio retorno.
 *  - No se muestra en las páginas que ya traen su botón (RUTAS_CON_VOLVER_PROPIO)
 *    para no duplicarlo.
 */

/** Carpetas fijas bajo /dashboard/proyectos que NO son un id de proyecto. */
export const CARPETAS_FIJAS_PROYECTOS = [
  "cierre",
  "cubicaciones",
  "estudio",
  "historico",
  "mapa",
  "nuevo",
  "portafolio",
] as const;

/** Rutas cuyo padre natural no tiene página: a dónde volver en su lugar. */
export const PADRE_ESPECIAL: Record<string, { href: string; label: string }> = {
  "/dashboard/apu/recursos/nuevo": {
    href: "/dashboard/apu",
    label: "Volver al Maestro de APU",
  },
};

/**
 * Páginas que ya muestran su propio botón Volver, o cuya estructura interna no
 * debe recibir el botón global (la ficha de un trabajador, la ficha de un APU).
 *
 * `trabajadores` excluye `nuevo` e `importar`: son pantallas fijas, no el id
 * de un trabajador. Sin excluirlas, el botón global «Volver» no aparecía en la
 * carga masiva de nómina y la única salida era el menú lateral.
 */
export const RUTAS_CON_VOLVER_PROPIO: RegExp[] = [
  /^\/dashboard\/abastecimiento\/(guias|reportes|bodega-central|proveedores|cotizaciones|solicitudes|ordenes-compra|valorizado)(\/|$)/,
  /^\/dashboard\/crm\/nueva$/,
  /^\/dashboard\/apu\/(nuevo|recursos\/nuevo)$/,
  /^\/dashboard\/apus\/[^/]+$/,
  new RegExp(
    `^/dashboard/proyectos/(${CARPETAS_FIJAS_PROYECTOS.filter((c) => c !== "portafolio" && c !== "mapa").join("|")})$`,
  ),
  /^\/dashboard\/empresa(\/|$)/,
  /^\/dashboard\/rrhh\/trabajadores\/(?!nuevo$|importar$)[^/]+$/,
  /^\/dashboard\/rrhh\/asistencia\/legal$/,
  /^\/dashboard\/rrhh\/contratos$/,
];

const NOMBRES: Record<string, string> = {
  "/dashboard": "Volver al Panel",
  "/dashboard/proyectos": "Volver a Proyectos",
  "/dashboard/rrhh": "Volver a Recursos Humanos",
  "/dashboard/finanzas": "Volver a Finanzas",
  "/dashboard/abastecimiento": "Volver a Abastecimiento",
  "/dashboard/crm": "Volver a CRM",
  "/dashboard/activos": "Volver a Activos",
  "/dashboard/configuracion": "Volver a Configuración",
  "/dashboard/reportes": "Volver a Reportes",
  "/dashboard/apu": "Volver al Maestro de APU",
  "/dashboard/catalogo": "Volver al Catálogo",
  "/dashboard/licitaciones-estudios": "Volver a Licitaciones",
  "/dashboard/rrhh/trabajadores": "Volver al Directorio",
  "/dashboard/rrhh/asistencia": "Volver a Asistencia",
};

function esProyectoConcreto(pathname: string): boolean {
  const m = pathname.match(/^\/dashboard\/proyectos\/([^/]+)/);
  if (!m) return false;
  return !(CARPETAS_FIJAS_PROYECTOS as readonly string[]).includes(m[1]);
}

export interface DestinoVolver {
  href: string;
  label: string;
}

/** Devuelve a dónde apunta el botón Volver global, o null si no debe mostrarse. */
export function resolverVolver(pathname: string | null): DestinoVolver | null {
  if (!pathname) return null;
  const ruta = pathname.replace(/\/+$/, "") || "/";
  if (ruta === "/dashboard" || !ruta.startsWith("/dashboard/")) return null;
  if (esProyectoConcreto(ruta)) return null;
  if (RUTAS_CON_VOLVER_PROPIO.some((re) => re.test(ruta))) return null;

  const especial = PADRE_ESPECIAL[ruta];
  if (especial) return especial;

  const segs = ruta.split("/").filter(Boolean);
  const padre = "/" + segs.slice(0, -1).join("/");
  return { href: padre, label: NOMBRES[padre] ?? "Volver" };
}
