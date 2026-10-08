/**
 * Descarga en el navegador un documento ObraPro hecho con react-pdf.
 *
 *   await descargarPdf(<CertificadoAntiguedadPdf ... />, "certificado.pdf");
 *
 * react-pdf y las fuentes se cargan recién aquí (import diferido): no pesan en
 * la carga inicial de ninguna pantalla.
 */
import type { ReactElement } from "react";

export async function descargarPdf(documento: ReactElement, nombreArchivo: string): Promise<void> {
  const { pdf } = await import("@react-pdf/renderer");
  // Las fuentes se registran al importar los componentes (componentes.tsx),
  // que el documento ya trae; este import asegura el registro aunque no.
  await import("@/lib/pdf/marca/fuentes").then((m) => m.registrarFuentesObraPro());
  const blob = await pdf(documento as Parameters<typeof pdf>[0]).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Número legible para documentos sin numeración propia: "CERT-20261008-1432". */
export function numeroDocumentoSimple(prefijo: string): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${prefijo}-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}
