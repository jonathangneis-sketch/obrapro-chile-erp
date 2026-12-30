/**
 * Empresas de prueba que viven en la base de producción.
 *
 * Los ids conocidos están en `src/config/organizacionesPrueba.json`: la empresa
 * ficticia que crea el script de datos de ejemplo de `src/scripts/` (que alguna
 * vez se corrió contra la base real) y la cuenta «Test Empresa», con correo de
 * example.com.
 *
 * Ambas generaban todos los días avisos de RR.HH. y fallas de correo en los
 * registros de producción. Las tareas programadas las saltan; sus datos NO se
 * borran (eso lo decide el dueño). Una empresa nueva de prueba se marca con
 * `esPrueba: true` en su documento de `organizaciones`.
 */
import configuracion from "@/config/organizacionesPrueba.json";

export const ORGANIZACIONES_DE_PRUEBA: readonly string[] = configuracion.ids;

export function esOrganizacionDePrueba(
  organizationId: string,
  datos?: Record<string, unknown> | null,
): boolean {
  return ORGANIZACIONES_DE_PRUEBA.includes(organizationId) || datos?.esPrueba === true;
}
