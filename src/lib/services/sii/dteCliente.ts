/**
 * OBRAPRO CHILE — Cliente (navegador) de las rutas de facturación electrónica.
 *
 * Solo habla con las rutas de ObraPro (`/api/integraciones/...`) usando el token
 * del usuario. No contiene ni recibe la API key del proveedor: esa vive solo en
 * el servidor.
 */

export interface EstadoProveedorDTE {
  configurado: boolean;
  proveedor?: string;
  ambiente?: "sandbox" | "produccion";
  apiKeyEnmascarada?: string;
  codigoSucursalSII?: string;
}

export interface ErrorDTEApi extends Error {
  codigo?: string;
  status: number;
  /** El proveedor pudo haber emitido el documento: NO se debe dar por fallido. */
  resultadoIncierto: boolean;
  reintentable: boolean;
  folio?: number;
}

export interface RespuestaEmisionDTE {
  documento: "factura" | "nota";
  id: string;
  folio: number;
  tipo: 33 | 34 | 56 | 61;
  estado: "emitiendo" | "pendiente" | "aceptado" | "rechazado" | "error";
  trackId?: string;
  urlPdf: string;
  yaEmitido: boolean;
  total: number;
  ajusteRedondeo: number;
  advertencias: string[];
}

async function aError(res: Response): Promise<ErrorDTEApi> {
  const d = (await res.json().catch(() => null)) as {
    error?: string;
    codigo?: string;
    resultadoIncierto?: boolean;
    reintentable?: boolean;
    folio?: number;
  } | null;
  const e = new Error(d?.error ?? "No se pudo completar la operación con el proveedor de facturación.") as ErrorDTEApi;
  e.status = res.status;
  e.codigo = d?.codigo;
  e.resultadoIncierto = d?.resultadoIncierto === true;
  e.reintentable = d?.reintentable === true;
  e.folio = d?.folio;
  return e;
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

/** Flag DERIVADO: ¿la organización tiene proveedor de facturación configurado? */
export async function consultarProveedorDTE(token: string): Promise<EstadoProveedorDTE> {
  const res = await fetch("/api/integraciones/proveedor-dte", { headers: auth(token), cache: "no-store" });
  if (!res.ok) return { configurado: false };
  return (await res.json()) as EstadoProveedorDTE;
}

export async function emitirDTE(token: string, cuerpo: Record<string, unknown>): Promise<RespuestaEmisionDTE> {
  const res = await fetch("/api/integraciones/sii-dte", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...auth(token) },
    body: JSON.stringify(cuerpo),
  });
  if (!res.ok) throw await aError(res);
  return (await res.json()) as RespuestaEmisionDTE;
}

export async function consultarEstadoDTEApi(
  token: string,
  documento: "factura" | "nota",
  id: string,
): Promise<{ estado: RespuestaEmisionDTE["estado"]; actualizado: boolean }> {
  const res = await fetch("/api/integraciones/sii-dte/estado", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...auth(token) },
    body: JSON.stringify({ documento, id }),
  });
  if (!res.ok) throw await aError(res);
  return (await res.json()) as { estado: RespuestaEmisionDTE["estado"]; actualizado: boolean };
}

/** Abre el PDF del DTE (la ruta exige el token, por eso no es un enlace directo). */
export async function abrirPdfDTE(token: string, urlPdf: string): Promise<void> {
  // Ruta propia de ObraPro (con token) o, si algún día el proveedor entrega un
  // enlace público, solo https. Nada más se abre.
  if (!urlPdf.startsWith("/api/integraciones/sii-dte/pdf")) {
    if (!urlPdf.startsWith("https://")) throw new Error("Enlace de PDF no válido.");
    window.open(urlPdf, "_blank", "noopener,noreferrer");
    return;
  }
  const res = await fetch(urlPdf, { headers: auth(token) });
  if (!res.ok) throw await aError(res);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const ETIQUETA_ESTADO_DTE: Record<RespuestaEmisionDTE["estado"], string> = {
  emitiendo: "Emitiendo",
  pendiente: "Pendiente SII",
  aceptado: "Aceptado SII",
  rechazado: "Rechazado SII",
  error: "Error de emisión",
};
