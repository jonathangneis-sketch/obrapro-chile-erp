/**
 * Accesos del Portal del Trabajador.
 *
 * Fuente única de verdad de «qué hay en el portal»: la usan la barra inferior
 * del celular, el menú lateral de escritorio, la página «Más» y la grilla del
 * inicio. Un test comprueba que cada `href` es una página que existe, para que
 * un acceso nunca lleve a un 404.
 *
 * Esta lista es de datos puros (sin íconos ni React) para poder probarla; los
 * íconos viven en `components/portal/inicio/iconos.ts`.
 */

export type ClaveAcceso =
  | "asistencia"
  | "historial"
  | "solicitudes"
  | "empresa"
  | "liquidaciones"
  | "documentos"
  | "accidente"
  | "ley-karin"
  | "derechos"
  | "mis-datos"
  | "perfil"
  | "clave";

/** Agrupación del menú lateral y de la página «Más». */
export type GrupoAcceso = "trabajo" | "documentos" | "derechos" | "cuenta";

export interface AccesoPortal {
  clave: ClaveAcceso;
  href: string;
  /** Texto corto para la grilla del inicio: debe caber en 2 líneas dentro de un botón de ~100 px. */
  etiqueta: string;
  /** Nombre completo para el menú y la página «Más». */
  titulo: string;
  /** Una frase que dice para qué sirve, sin jerga. */
  detalle: string;
  grupo: GrupoAcceso;
}

export const GRUPOS_ACCESO: { grupo: GrupoAcceso; titulo: string }[] = [
  { grupo: "trabajo", titulo: "Mi trabajo" },
  { grupo: "documentos", titulo: "Mis documentos" },
  { grupo: "derechos", titulo: "Mis derechos" },
  { grupo: "cuenta", titulo: "Cuenta" },
];

/** Orden = prioridad: lo que un trabajador usa a diario va primero. */
export const ACCESOS_PORTAL: AccesoPortal[] = [
  {
    clave: "asistencia",
    href: "/portal/asistencia",
    etiqueta: "Asistencia",
    titulo: "Asistencia",
    detalle: "Marca tu entrada, colación y salida",
    grupo: "trabajo",
  },
  {
    clave: "historial",
    href: "/portal/historial",
    etiqueta: "Mis marcas",
    titulo: "Historial de asistencia",
    detalle: "Tus marcas y sus comprobantes",
    grupo: "trabajo",
  },
  {
    clave: "solicitudes",
    href: "/portal/solicitudes",
    etiqueta: "Solicitudes",
    titulo: "Solicitudes y permisos",
    detalle: "Vacaciones, permisos y licencias",
    grupo: "trabajo",
  },
  {
    clave: "empresa",
    href: "/portal/empresa",
    etiqueta: "Mi empresa",
    titulo: "Mi empresa",
    detalle: "Datos de tu empresa y a quién llamar",
    grupo: "trabajo",
  },
  {
    clave: "liquidaciones",
    href: "/portal/remuneraciones",
    etiqueta: "Pagos",
    titulo: "Pagos y liquidaciones",
    detalle: "Tus liquidaciones de sueldo",
    grupo: "documentos",
  },
  {
    clave: "documentos",
    href: "/portal/documentos",
    etiqueta: "Documentos",
    titulo: "Documentos",
    detalle: "Contratos, certificados y firmas",
    grupo: "documentos",
  },
  {
    clave: "accidente",
    href: "/portal/accidente",
    etiqueta: "Accidente",
    titulo: "En caso de accidente",
    detalle: "Qué hacer paso a paso",
    grupo: "derechos",
  },
  {
    clave: "ley-karin",
    href: "/portal/ley-karin",
    etiqueta: "Ley Karin",
    titulo: "Ley Karin",
    detalle: "Denuncia acoso o violencia laboral",
    grupo: "derechos",
  },
  {
    clave: "derechos",
    href: "/portal/derechos-arcop",
    etiqueta: "Mis derechos",
    titulo: "Mis derechos sobre mis datos",
    detalle: "Pide ver, corregir, borrar u oponerte a tus datos",
    grupo: "derechos",
  },
  {
    clave: "mis-datos",
    href: "/portal/mis-datos",
    etiqueta: "Mis datos",
    titulo: "Mis datos personales",
    detalle: "Qué datos tuyos tiene la empresa",
    grupo: "derechos",
  },
  {
    clave: "perfil",
    href: "/portal/perfil",
    etiqueta: "Mi perfil",
    titulo: "Mi perfil",
    detalle: "Tus datos y tu PIN de firma",
    grupo: "cuenta",
  },
  {
    clave: "clave",
    href: "/portal/cambiar-clave",
    etiqueta: "Clave",
    titulo: "Cambiar contraseña",
    detalle: "Cambia la clave con la que entras",
    grupo: "cuenta",
  },
];

export interface BotonBarra {
  href: string;
  etiqueta: string;
  clave: ClaveAcceso | "inicio" | "mas";
}

/** Los cinco botones de la barra inferior del celular. */
export const BARRA_INFERIOR_PORTAL: BotonBarra[] = [
  { href: "/portal", etiqueta: "Inicio", clave: "inicio" },
  { href: "/portal/asistencia", etiqueta: "Asistencia", clave: "asistencia" },
  { href: "/portal/remuneraciones", etiqueta: "Pagos", clave: "liquidaciones" },
  { href: "/portal/documentos", etiqueta: "Documentos", clave: "documentos" },
  { href: "/portal/mas", etiqueta: "Más", clave: "mas" },
];

/** Accesos que NO tienen botón propio en la barra: son los que lista «Más». */
export function accesosDeMas(): AccesoPortal[] {
  const enBarra = new Set(BARRA_INFERIOR_PORTAL.map((b) => b.href));
  return ACCESOS_PORTAL.filter((a) => !enBarra.has(a.href));
}

const dentroDe = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/**
 * ¿Está activo este botón de la barra? «Inicio» solo en `/portal`; «Más» también
 * cuando estás en una página que cuelga de ese menú (perfil, solicitudes…), para
 * que la barra siempre diga dónde estás.
 */
export function botonBarraActivo(
  pathname: string | null | undefined,
  boton: BotonBarra,
): boolean {
  if (!pathname) return false;
  if (boton.href === "/portal") return pathname === "/portal";
  if (boton.clave === "mas") {
    return (
      dentroDe(pathname, "/portal/mas") ||
      accesosDeMas().some((a) => dentroDe(pathname, a.href))
    );
  }
  return dentroDe(pathname, boton.href);
}

/** ¿Está activa esta entrada del menú lateral? */
export function accesoActivo(
  pathname: string | null | undefined,
  href: string,
): boolean {
  if (!pathname) return false;
  return href === "/portal" ? pathname === "/portal" : dentroDe(pathname, href);
}
