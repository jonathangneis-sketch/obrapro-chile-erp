/**
 * Cliente de `/api/notificaciones` (navegador). Sin estado: recibe el token.
 * Separado del proveedor de React para poder probarlo sin montar nada.
 */
import type { NotificacionDto } from "@/lib/services/notificaciones/tipos";

export async function pedirNotificaciones(token: string): Promise<NotificacionDto[] | null> {
  try {
    const res = await fetch("/api/notificaciones", {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { notificaciones?: NotificacionDto[] };
    return Array.isArray(body.notificaciones) ? body.notificaciones : null;
  } catch {
    return null;
  }
}

export async function marcarLeidasEnServidor(
  token: string,
  que: { ids: string[] } | { todas: true },
): Promise<boolean> {
  try {
    const res = await fetch("/api/notificaciones", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(que),
    });
    return res.ok;
  } catch {
    return false;
  }
}
