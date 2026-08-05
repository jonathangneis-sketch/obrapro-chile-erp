import { redirect } from "next/navigation";

/**
 * Redirección a la Base de Recursos real.
 *
 * Esta página era una maqueta completa: un array `CATALOGOS` hardcodeado
 * con `items: 0` siempre, sin useAuth ni ningún repositorio — todos los
 * botones ("Nuevo Item", "+ Agregar") no tenían onClick funcional o solo
 * llamaban stopPropagation(). El panel de detalle mostraba "Catálogo
 * vacío" siempre porque nunca cargaba nada real. El enlace "Catálogos
 * Base" en Configuración apuntaba aquí describiendo exactamente lo que
 * SÍ hace /dashboard/catalogo (recursos/APU reales, con ResourceTable,
 * ResourceModal e importación) — se corrige para que apunte ahí
 * directamente; esta ruta queda solo como redirección para no romper
 * marcadores antiguos.
 */
export default function Page() {
  redirect("/dashboard/catalogo");
}
