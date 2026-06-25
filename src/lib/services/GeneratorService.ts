import html2canvas from "html2canvas";
import jsPDF from "jspdf";

interface PDFOptions {
  orientation?: "portrait" | "landscape";
  unit?: "pt" | "mm" | "cm" | "in";
  format?: "a4" | "letter" | "legal";
  scale?: number; // Resolución (2 es bueno para retina)
}

export class GeneratorService {
  /**
   * Captura un elemento del DOM y lo exporta como un archivo PDF.
   * Funciona ocultando/mostrando elementos con la clase `pdf-exclude` o `pdf-include`
   * y maneja la generación Client-Side sin sobrecargar el servidor.
   */
  static async exportElementToPDF(
    elementId: string,
    filename: string = "reporte.pdf",
    options: PDFOptions = {}
  ): Promise<void> {
    const element = document.getElementById(elementId);
    if (!element) {
      throw new Error(`Elemento con ID ${elementId} no encontrado en el DOM.`);
    }

    const {
      orientation = "portrait",
      unit = "mm",
      format = "a4",
      scale = 2,
    } = options;

    try {
      // 1. Preparación del DOM (Ocultar botones, mostrar membrete)
      const excludeElements = document.querySelectorAll(".pdf-exclude");
      excludeElements.forEach((el) => {
        (el as HTMLElement).style.display = "none";
      });

      const includeElements = document.querySelectorAll(".pdf-include");
      includeElements.forEach((el) => {
        (el as HTMLElement).style.display = "block";
      });

      // 2. Captura con html2canvas
      const canvas = await html2canvas(element, {
        scale: scale, // Mejor resolución
        useCORS: true, // Permitir imágenes externas si las hay
        logging: false,
        backgroundColor: "#ffffff", // Forzar fondo blanco para evitar PDFs oscuros o transparentes
      });

      // 3. Restauración del DOM
      excludeElements.forEach((el) => {
        (el as HTMLElement).style.display = "";
      });
      includeElements.forEach((el) => {
        (el as HTMLElement).style.display = "none";
      });

      // 4. Procesamiento a PDF
      const imgData = canvas.toDataURL("image/jpeg", 0.98);
      const pdf = new jsPDF(orientation, unit, format);

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);

      const finalWidth = imgWidth * ratio;
      const finalHeight = imgHeight * ratio;

      // Centrar vertical y horizontalmente si hay espacio de sobra
      const marginX = (pdfWidth - finalWidth) / 2;
      const marginY = 10; // Margen superior fijo para membretes

      pdf.addImage(imgData, "JPEG", marginX, marginY, finalWidth, finalHeight);

      // 5. Descarga
      pdf.save(filename);
      
    } catch (error) {
      console.error("Error al generar PDF:", error);
      throw new Error("No se pudo generar el documento PDF.");
    }
  }
}
