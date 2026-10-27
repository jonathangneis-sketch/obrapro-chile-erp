/**
 * Decide si /login debe navegar automáticamente y a dónde.
 *
 * El caso delicado es el bucle: el proxy manda a /login con `callbackUrl`
 * cuando falta la cookie `__session`; si la pantalla volviera a mandar al
 * panel sin cookie, el proxy la devolvería otra vez y el ciclo agotaría el
 * límite de 10 solicitudes por minuto. Por eso:
 *
 *  - con `callbackUrl` NUNCA se redirige solo (se exige login explícito);
 *  - sin cookie de servidor confirmada TAMPOCO (primero se intenta reparar);
 *  - sin usuario no hay nada que redirigir.
 */
export function destinoLogin({
  hayUsuario,
  callbackUrl,
  tieneCookieServidor,
  organizationId,
}: {
  hayUsuario: boolean;
  callbackUrl?: string | null;
  tieneCookieServidor: boolean;
  organizationId?: string | null;
}): "/dashboard" | "/onboarding" | null {
  if (!hayUsuario) return null;
  if (callbackUrl) return null;
  if (!tieneCookieServidor) return null;
  return organizationId ? "/dashboard" : "/onboarding";
}
