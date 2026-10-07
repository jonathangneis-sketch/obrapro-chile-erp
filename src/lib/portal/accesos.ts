/**
 * Accesos directos del inicio del Portal del Trabajador.
 *
 * Fuente única de verdad de "qué hay en el portal": la usa la grilla del
 * inicio y la barra inferior. Un test comprueba que cada `href` es una página
 * que existe, para que un acceso nunca lleve a un 404.
 */

export type ClaveAcceso =
  | "asistencia"
  | "liquidaciones"
  | "documentos"
  | "solicitudes"
  | "historial"
  | "perfil"
  | "empresa"
  | "ley-karin"
  | "mis-datos"
  | "derechos";

export interface AccesoPortal {
  clave: ClaveAcceso;
  href: string;
  /** Texto corto: debe caber en 2 líneas dentro de un botón de ~85 px. */
  etiqueta: string;
  tono: "naranjo" | "verde" | "azul" | "morado" | "rosa" | "gris" | "rojo";
}

/** Orden = prioridad: lo que un trabajador usa a diario va primero. */
export const ACCESOS_PORTAL: AccesoPortal[] = [
  { clave: "asistencia", href: "/portal/asistencia", etiqueta: "Asistencia", tono: "naranjo" },
  { clave: "liquidaciones", href: "/portal/remuneraciones", etiqueta: "Liquidaciones", tono: "verde" },
  { clave: "documentos", href: "/portal/documentos", etiqueta: "Documentos", tono: "azul" },
  { clave: "solicitudes", href: "/portal/solicitudes", etiqueta: "Solicitudes", tono: "morado" },
  { clave: "historial", href: "/portal/historial", etiqueta: "Historial", tono: "gris" },
  { clave: "perfil", href: "/portal/perfil", etiqueta: "Mi perfil", tono: "rosa" },
  { clave: "empresa", href: "/portal/empresa", etiqueta: "Mi empresa", tono: "azul" },
  { clave: "ley-karin", href: "/portal/ley-karin", etiqueta: "Ley Karin", tono: "rojo" },
  { clave: "mis-datos", href: "/portal/mis-datos", etiqueta: "Mis datos", tono: "gris" },
  { clave: "derechos", href: "/portal/derechos-arcop", etiqueta: "Mis derechos", tono: "morado" },
];

/** Los cinco botones de la barra inferior del celular. */
export const BARRA_INFERIOR_PORTAL: { href: string; etiqueta: string; clave: ClaveAcceso | "inicio" }[] = [
  { href: "/portal", etiqueta: "Inicio", clave: "inicio" },
  { href: "/portal/asistencia", etiqueta: "Asistencia", clave: "asistencia" },
  { href: "/portal/remuneraciones", etiqueta: "Pagos", clave: "liquidaciones" },
  { href: "/portal/documentos", etiqueta: "Documentos", clave: "documentos" },
  { href: "/portal/perfil", etiqueta: "Perfil", clave: "perfil" },
];
