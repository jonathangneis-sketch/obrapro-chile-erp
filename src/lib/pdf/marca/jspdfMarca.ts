/**
 * OBRAPRO CHILE — Identidad ObraPro para los PDF hechos con jsPDF
 *
 * Memorias técnicas, presupuestos y APU se dibujan con jsPDF (tablas largas,
 * cálculo página a página). Este módulo les da la misma identidad que los
 * documentos react-pdf: barra naranja, logo de la empresa, pie con la marca
 * ObraPro y numeración, y tablas con cabecera negra. Mismos colores
 * (`tokens.ts`); la tipografía es Helvetica/Courier porque jsPDF solo
 * incrusta TTF y estos documentos pueden generarse en el servidor.
 */
import type { jsPDF } from "jspdf";
import { COLOR_DOC, rgb } from "./tokens";
import type { EmpresaDocumento } from "./empresaDocumento";
import { LOGO_OBRAPRO_PNG } from "./logoObraPro.generated";

const MARGEN_MM = 14;

/** Convierte milímetros a la unidad del documento (mm, pt…): los helpers sirven para cualquier jsPDF. */
function unidad(doc: jsPDF) {
  const k = (doc.internal as unknown as { scaleFactor: number }).scaleFactor || 72 / 25.4;
  return (mm: number) => (mm * 72) / 25.4 / k;
}

function formatoImagen(dataUrl: string): "PNG" | "JPEG" {
  return /^data:image\/jpe?g/i.test(dataUrl) ? "JPEG" : "PNG";
}

/** Dibuja una imagen dentro de una caja, sin deformarla. Devuelve el ancho usado. */
function imagenEnCaja(
  doc: jsPDF,
  dataUrl: string,
  x: number,
  y: number,
  maxW: number,
  maxH: number,
  alinear: "left" | "right" = "left",
): number {
  try {
    const props = doc.getImageProperties(dataUrl);
    const escala = Math.min(maxW / props.width, maxH / props.height);
    const w = props.width * escala;
    const h = props.height * escala;
    const px = alinear === "right" ? x - w : x;
    doc.addImage(dataUrl, formatoImagen(dataUrl), px, y + (maxH - h) / 2, w, h, undefined, "FAST");
    return w;
  } catch {
    return 0;
  }
}

/**
 * Membrete completo para documentos que lo dibujan arriba de la primera
 * página (presupuesto, APU): logo o nombre de la empresa a la izquierda,
 * título a la derecha, regla negra. Devuelve la coordenada Y para seguir.
 */
export function dibujarMembreteJsPdf(
  doc: jsPDF,
  opts: { empresa?: EmpresaDocumento; tipo?: string; titulo: string; subtitulo?: string; numero?: string },
): number {
  const u = unidad(doc);
  const ancho = doc.internal.pageSize.getWidth();
  const izq = u(MARGEN_MM);
  const der = ancho - izq;
  let yIzq = u(12);

  doc.setFillColor(...rgb(COLOR_DOC.naranja));
  doc.rect(0, 0, ancho, u(1.8), "F");

  const empresa = opts.empresa;
  if (empresa?.logo) {
    imagenEnCaja(doc, empresa.logo, izq, yIzq, u(52), u(16));
    yIzq += u(19);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...rgb(COLOR_DOC.tinta));
    doc.text(empresa.nombre, izq, yIzq);
  } else if (empresa) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...rgb(COLOR_DOC.tinta));
    yIzq += u(5);
    doc.text(empresa.nombre, izq, yIzq);
  }
  if (empresa) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...rgb(COLOR_DOC.gris));
    const lineas = [
      [empresa.rut ? `RUT ${empresa.rut}` : "", empresa.giro ?? ""].filter(Boolean).join(" · "),
      [empresa.direccion, empresa.comuna].filter(Boolean).join(", "),
    ].filter(Boolean);
    for (const l of lineas) {
      yIzq += u(3.6);
      doc.text(l, izq, yIzq);
    }
  }

  let yDer = u(12);
  if (opts.tipo) {
    doc.setFont("courier", "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(...rgb(COLOR_DOC.gris));
    doc.text(opts.tipo.toUpperCase(), der, yDer + u(2), { align: "right", charSpace: u(0.4) });
    yDer += u(4);
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...rgb(COLOR_DOC.tinta));
  const titulo = doc.splitTextToSize(opts.titulo.toUpperCase(), u(105)) as string[];
  for (const l of titulo) {
    yDer += u(6);
    doc.text(l, der, yDer, { align: "right" });
  }
  if (opts.subtitulo) {
    yDer += u(5);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...rgb(COLOR_DOC.gris));
    doc.text(opts.subtitulo, der, yDer, { align: "right" });
  }
  if (opts.numero) {
    yDer += u(4.5);
    doc.setFont("courier", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...rgb(COLOR_DOC.tinta));
    doc.text(`N° ${opts.numero}`, der, yDer, { align: "right" });
  }

  const y = Math.max(yIzq, yDer) + u(4);
  doc.setDrawColor(...rgb(COLOR_DOC.tinta));
  doc.setLineWidth(u(0.55));
  doc.line(izq, y, der, y);
  doc.setTextColor(...rgb(COLOR_DOC.tinta));
  return y + u(7);
}

/**
 * Identidad en TODAS las páginas de un documento ya armado: barra naranja,
 * logo de la empresa arriba a la derecha (desde la página 2, o en todas si
 * `logoEnPortada`), y pie con la marca ObraPro, una nota opcional y "Pág. X
 * de Y". Se llama una sola vez, justo antes de guardar.
 */
export function estamparIdentidadJsPdf(
  doc: jsPDF,
  opts: {
    empresa?: EmpresaDocumento;
    nota?: string;
    /** Texto chico bajo la línea del pie (p. ej. descargo profesional). */
    descargo?: string;
    /** La portada ya tiene su propio membrete: no repetir el logo en la página 1. */
    omitirLogoEnPrimera?: boolean;
    /** Posición del logo en la portada (memorias con caja de portada), en mm. */
    logoPortada?: { x: number; y: number; maxW: number; maxH: number };
    /** Posición vertical y alto (mm) del logo de esquina, si el documento tiene un marco propio arriba. */
    logoEsquina?: { y: number; maxH: number };
  },
): void {
  const total = (doc as unknown as { getNumberOfPages(): number }).getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    const u = unidad(doc);
    const ancho = doc.internal.pageSize.getWidth();
    const alto = doc.internal.pageSize.getHeight();
    const izq = u(MARGEN_MM);
    const der = ancho - izq;

    doc.setFillColor(...rgb(COLOR_DOC.naranja));
    doc.rect(0, 0, ancho, u(1.8), "F");

    if (opts.empresa?.logo) {
      if (i === 1 && opts.logoPortada) {
        const p = opts.logoPortada;
        imagenEnCaja(doc, opts.empresa.logo, u(p.x), u(p.y), u(p.maxW), u(p.maxH), "right");
      } else if (!(i === 1 && opts.omitirLogoEnPrimera)) {
        imagenEnCaja(doc, opts.empresa.logo, der, u(opts.logoEsquina?.y ?? 3.5), u(32), u(opts.logoEsquina?.maxH ?? 8), "right");
      }
    }

    const yLinea = alto - u(opts.descargo ? 20 : 13);
    doc.setDrawColor(...rgb(COLOR_DOC.linea));
    doc.setLineWidth(u(0.25));
    doc.line(izq, yLinea, der, yLinea);
    imagenEnCaja(doc, LOGO_OBRAPRO_PNG, izq, yLinea + u(1.8), u(17), u(3.4));
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.3);
    doc.setTextColor(...rgb(COLOR_DOC.grisClaro));
    const izquierda = ["Documento emitido con ObraPro", opts.empresa?.nombre, opts.nota].filter(Boolean).join("  ·  ");
    doc.text(izquierda, izq + u(19), yLinea + u(4.4));
    doc.setFont("courier", "normal");
    doc.setFontSize(6.5);
    doc.text(`Pág. ${i} de ${total}`, der, yLinea + u(4.4), { align: "right" });
    if (opts.descargo) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(5.8);
      const lineas = doc.splitTextToSize(opts.descargo, ancho - izq * 2) as string[];
      doc.text(lineas.slice(0, 3), izq, yLinea + u(8.5));
    }
  }
  doc.setTextColor(0, 0, 0);
}

/** Estilos de jspdf-autotable con la identidad ObraPro (cabecera negra, filas finas). */
export const ESTILO_TABLA_OBRAPRO = {
  theme: "grid" as const,
  styles: {
    font: "helvetica",
    fontSize: 8,
    cellPadding: 2.2,
    lineColor: rgb(COLOR_DOC.linea),
    lineWidth: 0.2,
    textColor: rgb(COLOR_DOC.tinta),
  },
  headStyles: {
    fillColor: rgb(COLOR_DOC.tinta),
    textColor: rgb(COLOR_DOC.blanco),
    fontStyle: "bold" as const,
    font: "helvetica",
    fontSize: 7.2,
  },
  footStyles: {
    fillColor: rgb(COLOR_DOC.papel),
    textColor: rgb(COLOR_DOC.tinta),
    fontStyle: "bold" as const,
  },
  alternateRowStyles: { fillColor: rgb("#FAFAF7") },
};
