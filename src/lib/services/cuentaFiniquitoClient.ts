import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

const FALLA = "No se pudo registrar el finiquito en Cuentas por pagar.";

/** Registra el finiquito en Finanzas. Nunca lanza: devuelve el motivo de la falla, o null si quedó. */
export async function registrarCuentaFiniquito(finiquitoId: string): Promise<string | null> {
  try {
    const res = await authFetch(`/api/rrhh/finiquitos/${encodeURIComponent(finiquitoId)}/cuenta-por-pagar`, {
      method: "POST",
    });
    return res.ok ? null : await mensajeDeError(res, FALLA);
  } catch (err) {
    return mensajeErrorUsuario(err, FALLA);
  }
}
