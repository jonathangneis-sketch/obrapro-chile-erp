"use client";

/**
 * Paquete mensual para el contador (navegador).
 *
 * Reúne los libros que la pantalla ya calculó con el LRE del mes (que genera
 * el servidor, con la sesión del usuario) y entrega UN .zip. Qué archivos lleva
 * lo decide `armarPaqueteContador` (puro y probado); acá solo se obtiene el LRE,
 * se comprime y se descarga.
 */
import { authFetch } from "@/lib/utils/authFetch";
import {
  armarPaqueteContador,
  nombreZipContador,
  paqueteTieneContenido,
  type ArchivoPaquete,
  type LrePaquete,
} from "@/lib/domain/finanzas/paqueteContador";
import type { LibroResumen } from "@/types/finanzas";

export type ResultadoLre = { lre: LrePaquete } | { motivo: string };

/** Pide al servidor el LRE del mes; si no se puede, devuelve el motivo en palabras claras. */
export async function obtenerLreDelMes(periodo: string): Promise<ResultadoLre> {
  try {
    const res = await authFetch("/api/integraciones/lre/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ periodo }),
    });
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        return { motivo: "tu rol o tu plan no tienen acceso al libro de remuneraciones." };
      }
      const cuerpo = (await res.json().catch(() => ({}))) as { error?: string };
      return { motivo: cuerpo.error?.trim() || `el servidor respondió con un error (${res.status}).` };
    }
    const cd = res.headers.get("Content-Disposition") ?? "";
    const nombre = /filename="(.+?)"/.exec(cd)?.[1] ?? `LRE_${periodo.replace("-", "")}.csv`;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length === 0) return { motivo: "el servidor entregó un archivo vacío." };
    return { lre: { nombre, contenido: bytes } };
  } catch (err) {
    console.error("[paqueteContador] No se pudo obtener el LRE:", err);
    return { motivo: "no se pudo conectar con el servidor para generarlo." };
  }
}

/** Comprime los archivos en un .zip. jszip se carga recién al usarlo (no pesa en el bundle). */
export async function comprimirArchivos(archivos: ArchivoPaquete[]): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  for (const a of archivos) zip.file(a.nombre, a.contenido);
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}

export interface EntradaDescargaPaquete {
  periodo: string;
  libroCompras: LibroResumen;
  libroVentas: LibroResumen;
}

export interface ResultadoDescargaPaquete {
  /** false si no había nada que entregar (no se descargó nada). */
  descargado: boolean;
  incluyeLre: boolean;
  motivoSinLre?: string;
}

/** Arma el paquete del mes y lo descarga. No descarga un zip sin contenido. */
export async function descargarPaqueteContador(
  entrada: EntradaDescargaPaquete,
): Promise<ResultadoDescargaPaquete> {
  const resultadoLre = await obtenerLreDelMes(entrada.periodo);
  const lre = "lre" in resultadoLre ? resultadoLre.lre : null;
  const motivoSinLre = "motivo" in resultadoLre ? resultadoLre.motivo : undefined;

  if (!paqueteTieneContenido({ ...entrada, lre })) {
    return { descargado: false, incluyeLre: false, motivoSinLre };
  }

  const archivos = armarPaqueteContador({ ...entrada, lre, motivoSinLre });
  const blob = await comprimirArchivos(archivos);
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = nombreZipContador(entrada.periodo);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    URL.revokeObjectURL(url);
  }
  return { descargado: true, incluyeLre: lre !== null, motivoSinLre };
}
