import { PDFPayloadV1 } from "@/types/engineering";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export abstract class BasePdfGenerator<TPayload = unknown> {
  protected doc: jsPDF;

  constructor() {
    this.doc = new jsPDF();
  }

  protected applyHeader(payload: PDFPayloadV1): void {
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(18);
    this.doc.text(payload.title, 14, 20);

    if (payload.subtitle) {
      this.doc.setFont("helvetica", "normal");
      this.doc.setFontSize(12);
      this.doc.text(payload.subtitle, 14, 28);
    }

    this.doc.setFont("helvetica", "italic");
    this.doc.setFontSize(10);
    this.doc.text(`Fecha: ${payload.date}`, 14, payload.subtitle ? 36 : 28);
  }

  protected renderSections(payload: PDFPayloadV1, startY: number): void {
    let currentY = startY;

    payload.sections.forEach(section => {
      this.doc.setFont("helvetica", "bold");
      this.doc.setFontSize(14);
      this.doc.text(section.heading, 14, currentY);
      currentY += 8;

      if (section.type === "text") {
        this.doc.setFont("helvetica", "normal");
        this.doc.setFontSize(10);
        const lines = this.doc.splitTextToSize(String(section.content), 180);
        this.doc.text(lines, 14, currentY);
        currentY += lines.length * 5 + 10;
      } else if (section.type === "table" && Array.isArray(section.content)) {
        const firstItem = section.content[0];
        if (section.content.length > 0 && typeof firstItem === "object" && firstItem !== null) {
          const keys = Object.keys(firstItem as Record<string, unknown>);
          const data = (section.content as Record<string, unknown>[]).map((row) => keys.map(k => String(row[k])));
          
          autoTable(this.doc, {
            startY: currentY,
            head: [keys.map(k => k.toUpperCase())],
            body: data,
            theme: "grid",
            styles: { fontSize: 8, cellPadding: 2 },
            headStyles: { fillColor: [41, 128, 185], textColor: 255 }
          });
          currentY = (this.doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 15;
        } else {
          this.doc.setFont("helvetica", "italic");
          this.doc.setFontSize(10);
          this.doc.text("Sin datos registrados.", 14, currentY);
          currentY += 10;
        }
      }

      if (currentY > 270) {
        this.doc.addPage();
        currentY = 20;
      }
    });
  }

  public abstract generate(data: TPayload): jsPDF;

  public save(filename: string): void {
    this.doc.save(filename);
  }
}
