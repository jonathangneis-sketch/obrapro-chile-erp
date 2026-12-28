/**
 * Cambio de empresa activa desde el navegador.
 *
 * El servidor verifica la membresía y guarda la elección; aquí se limpia lo que
 * quedó en el dispositivo de la empresa anterior.
 */
import {
  getAbandonedActions,
  getQueueLength,
} from "@/lib/services/offlineQueueService";
import { clearActiveProject } from "@/lib/utils/storage";

export type ResultadoCambioEmpresa = { ok: true } | { ok: false; motivo: string };

interface UsuarioConToken {
  getIdToken: (forzar?: boolean) => Promise<string>;
}

export async function cambiarEmpresaActiva(
  user: UsuarioConToken,
  organizationId: string,
): Promise<ResultadoCambioEmpresa> {
  // La cola offline se sincroniza con la empresa activa: si se cambia con
  // registros pendientes, fallarían y se descartarían tras varios intentos.
  // Las ya abandonadas no se reintentan: no deben impedir el cambio para siempre.
  const pendientes =
    (await getQueueLength()) - (await getAbandonedActions()).length;
  if (pendientes > 0) {
    return {
      ok: false,
      motivo:
        "Tienes registros de terreno sin sincronizar. Conéctate a internet y espera a que se envíen antes de cambiar de empresa.",
    };
  }

  const idToken = await user.getIdToken();
  const res = await fetch("/api/auth/claims", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken, organizationId, cambiarEmpresa: true }),
  });
  if (!res.ok) {
    return {
      ok: false,
      motivo:
        res.status === 403
          ? "Ya no perteneces a esa empresa."
          : "No se pudo cambiar de empresa. Inténtalo de nuevo.",
    };
  }

  // El servidor ya hizo el cambio: si falla el refresco, AuthContext lo repite al
  // cargar. Avisar un error aquí sería falso.
  await user.getIdToken(true).catch(() => {});
  clearActiveProject();
  await import("@/lib/pwa/registrarServiceWorker")
    .then((m) => m.limpiarPaginasGuardadas())
    .catch(() => {});
  return { ok: true };
}
