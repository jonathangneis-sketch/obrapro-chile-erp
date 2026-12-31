/**
 * Abre un documento ObraPro hecho con react-pdf en la vista previa de la app,
 * con «Descargar» dentro del visor:
 *
 *   await descargarPdf(<CertificadoAntiguedadPdf ... />, "certificado.pdf");
 *
 * Desde el 31-dic-2026 ya no lo baja directo: primero se ve y, si se quiere,
 * se guarda (`@/lib/documentos/visorDocumento`). Fuera de la app (sin visor
 * montado) se descarga como antes. El nombre se mantiene para no tocar a las
 * pantallas que ya lo usan.
 *
 * react-pdf y las fuentes se cargan recién aquí (import diferido): no pesan en
 * la carga inicial de ninguna pantalla.
 */
import type { ReactElement } from "react";
import { abrirDocumento } from "@/lib/documentos/visorDocumento";

/** Título legible a partir del nombre del archivo: "Certificado_antiguedad.pdf" → "Certificado antiguedad". */
export function tituloDesdeArchivo(nombreArchivo: string): string {
  const sinExtension = nombreArchivo.replace(/\.[a-z0-9]{2,5}$/i, "");
  const conEspacios = sinExtension.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return conEspacios || "Documento";
}

export async function descargarPdf(documento: ReactElement, nombreArchivo: string, titulo?: string): Promise<void> {
  const { pdf } = await import("@react-pdf/renderer");
  // Las fuentes se registran al importar los componentes (componentes.tsx),
  // que el documento ya trae; este import asegura el registro aunque no.
  await import("@/lib/pdf/marca/fuentes").then((m) => m.registrarFuentesObraPro());
  const blob = await pdf(documento as Parameters<typeof pdf>[0]).toBlob();
  abrirDocumento({
    blob: blob.type ? blob : new Blob([blob], { type: "application/pdf" }),
    nombreArchivo,
    titulo: titulo ?? tituloDesdeArchivo(nombreArchivo),
  });
}

/** Número legible para documentos sin numeración propia: "CERT-20261008-1432". */
export function numeroDocumentoSimple(prefijo: string): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${prefijo}-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}
