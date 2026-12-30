/**
 * Cliente HTTP de la dotación y de la nómina proyectada (navegador).
 *
 * Reemplaza las lecturas directas de la colección `trabajadores` que hacían las
 * pantallas de obra y finanzas: esa ficha (sueldo, banco, AFP) ahora es solo de
 * nómina en `firestore.rules`.
 */
import { auth } from "@/lib/firebase";
import { ErrorConsultaApi } from "@/lib/utils/errorConsultaApi";
import type { TrabajadorDotacion } from "@/lib/domain/hr/dotacionPublica";
import type { NominaProyectada } from "@/lib/domain/hr/nominaProyectada";

async function pedir<T>(ruta: string): Promise<T> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error("Tu sesión expiró. Vuelve a iniciar sesión.");
  const res = await fetch(ruta, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    const cuerpo = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ErrorConsultaApi(cuerpo.error ?? "No se pudo completar la consulta.", res.status);
  }
  return (await res.json()) as T;
}

/**
 * Trabajadores activos de la organización (o de una obra). Para roles de nómina
 * trae la ficha completa; para el resto, solo lo de `TrabajadorDotacion`.
 */
export async function listarDotacion<T extends TrabajadorDotacion = TrabajadorDotacion>(
  proyectoId?: string,
): Promise<T[]> {
  const qs = proyectoId ? `?proyectoId=${encodeURIComponent(proyectoId)}` : "";
  const r = await pedir<{ trabajadores: T[] }>(`/api/rrhh/dotacion${qs}`);
  return r.trabajadores;
}

/** Todas las fichas, también de quienes ya no están activos (solo roles de nómina). */
export async function listarFichasCompletas(): Promise<TrabajadorDotacion[]> {
  return (await pedir<{ trabajadores: TrabajadorDotacion[] }>("/api/rrhh/dotacion?todos=1")).trabajadores;
}

export function obtenerNominaProyectada(): Promise<NominaProyectada> {
  return pedir<NominaProyectada>("/api/finanzas/nomina-proyectada");
}
