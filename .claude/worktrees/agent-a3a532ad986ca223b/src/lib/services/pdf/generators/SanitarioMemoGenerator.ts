import { BasePdfGenerator } from "./BasePdfGenerator";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { BOMItemV1 } from "@/types/engineering";
import { NetworkAuditResult, SegmentAuditResult } from "@/lib/engines/sanitary";

export interface SanitarioMemoPayload {
  projectId?: string;
  projectName: string;
  clientName: string;
  location: {
    lat: string;
    lng: string;
    address: string;
  };
  auditResult: NetworkAuditResult | null;
  bomData: BOMItemV1[];
  date: string;
}

export class SanitarioMemoGenerator extends BasePdfGenerator<SanitarioMemoPayload> {
  public generate(data: SanitarioMemoPayload): jsPDF {
    const year = new Date().getFullYear();
    const docCode = data.projectId
      ? `PROY-${year}-SAN-${data.projectId.toUpperCase()}`
      : `TOOL-${year}-SAN-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    this.renderCoverPage(docCode, data);
    this.renderIndex();
    this.renderGeographicSection(data);
    this.renderCalculationsSection(data.auditResult);
    this.renderBOMSection(data.bomData);

    return this.doc;
  }

  private renderCoverPage(docCode: string, data: SanitarioMemoPayload) {
    this.doc.setFillColor(15, 23, 42); 
    this.doc.rect(0, 0, 210, 297, "F");

    this.doc.setTextColor(255, 255, 255);
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(24);
    this.doc.text("MEMORIA EXPLICATIVA SANITARIA", 105, 100, { align: "center" });

    this.doc.setFontSize(14);
    this.doc.setTextColor(59, 130, 246); // Blue for Sanitario
    this.doc.text("CUMPLIMIENTO NORMATIVO RIDAA / NCh 1200", 105, 110, { align: "center" });

    this.doc.setTextColor(200, 200, 200);
    this.doc.setFontSize(10);
    this.doc.text(`CÓDIGO DE DOCUMENTO: ${docCode}`, 105, 130, { align: "center" });

    this.doc.setFontSize(12);
    this.doc.setTextColor(255, 255, 255);
    this.doc.text(`Proyecto: ${data.projectName}`, 105, 150, { align: "center" });
    this.doc.text(`Mandante: ${data.clientName}`, 105, 160, { align: "center" });
    this.doc.text(`Fecha de Emisión: ${data.date}`, 105, 170, { align: "center" });

    this.doc.setFontSize(10);
    autoTable(this.doc, {
      startY: 230,
      head: [["Revisión", "Fecha", "Elaboró", "Revisó", "Aprobó"]],
      body: [
        ["A (Emisión Inicial)", data.date, "Sistema Antigravity", "Ing. Proyecto", "Director ObraPro"],
      ],
      theme: "grid",
      headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: "bold" },
      bodyStyles: { fillColor: [30, 41, 59], textColor: 200 },
      margin: { left: 20, right: 20 }
    });
  }

  private renderIndex() {
    this.doc.addPage();
    this.applyStandardHeader("ÍNDICE DEL DOCUMENTO", [59, 130, 246]);

    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(12);
    const indexItems = [
      "1. Memoria Descriptiva .............................................................. 3",
      "2. Antecedentes de Diseño y Entorno ................................................. 4",
      "3. Cálculos Justificativos (RIDAA) .................................................. 5",
      "4. Cubicación y Presupuesto NCh 1156 ................................................ 6"
    ];

    let y = 50;
    indexItems.forEach(item => {
      this.doc.text(item, 20, y);
      y += 10;
    });
  }

  private renderGeographicSection(data: SanitarioMemoPayload) {
    this.doc.addPage();
    this.applyStandardHeader("2. ANTECEDENTES DE DISEÑO Y ENTORNO", [59, 130, 246]);
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(10);
    this.doc.text(`Dirección del Proyecto: ${data.location.address}`, 20, 50);
    this.doc.text(`Coordenadas Geográficas: Latitud ${data.location.lat}, Longitud ${data.location.lng}`, 20, 60);

    this.doc.setDrawColor(200, 200, 200);
    this.doc.setLineDashPattern([2, 2], 0);
    this.doc.rect(20, 75, 170, 80);
    this.doc.text("PLANO DE UBICACIÓN A ESCALA MACRO (INSERTAR)", 105, 115, { align: "center" });

    this.doc.rect(20, 165, 170, 80);
    this.doc.text("PLANO DE EMPLAZAMIENTO A ESCALA MICRO (INSERTAR)", 105, 205, { align: "center" });
    this.doc.setLineDashPattern([], 0);
  }

  private renderCalculationsSection(audit: NetworkAuditResult | null) {
    this.doc.addPage();
    this.applyStandardHeader("3. CÁLCULOS JUSTIFICATIVOS (RIDAA / NCh 1200)", [59, 130, 246]);

    if (!audit || !audit.segmentsAudit) {
      this.doc.text("No hay datos de ingeniería disponibles.", 20, 50);
      return;
    }

    this.doc.setFontSize(10);
    this.doc.text(`Gasto Máximo Probable (QMP): ${audit.maxQmpLmin.toFixed(2)} L/min`, 20, 50);
    this.doc.text(`Medidor Sugerido (MAP): ${audit.medidorSugeridoMm} mm`, 20, 60);

    const tableData: string[][] = audit.segmentsAudit.map((c: SegmentAuditResult) => [
      String(c.segmentId || "N/A"),
      c.isValid ? "CUMPLE" : "NO CUMPLE",
      String(c.velocidadMs.toFixed(2) + " m/s"),
      String(c.diametroComercialMm + " mm")
    ]);

    autoTable(this.doc, {
      startY: 85,
      head: [["ID Nodo", "Estado Normativo", "Velocidad (m/s)", "Diámetro (mm)"]],
      body: tableData,
      theme: "grid",
      headStyles: { fillColor: [15, 23, 42], textColor: 255 }
    });
  }

  private renderBOMSection(bomData: BOMItemV1[]) {
    this.doc.addPage();
    this.applyStandardHeader("4. CUBICACIÓN Y PRESUPUESTO (NCh 1156)", [59, 130, 246]);

    if (!bomData || bomData.length === 0) {
      this.doc.text("No se registraron materiales en esta red.", 20, 50);
      return;
    }

    const tableData: string[][] = bomData.map(item => [
      String(item.code),
      String(item.description),
      String(item.unit),
      String(item.quantity)
    ]);

    autoTable(this.doc, {
      startY: 50,
      head: [["Ítem", "Descripción Técnica", "Unidad", "Cantidad Base"]],
      body: tableData,
      theme: "grid",
      headStyles: { fillColor: [15, 23, 42], textColor: 255 }
    });
  }

  private applyStandardHeader(title: string, color: [number, number, number]) {
    this.doc.setFillColor(color[0], color[1], color[2]);
    this.doc.rect(0, 0, 210, 30, "F");
    this.doc.setTextColor(255, 255, 255);
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(14);
    this.doc.text(title, 20, 20);
    this.doc.setTextColor(0, 0, 0); 
  }
}
