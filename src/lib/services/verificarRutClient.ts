/** Cliente de `/api/rrhh/trabajadores/verificar-rut` (navegador). */
import { auth } from "@/lib/firebase";

export interface EstadoRut {
  estado: "libre" | "vigente" | "desvinculado";
  nombre?: string;
}

export async function verificarRutTrabajador(rut: string): Promise<EstadoRut> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error("Tu sesión expiró. Vuelve a entrar.");
  const res = await fetch("/api/rrhh/trabajadores/verificar-rut", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ rut }),
  });
  const cuerpo = (await res.json().catch(() => ({}))) as Partial<EstadoRut> & { error?: string };
  if (!res.ok || !cuerpo.estado) throw new Error(cuerpo.error ?? "No se pudo comprobar el RUT. Inténtalo de nuevo.");
  return cuerpo as EstadoRut;
}
