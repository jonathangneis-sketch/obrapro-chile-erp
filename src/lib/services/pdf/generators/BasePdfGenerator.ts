import { PDFPayloadV1 } from "@/types/engineering";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

/** Versión del motor normativo impresa en cada PDF generado. */
export const ENGINE_VERSION =
  "ObraPro Chile v1.0 — Motores: RIC N°4 · DS66 · RIDAA NCh2485 · OGUC NCh853 · NCh433:2026";

export abstract class BasePdfGenerator<TPayload = unknown> {
  protected doc: jsPDF;

  constructor() {
    this.doc = new jsPDF();
  }

  protected applyHeader(payload: PDFPayloadV1): void {
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(16);
    this.doc.text(payload.title.toUpperCase(), 14, 20);

    if (payload.subtitle) {
      this.doc.setFont("courier", "normal");
      this.doc.setFontSize(10);
      this.doc.text(payload.subtitle.toUpperCase(), 14, 28);
    }

    this.doc.setFont("courier", "italic");
    this.doc.setFontSize(9);
    this.doc.text(`FECHA: ${payload.date}`, 14, payload.subtitle ? 36 : 28);
  }

  protected renderSections(payload: PDFPayloadV1, startY: number): void {
    let currentY = startY;

    payload.sections.forEach((section) => {
      this.doc.setFont("courier", "bold");
      this.doc.setFontSize(12);
      this.doc.text(section.heading.toUpperCase(), 14, currentY);
      currentY += 6;

      if (section.type === "text") {
        this.doc.setFont("courier", "normal");
        this.doc.setFontSize(9);
        const lines = this.doc.splitTextToSize(String(section.content), 180);
        this.doc.text(lines, 14, currentY);
        currentY += lines.length * 5 + 10;
      } else if (section.type === "table" && Array.isArray(section.content)) {
        const firstItem = section.content[0];
        if (
          section.content.length > 0 &&
          typeof firstItem === "object" &&
          firstItem !== null
        ) {
          const keys = Object.keys(firstItem as Record<string, unknown>);
          const data = (section.content as Record<string, unknown>[]).map(
            (row) => keys.map((k) => String(row[k])),
          );

          autoTable(this.doc, {
            startY: currentY,
            head: [keys.map((k) => k.toUpperCase())],
            body: data,
            theme: "grid",
            styles: { font: "courier", fontSize: 8, cellPadding: 3, lineColor: [0, 0, 0], lineWidth: 0.5, textColor: [0, 0, 0] },
            headStyles: { fillColor: [0, 0, 0], textColor: 255, fontStyle: "bold", halign: "center" },
            alternateRowStyles: { fillColor: [249, 250, 251] }, // gray-50
          });
          currentY =
            (this.doc as unknown as { lastAutoTable: { finalY: number } })
              .lastAutoTable.finalY + 15;
        } else {
          this.doc.setFont("courier", "italic");
          this.doc.setFontSize(9);
          this.doc.text("SIN DATOS REGISTRADOS.", 14, currentY);
          currentY += 10;
        }
      }

      if (currentY > 270) {
        this.doc.addPage();
        currentY = 20;
      }
    });
  }

  // Agrega un footer de disclaimer en TODAS las páginas del documento.
  // Debe llamarse después de generar todo el contenido, antes de save().
  protected applyDisclaimerFooter(): void {
    // getNumberOfPages() existe en jspdf 4.x — cast necesario por quirk de
    // resolución de tipos con moduleResolution: "bundler"
    const totalPages = (
      this.doc as unknown as { getNumberOfPages(): number }
    ).getNumberOfPages();
    const fecha = new Date().toLocaleDateString("es-CL", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    const disclaimer =
      "HERRAMIENTA DE APOYO PROFESIONAL: Este documento fue generado con fines de referencia. " +
      "Los resultados deben ser revisados y validados por un profesional responsable (Ingeniero o Arquitecto) " +
      "habilitado para suscribir el proyecto ante los organismos competentes. ObraPro SpA no asume " +
      "responsabilidad por el uso de estos calculos sin revision profesional independiente.";

    for (let i = 1; i <= totalPages; i++) {
      this.doc.setPage(i);
      const pageWidth = this.doc.internal.pageSize.getWidth();
      const pageHeight = this.doc.internal.pageSize.getHeight();

      // Línea separadora naranja
      this.doc.setDrawColor(249, 115, 22); // Orange #F97316
      this.doc.setLineWidth(1);
      this.doc.line(14, pageHeight - 28, pageWidth - 14, pageHeight - 28);

      // Versión del motor + página
      this.doc.setFont("courier", "bold");
      this.doc.setFontSize(6.5);
      this.doc.setTextColor(0, 0, 0);
      this.doc.text(ENGINE_VERSION.toUpperCase(), 14, pageHeight - 24);
      this.doc.text(
        `GENERADO: ${fecha.toUpperCase()}  |  PÁG. ${i} DE ${totalPages}`,
        pageWidth - 14,
        pageHeight - 24,
        { align: "right" },
      );

      // Disclaimer en dos líneas
      this.doc.setFont("courier", "normal");
      this.doc.setFontSize(6);
      this.doc.setTextColor(150, 150, 150);
      const lines = this.doc.splitTextToSize(disclaimer, pageWidth - 28);
      this.doc.text(lines, 14, pageHeight - 18);
    }

    // Reset color para no afectar contenido posterior
    this.doc.setTextColor(0, 0, 0);
  }

  public abstract generate(data: TPayload): jsPDF;

  public save(filename: string): void {
    this.applyDisclaimerFooter();
    this.doc.save(filename);
  }

  /** Para exportar como blob/base64 con el disclaimer ya aplicado. */
  public output(type: "blob"): Blob;
  public output(type: "datauristring"): string;
  public output(type: "blob" | "datauristring"): Blob | string {
    this.applyDisclaimerFooter();
    if (type === "blob") return this.doc.output("blob");
    return this.doc.output("datauristring");
  }

  /**
   * Retorna un Buffer de Node.js — compatible con API Routes (runtime=nodejs).
   * jsPDF v2.x funciona en Node 18+ sin DOM; usar SÓLO desde rutas server-side.
   * Aplica disclaimer footer antes de serializar (idempotente con output()).
   */
  public outputBuffer(): Buffer {
    this.applyDisclaimerFooter();
    return Buffer.from(this.doc.output("arraybuffer"));
  }
}
