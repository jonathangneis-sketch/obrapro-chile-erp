import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { BasePdfGenerator } from "./BasePdfGenerator";
import { GroundingInput, GroundingResult } from "@/lib/engines/grounding";

export interface GroundingMemoPayload {
  projectName: string;
  clientName: string;
  date: string;
  input: GroundingInput;
  result: GroundingResult;
  empresaData?: {
    razonSocial: string;
    logo?: string;
  };
}

export class GroundingMemoGenerator extends BasePdfGenerator {
  public generate(data: GroundingMemoPayload): jsPDF {
    this.drawHeader(data);
    
    // 1. OBJETIVO
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(12);
    this.doc.text("1. OBJETIVO", 20, 50);
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(10);
    const objText = `LA PRESENTE MEMORIA TIENE POR OBJETIVO RESPALDAR EL DISEÑO DE LA MALLA DE TIERRA PARA EL PROYECTO "${data.projectName.toUpperCase()}". SE APLICA LA METODOLOGÍA DE LAURENT CONFORME A LA NORMATIVA VIGENTE RIC N°06 DE LA SUPERINTENDENCIA DE ELECTRICIDAD Y COMBUSTIBLES (SEC).`;
    const objLines = this.doc.splitTextToSize(objText, 170);
    this.doc.text(objLines, 20, 60);

    // 2. PARÁMETROS DE DISEÑO
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(12);
    this.doc.text("2. PARÁMETROS DE DISEÑO (INPUTS)", 20, 85);
    
    autoTable(this.doc, {
      startY: 90,
      head: [["Parámetro", "Valor", "Unidad"]],
      body: [
        ["Resistividad Equivalente del Terreno (ρ)", data.input.resistividadOhmM.toFixed(2), "Ω-m"],
        ["Largo de la Malla", data.input.largoMallaM.toFixed(2), "m"],
        ["Ancho de la Malla", data.input.anchoMallaM.toFixed(2), "m"],
        ["Reticulado", data.input.reticuladoM.toFixed(2), "m"],
        ["Tipo de Sistema", data.input.tipoPuestaTierra.replace("_", " "), "-"],
      ],
      theme: "grid",
      headStyles: { font: "courier", fillColor: [0, 0, 0], textColor: 255, fontStyle: "bold" },
      styles: { font: "courier", fontSize: 10, cellPadding: 3, lineWidth: 1, lineColor: [0,0,0], textColor: [0,0,0] },
    });

    let y = (this.doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 15;

    // 3. RESULTADOS DEL CÁLCULO
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(12);
    this.doc.text("3. RESULTADOS DEL CÁLCULO (MÉTODO DE LAURENT)", 20, y);
    
    autoTable(this.doc, {
      startY: y + 5,
      head: [["Item", "Resultado", "Unidad"]],
      body: [
        ["Área total de la malla", data.result.areaM2.toFixed(2), "m²"],
        ["Longitud total de conductor enterrado", data.result.longitudTotalConductorM.toFixed(2), "m"],
        ["Radio equivalente de la malla (r)", Math.sqrt(data.result.areaM2 / Math.PI).toFixed(2), "m"],
        ["Resistencia de Puesta a Tierra Calculada (R)", data.result.resistenciaOhm.toFixed(2), "Ω"],
        ["Límite Normativo (RIC N°06)", `≤ ${data.result.limiteNormativoOhm.toFixed(2)}`, "Ω"],
      ],
      theme: "grid",
      headStyles: { font: "courier", fillColor: [0, 0, 0], textColor: 255, fontStyle: "bold" },
      styles: { font: "courier", fontSize: 10, cellPadding: 3, lineWidth: 1, lineColor: [0,0,0], textColor: [0,0,0] },
    });

    y = (this.doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 15;

    // 4. CONCLUSIÓN
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(12);
    this.doc.text("4. CONCLUSIÓN DE CUMPLIMIENTO", 20, y);
    this.doc.setFont("courier", "normal");
    
    if (data.result.cumpleNorma) {
      this.doc.setTextColor(0, 0, 0); // Solid black
      this.doc.setFont("courier", "bold");
      this.doc.text(`CUMPLE NORMATIVA: LA RESISTENCIA DE ${data.result.resistenciaOhm.toFixed(2)} Ω CUMPLE CON EL LÍMITE (≤ ${data.result.limiteNormativoOhm.toFixed(2)} Ω).`, 20, y + 10);
    } else {
      this.doc.setTextColor(0, 0, 0);
      this.doc.setFont("courier", "bold");
      this.doc.text(`NO CUMPLE: LA RESISTENCIA DE ${data.result.resistenciaOhm.toFixed(2)} Ω EXCEDE EL LÍMITE (≤ ${data.result.limiteNormativoOhm.toFixed(2)} Ω).`, 20, y + 10);
      
      this.doc.setTextColor(0, 0, 0);
      this.doc.setFont("courier", "normal");
      if (data.result.recomendaciones.length > 0) {
        let recY = y + 20;
        this.doc.text("RECOMENDACIONES:", 20, recY);
        data.result.recomendaciones.forEach(rec => {
          recY += 7;
          const recLines = this.doc.splitTextToSize(`• ${rec.toUpperCase()}`, 170);
          this.doc.text(recLines, 20, recY);
          recY += (recLines.length - 1) * 5;
        });
      }
    }
    this.doc.setTextColor(0, 0, 0);

    this.drawFooter();
    return this.doc;
  }

  private drawHeader(data: GroundingMemoPayload) {
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(10);
    this.doc.setTextColor(249, 115, 22); // #F97316
    this.doc.text("OBRAPRO /", 20, 20);
    this.doc.setTextColor(0, 0, 0);
    this.doc.text("MEMORIA DE PUESTA A TIERRA (RIC N°06)", 45, 20);
    
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(8);
    this.doc.text(
      `PROYECTO: ${data.projectName.substring(0, 50).toUpperCase()} | FECHA: ${data.date}`,
      20,
      25,
    );
    this.doc.setDrawColor(0, 0, 0);
    this.doc.setLineWidth(1);
    this.doc.line(20, 28, 190, 28);
    this.doc.setLineWidth(0.2); // reset
  }

  private drawFooter() {
    const pageCount = (this.doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages();
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(8);
    for (let i = 1; i <= pageCount; i++) {
      this.doc.setPage(i);
      this.doc.text(`PAG. ${i} / ${pageCount}`, 105, 290, { align: "center" });
      this.doc.text("GENERADO POR OBRAPRO - RIC N°06", 20, 290);
    }
  }
}
