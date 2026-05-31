import { BasePdfGenerator } from "./BasePdfGenerator";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { BOMItemV1 } from "@/types/engineering";
import { GasAuditResult } from "@/lib/engines/gas";

export interface GasMemoPayload {
  projectId?: string;
  projectName: string;
  clientName: string;
  location: {
    lat: string;
    lng: string;
    address: string;
  };
  auditResult: GasAuditResult | null;
  bomData: BOMItemV1[];
  date: string;
}

export class GasMemoGenerator extends BasePdfGenerator<GasMemoPayload> {
  public generate(data: GasMemoPayload): jsPDF {
    const year = new Date().getFullYear();
    const docCode = data.projectId
      ? `PROY-${year}-GAS-${data.projectId.toUpperCase()}`
      : `TOOL-${year}-GAS-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    this.renderCoverPage(docCode, data);
    this.renderIndex();
    this.renderIntroduction(data);
    this.renderMarcoNormativo();
    this.renderDescripcionTecnica();
    this.renderBasesDiseno();
    this.renderCalculos(data.auditResult);
    this.renderTablasTecnicas(data.bomData);
    this.renderValidacion(data.auditResult);
    this.renderConclusiones(data.auditResult);

    return this.doc;
  }

  private renderCoverPage(docCode: string, data: GasMemoPayload) {
    this.doc.setFillColor(15, 23, 42); 
    this.doc.rect(0, 0, 210, 297, "F");

    this.doc.setTextColor(255, 255, 255);
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(24);
    this.doc.text("MEMORIA TÉCNICA DE GAS", 105, 100, { align: "center" });

    this.doc.setFontSize(14);
    this.doc.setTextColor(249, 115, 22); // Orange for Gas
    this.doc.text("CUMPLIMIENTO ESTRICTO DS N°66/2007 SEC", 105, 110, { align: "center" });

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
        ["A (Emisión Inicial)", data.date, "Sistema Antigravity V3", "Coordinador Especialidades", "ITO/RTO"],
      ],
      theme: "grid",
      headStyles: { fillColor: [249, 115, 22], textColor: 255, fontStyle: "bold" },
      bodyStyles: { fillColor: [30, 41, 59], textColor: 200 },
      margin: { left: 20, right: 20 }
    });
  }

  private renderIndex() {
    this.doc.addPage();
    this.applyStandardHeader("ÍNDICE DEL DOCUMENTO", [249, 115, 22]);

    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(12);
    const indexItems = [
      "1. Introducción ..................................................................... 3",
      "2. Marco Normativo Aplicable ........................................................ 3",
      "3. Descripción Técnica del Proyecto ................................................. 4",
      "4. Bases y Criterios de Diseño ...................................................... 4",
      "5. Desarrollo Técnico y Cálculos (Renouard) ......................................... 5",
      "6. Tablas Técnicas Obligatorias (APU/BOM) ........................................... 6",
      "7. Validación Normativa ............................................................. 7",
      "8. Conclusiones Técnicas ............................................................ 7"
    ];

    let y = 50;
    indexItems.forEach(item => {
      this.doc.text(item, 20, y);
      y += 10;
    });
  }

  private renderIntroduction(data: GasMemoPayload) {
    this.doc.addPage();
    this.applyStandardHeader("1. INTRODUCCIÓN", [249, 115, 22]);
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(11);
    
    const intro = `La presente Memoria Técnica corresponde al diseño de las instalaciones de consumo de gas en baja presión para el proyecto "${data.projectName}". \n\nEl objetivo técnico es justificar el dimensionamiento de las redes, garantizando la seguridad, hermeticidad y correcto suministro de caudal hacia los artefactos de consumo. \n\nUbicación de referencia: ${data.location.address} \nCoordenadas: Latitud ${data.location.lat}, Longitud ${data.location.lng}.`;
    
    const splitText = this.doc.splitTextToSize(intro, 170);
    this.doc.text(splitText, 20, 50);
  }

  private renderMarcoNormativo() {
    this.applyStandardHeader("2. MARCO NORMATIVO APLICABLE", [249, 115, 22], 120);
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(11);
    
    const marco = "El presente proyecto ha sido diseñado en estricto cumplimiento con la siguiente normativa chilena:\n\n- Decreto Supremo N°66/2007 (Ministerio de Economía, Fomento y Reconstrucción): Reglamento de Instalaciones Interiores y Medidores de Gas.\n- Resoluciones Exentas y Oficios Circulares de la Superintendencia de Electricidad y Combustibles (SEC) relativos a gas combustible.";
    
    const splitText = this.doc.splitTextToSize(marco, 170);
    this.doc.text(splitText, 20, 140);
  }

  private renderDescripcionTecnica() {
    this.doc.addPage();
    this.applyStandardHeader("3. DESCRIPCIÓN TÉCNICA DEL PROYECTO", [249, 115, 22]);
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(11);
    
    const desc = "El proyecto contempla la implementación de redes de suministro de gas en tuberías de Cobre Tipo L / Acero (según especificación final) unidas mediante soldadura fuerte o uniones mecánicas certificadas. La distribución se ejecuta en régimen de Baja Presión desde el regulador o medidor hasta los artefactos finales (cocina, calefón, caldera).";
    
    const splitText = this.doc.splitTextToSize(desc, 170);
    this.doc.text(splitText, 20, 50);
  }

  private renderBasesDiseno() {
    this.applyStandardHeader("4. BASES Y CRITERIOS DE DISEÑO", [249, 115, 22], 100);
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(11);
    
    const bases = "Parámetros y criterios de diseño normativo asumidos:\n\n1. Modelo de Cálculo Hidráulico: Se aplica la Ecuación de Renouard para baja presión (P <= 50 mbar) que relaciona caudal, diámetro y longitud equivalente.\n2. Límite de Pérdida de Carga: La caída de presión entre el punto de abastecimiento y el artefacto más desfavorable no debe superar el 10% de la presión nominal de servicio.\n3. Densidad Relativa del Gas: Determina la altura mínima permitida de la instalación (prohibición de recintos subterráneos para GLP).";
    
    const splitText = this.doc.splitTextToSize(bases, 170);
    this.doc.text(splitText, 20, 120);
  }

  private renderCalculos(audit: GasAuditResult | null) {
    this.doc.addPage();
    this.applyStandardHeader("5. DESARROLLO TÉCNICO Y CÁLCULOS", [249, 115, 22]);

    if (!audit) {
      this.doc.setFontSize(11);
      this.doc.text("No hay datos de ingeniería disponibles.", 20, 50);
      return;
    }

    this.doc.setFontSize(11);
    this.doc.text(`Fluido: ${audit.gasType} (Presión Nominal: ${audit.nominalPressureMbar} mbar)`, 20, 50);
    this.doc.text(`Pérdida Máxima Admisible: ${audit.maxAllowedDropMbar.toFixed(2)} mbar`, 20, 60);
    this.doc.text(`Pérdida de Carga Total Calculada: ${audit.totalPressureDropMbar.toFixed(2)} mbar`, 20, 70);

    const tableData: string[][] = audit.sections.map(sec => [
      String(sec.id),
      String(sec.totalLengthMeters.toFixed(1)),
      String(sec.equivalentLengthMeters.toFixed(1)),
      String(sec.pressureDropMbar.toFixed(3)),
      sec.isValid ? "OK" : "RECHAZADO"
    ]);

    autoTable(this.doc, {
      startY: 85,
      head: [["ID Tramo", "L. Total (m)", "L. Equiv (m)", "Caída P. (mbar)", "Status"]],
      body: tableData,
      theme: "grid",
      headStyles: { fillColor: [15, 23, 42], textColor: 255 }
    });
  }

  private renderTablasTecnicas(bomData: BOMItemV1[]) {
    this.doc.addPage();
    this.applyStandardHeader("6. TABLAS TÉCNICAS OBLIGATORIAS (BOM)", [249, 115, 22]);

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

  private renderValidacion(audit: GasAuditResult | null) {
    this.doc.addPage();
    this.applyStandardHeader("7. VALIDACIÓN NORMATIVA", [249, 115, 22]);
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(11);
    
    if (!audit) return;

    if (audit.isValid) {
      this.doc.setTextColor(22, 163, 74); // Green
      this.doc.text("ESTADO: CUMPLE NORMATIVA DS N°66/2007", 20, 50);
    } else {
      this.doc.setTextColor(220, 38, 38); // Red
      this.doc.text("ESTADO: NO CUMPLE NORMATIVA", 20, 50);
      
      let y = 60;
      this.doc.setTextColor(0, 0, 0);
      audit.globalWarnings.forEach(w => {
        const splitText = this.doc.splitTextToSize(`- ${w}`, 170);
        this.doc.text(splitText, 20, y);
        y += 10 * splitText.length;
      });
    }
  }

  private renderConclusiones(audit: GasAuditResult | null) {
    this.applyStandardHeader("8. CONCLUSIONES TÉCNICAS", [249, 115, 22], 120);
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(11);
    this.doc.setTextColor(0, 0, 0);
    
    if (!audit) return;
    
    const status = audit.isValid ? "satisfactorio" : "deficiente";
    const conclusion = `Tras el análisis hidráulico y normativo, se concluye que el diseño de las redes de gas presenta un estado ${status}. La caída de presión total del sistema es de ${audit.totalPressureDropMbar.toFixed(2)} mbar frente a un límite de ${audit.maxAllowedDropMbar.toFixed(2)} mbar.\n\nSe recomienda continuar con la coordinación BIM y emitir los planos As-Built para el ingreso del expediente TC6 a la SEC.`;
    
    const splitText = this.doc.splitTextToSize(conclusion, 170);
    this.doc.text(splitText, 20, 140);
  }

  private applyStandardHeader(title: string, color: [number, number, number], customY = 0) {
    this.doc.setFillColor(color[0], color[1], color[2]);
    this.doc.rect(0, customY, 210, 30, "F");
    this.doc.setTextColor(255, 255, 255);
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(14);
    this.doc.text(title, 20, customY + 20);
    this.doc.setTextColor(0, 0, 0); 
  }
}
