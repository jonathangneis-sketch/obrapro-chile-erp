/** Cliente HTTP de los registros con firma (navegador, con sesión del panel). */
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { ErrorConsultaApi } from "@/lib/utils/errorConsultaApi";
import type { EstadoBodega, PersonaEsperada, RegistroFirma, SesionFirma } from "@/lib/domain/prevencion/firma/tipos";

const BASE = "/api/prevencion/registros";

export interface ResumenRegistro {
  id: string;
  tipo: SesionFirma["tipo"];
  titulo: string;
  fecha: string;
  relator: string;
  estado: SesionFirma["estado"];
  venceEn: string;
  creadoEn: string;
  cerradoEn: string | null;
  esperados: number;
  firmas: number;
  negativas: number;
  /** Sellado, pero con copias o Bodega por completar. */
  porCompletar: boolean;
}

export type FirmaVisible = Omit<RegistroFirma, "trazo" | "ip" | "dispositivo" | "correo">;

export interface DetalleRegistro {
  sesion: SesionFirma;
  registros: FirmaVisible[];
  faltantes: PersonaEsperada[];
}

async function pedir(ruta: string, init?: RequestInit): Promise<Response> {
  const res = await authFetch(ruta, init);
  if (!res.ok) throw new ErrorConsultaApi(await mensajeDeError(res, "No se pudo completar. Inténtalo de nuevo."), res.status);
  return res;
}
const enviar = (ruta: string, cuerpo: unknown) =>
  pedir(ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
const uno = (id: string) => `${BASE}/${encodeURIComponent(id)}`;

export const firmaPrevencionClient = {
  listar: async (proyectoId: string): Promise<ResumenRegistro[]> =>
    ((await (await pedir(`${BASE}?proyectoId=${encodeURIComponent(proyectoId)}`)).json()) as { registros: ResumenRegistro[] }).registros,
  detalle: async (id: string): Promise<DetalleRegistro> => (await pedir(uno(id))).json(),
  crear: async (datos: Record<string, unknown>, documento: File | null): Promise<string> => {
    const form = new FormData();
    form.set("datos", JSON.stringify(datos));
    if (documento) form.set("documento", documento);
    return ((await (await pedir(BASE, { method: "POST", body: form })).json()) as { id: string }).id;
  },
  renovarQr: (id: string, horas: number) => enviar(`${uno(id)}/qr`, { horas }),
  negativa: (id: string, datos: { rut: string; nombre: string; motivo: string; testigo: string }) => enviar(`${uno(id)}/negativa`, datos),
  cerrar: (id: string, motivoFaltantes: string) => enviar(`${uno(id)}/cerrar`, { confirmaPresencia: true, motivoFaltantes }),
  anular: (id: string, motivo: string) => enviar(`${uno(id)}/anular`, { motivo }),
  /** Descuenta Bodega y envía las copias, por tandas, hasta terminar. */
  completar: async (id: string, reintentar = false): Promise<EstadoBodega> => {
    let desde: string | null = null;
    // Tope de vueltas: 400 personas en tandas de 8.
    for (let vuelta = 0; ; vuelta++) {
      const r = (await (await enviar(`${uno(id)}/completar`, { reintentar, desde })).json()) as {
        bodega: EstadoBodega;
        porEnviar: number;
        desde: string | null;
      };
      desde = r.desde;
      if (r.porEnviar === 0 || vuelta >= 60) return r.bodega;
    }
  },
  documento: async (id: string): Promise<Blob> => (await pedir(`${uno(id)}/documento`)).blob(),
  pdf: async (id: string): Promise<Blob> => (await pedir(`${uno(id)}/pdf`)).blob(),
};
