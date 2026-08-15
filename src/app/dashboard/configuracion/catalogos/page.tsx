import { redirect } from "next/navigation";

/**
 * Redirección a la ruta canónica del Catálogo de Recursos.
 *
 * Esta página era una maqueta completa: un array `CATALOGOS` hardcodeado
 * con `items: 0` siempre, sin useAuth ni ningún repositorio.
 *
 * `/dashboard/catalogo` ya existe (creada 2026-08-13) y monta los componentes
 * `ResourceTable` / `ResourceModal` sobre `/api/resources`. La tarjeta
 * "Catálogos Base" de Configuración apunta directo a esa ruta; este archivo
 * queda sólo como alias para enlaces y marcadores antiguos.
 */
export default function Page() {
  redirect("/dashboard/catalogo");
}
