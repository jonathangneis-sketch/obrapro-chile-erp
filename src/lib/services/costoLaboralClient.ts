"use client";

/**
 * Pide al servidor que registre el costo de obra y las cuentas por pagar de una
 * liquidación guardada. Nunca lanza: devuelve `ok: false` con un mensaje en
 * español para que la pantalla avise (antes fallaba en silencio).
 */
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

export interface CostoLaboralServidor {
  ok: true;
  costoEmpresa: number;
  destinos: Array<{ obraId: string; partidaId?: string; monto: number; sinProyecto: boolean }>;
  asientosEscritos: number;
  estimacionAsistenciaRetirada: number;
  avisos: string[];
}

export type ResultadoCostoLaboralCliente = CostoLaboralServidor | { ok: false; error: string };

export async function solicitarCostoLaboralServidor(
  liquidacionId: string,
): Promise<ResultadoCostoLaboralCliente> {
  try {
    const res = await authFetch(`/api/rrhh/liquidaciones/${encodeURIComponent(liquidacionId)}/costo`, {
      method: "POST",
    });
    if (!res.ok) {
      return {
        ok: false,
        error: await mensajeDeError(res, "No se pudo registrar el costo de la liquidación."),
      };
    }
    return (await res.json()) as CostoLaboralServidor;
  } catch (err) {
    return {
      ok: false,
      error: mensajeErrorUsuario(err, "No se pudo registrar el costo de la liquidación."),
    };
  }
}
