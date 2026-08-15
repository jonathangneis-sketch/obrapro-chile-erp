import { redirect } from "next/navigation";

/**
 * Redirección al directorio canónico de trabajadores.
 *
 * ── Por qué (2026-08-15, reestructuración de la IA de RRHH) ─────────────────
 * `rrhh/lista` y `rrhh/trabajadores` eran DOS directorios de empleados sobre la
 * misma fuente de datos: ambos listaban `trabajadores` de la organización y
 * ambos tenían un botón "Exportar" sin `onClick`, es decir, visible y muerto en
 * los dos lados.
 *
 * Sobrevive `trabajadores` porque es el nombre que usa el resto del sistema
 * —colección `trabajadores`, `listTrabajadores`, `TrabajadorDetailDrawer`— y así
 * la URL coincide con el dominio.
 *
 * Se redirige en vez de solo quitarlo del menú: un módulo oculto pero con su
 * ruta viva es exactamente el patrón que dejó 6 módulos inalcanzables en este
 * repo (ver `docs/archivo/MASTER_ERP_360_AUDIT_2026-08-13.md`). Redirigir
 * garantiza que ningún marcador ni enlace antiguo caiga en una página huérfana
 * que nadie mantiene.
 *
 * Convención de la casa: la redirección vive en el `page.tsx`, igual que
 * `configuracion/usuarios` → `equipo`, `activos/mantenimiento` → `mantenciones`
 * y `configuracion/catalogos` → `catalogo`. Se prefiere esto a una entrada en
 * `next.config.ts` para tener UN solo lugar donde buscar redirecciones y para
 * no dejar un archivo de página muerto que alguien pueda editar creyendo que
 * está en producción.
 */
export default function Page() {
  redirect("/dashboard/rrhh/trabajadores");
}
