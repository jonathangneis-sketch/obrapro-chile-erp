import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { BasePdfGenerator } from "./BasePdfGenerator";
import { AlimentadorInput, AlimentadorResult } from "@/lib/engines/electric";

export interface AlimentadorMemoPayload {
  projectName: string;
  date: string;
  input: AlimentadorInput;
  result: AlimentadorResult;
}

export class AlimentadorMemoGenerator extends BasePdfGenerator {
  public generate(data: AlimentadorMemoPayload): jsPDF {
    this.drawHeader(data);
    
    // 1. OBJETIVO
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(12);
    this.doc.text("1. OBJETIVO", 20, 50);
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(10);
    const objText = `RESPALDAR EL CÁLCULO Y DIMENSIONAMIENTO DEL ALIMENTADOR GENERAL PARA EL PROYECTO "${data.projectName.toUpperCase()}". SE APLICA LA REGLA DE ORO Y LA LIMITACIÓN DE CAÍDA DE TENSIÓN CONFORME AL RIC N°03 DE LA SEC.`;
    const objLines = this.doc.splitTextToSize(objText, 170);
    this.doc.text(objLines, 20, 60);

    // 2. PARÁMETROS DE DISEÑO
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(12);
    this.doc.text("2. PARÁMETROS BASE", 20, 80);
    
    autoTable(this.doc, {
      startY: 85,
      head: [["Parámetro", "Valor", "Unidad"]],
      body: [
        ["Destino / Edificio", data.input.tipoEdificio, "-"],
        ["Potencia Total Instalada", data.input.potenciaTotalW.toFixed(2), "W"],
        ["Longitud del Alimentador", data.input.longitudM.toFixed(2), "m"],
        ["Sistema / Fases", data.input.fases === 3 ? "Trifásico (380V)" : "Monofásico (220V)", "-"],
        ["Temperatura Ambiente", data.input.temperaturaAmbC.toString(), "°C"],
      ],
      theme: "grid",
      headStyles: { font: "courier", fillColor: [0, 0, 0], textColor: 255, fontStyle: "bold" },
      styles: { font: "courier", fontSize: 10, cellPadding: 3, lineWidth: 1, lineColor: [0,0,0], textColor: [0,0,0] },
    });

    let y = (this.doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 15;

    // 3. RESULTADOS
    this.doc.setFont("courier", "bold");
    this.doc.text("3. DIMENSIONAMIENTO", 20, y);
    
    autoTable(this.doc, {
      startY: y + 5,
      head: [["Item", "Resultado", "Unidad"]],
      body: [
        ["Factor de Demanda Aplicado", data.result.factorDemanda.toFixed(2), "-"],
        ["Potencia Demandada Real", data.result.potenciaDemandadaW.toFixed(2), "W"],
        ["Corriente de Diseño (Id)", data.result.corrienteA.toFixed(2), "A"],
        ["Ampacidad Corregida del Conductor (Iz)", data.result.izCorregidaA.toFixed(2), "A"],
        ["Capacidad del Disyuntor (In)", data.result.disyuntorAmp.toString(), "A"],
        ["Sección del Conductor Requerida", data.result.seccionMm2.toString(), "mm²"],
        ["Tipo de Conductor", data.result.conductorTipo, "-"],
        ["Caída de Tensión Calculada (ΔV)", data.result.voltageDropPct.toFixed(2), "%"],
      ],
      theme: "grid",
      headStyles: { font: "courier", fillColor: [0, 0, 0], textColor: 255, fontStyle: "bold" },
      styles: { font: "courier", fontSize: 10, cellPadding: 3, lineWidth: 1, lineColor: [0,0,0], textColor: [0,0,0] },
    });

    y = (this.doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 15;

    // 4. CONCLUSIÓN
    this.doc.setFont("courier", "bold");
    this.doc.text("4. CONCLUSIÓN DE CUMPLIMIENTO", 20, y);
    this.doc.setFont("courier", "normal");
    
    if (data.result.warnings.length === 0) {
      this.doc.setTextColor(0, 0, 0); // Solid black
      this.doc.setFont("courier", "bold");
      this.doc.text("CUMPLE NORMATIVA: EL ALIMENTADOR CUMPLE CON LA REGLA DE ORO Y CAÍDA DE TENSIÓN.", 20, y + 10);
    } else {
      this.doc.setTextColor(0, 0, 0); 
      this.doc.setFont("courier", "bold");
      this.doc.text("NO CUMPLE NORMATIVA:", 20, y + 10);
      
      this.doc.setTextColor(0, 0, 0);
      this.doc.setFont("courier", "normal");
      let recY = y + 18;
      data.result.warnings.forEach(w => {
        const lines = this.doc.splitTextToSize(`• ${w}`, 170);
        this.doc.text(lines, 20, recY);
        recY += (lines.length) * 5;
      });
    }
    this.doc.setTextColor(0, 0, 0);

    this.drawFooter();
    return this.doc;
  }

  private drawHeader(data: AlimentadorMemoPayload) {
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(10);
    this.doc.setTextColor(249, 115, 22); // #F97316
    this.doc.text("OBRAPRO /", 20, 20);
    this.doc.setTextColor(0, 0, 0);
    this.doc.text("MEMORIA DE ALIMENTADORES (RIC N°03)", 45, 20);
    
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
      this.doc.text("GENERADO POR OBRAPRO - RIC N°03", 20, 290);
    }
  }
}
