/** Cliente HTTP de los accidentes de la obra (navegador, con sesión del panel). */
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { ErrorConsultaApi } from "@/lib/utils/errorConsultaApi";
import type { AccidenteObra } from "@/lib/domain/prevencion/accidentes";

const BASE = "/api/prevencion/accidentes";

async function pedir<T>(ruta: string, init?: RequestInit): Promise<T> {
  const res = await authFetch(ruta, init);
  if (!res.ok) throw new ErrorConsultaApi(await mensajeDeError(res, "No se pudo completar. Inténtalo de nuevo."), res.status);
  return (await res.json()) as T;
}
const enviar = async (ruta: string, cuerpo: Record<string, unknown>): Promise<AccidenteObra> =>
  (await pedir<{ accidente: AccidenteObra }>(ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) })).accidente;

export interface ListaAccidentes {
  /** Falso: el rol solo recibe lo que cuentan los indicadores. */
  completo: boolean;
  accidentes: AccidenteObra[];
}

export const accidentesObraClient = {
  listar: (proyectoId: string) => pedir<ListaAccidentes>(`${BASE}?proyectoId=${encodeURIComponent(proyectoId)}`),
  registrar: (proyectoId: string, clave: string, datos: Record<string, unknown>) => enviar(BASE, { ...datos, proyectoId, clave }),
  cambiar: (id: string, accion: string, datos: Record<string, unknown>) => enviar(`${BASE}/${encodeURIComponent(id)}`, { ...datos, accion }),
};
