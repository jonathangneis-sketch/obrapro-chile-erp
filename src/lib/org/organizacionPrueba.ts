/**
 * Empresas de prueba que viven en la base de producción.
 *
 * - `demo-org-001` la crea `src/scripts/seed-demo.ts` (datos ficticios de
 *   «Constructora Pérez & Asociados»), que alguna vez se corrió contra la base real.
 * - `org_KjZc0NEu1wOaFNkvr9bcC5qVMH52` («Test Empresa», correo de example.com) es
 *   una cuenta de prueba.
 *
 * Ambas generaban todos los días avisos de RR.HH. y fallas de correo en los
 * registros de producción. Las tareas programadas las saltan; sus datos NO se
 * borran (eso lo decide el dueño). Una empresa nueva de prueba se marca con
 * `esPrueba: true` en su documento de `organizaciones`.
 */
export const ORGANIZACIONES_DE_PRUEBA: readonly string[] = [
  "demo-org-001",
  "org_KjZc0NEu1wOaFNkvr9bcC5qVMH52",
];

export function esOrganizacionDePrueba(
  organizationId: string,
  datos?: Record<string, unknown> | null,
): boolean {
  return ORGANIZACIONES_DE_PRUEBA.includes(organizationId) || datos?.esPrueba === true;
}
