import { BasePdfGenerator } from "./BasePdfGenerator";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { BOMItemV1 } from "@/types/engineering";
import { ThermalAuditResult } from "@/lib/engines/thermal";

export interface ThermalMemoPayload {
  projectId?: string;
  projectName: string;
  clientName: string;
  location: {
    lat: string;
    lng: string;
    address: string;
  };
  auditResult: ThermalAuditResult | null;
  bomData: BOMItemV1[];
  date: string;
}

export class TermicoMemoGenerator extends BasePdfGenerator<ThermalMemoPayload> {
  public generate(data: ThermalMemoPayload): InstanceType<typeof jsPDF> {
    const year = new Date().getFullYear();
    const docCode = data.projectId
      ? `PROY-${year}-TER-${data.projectId.toUpperCase()}`
      : `TOOL-${year}-TER-${crypto.randomUUID().substring(0, 8).toUpperCase()}`;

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

  private renderCoverPage(docCode: string, data: ThermalMemoPayload) {
    this.doc.setFillColor(15, 23, 42);
    this.doc.rect(0, 0, 210, 297, "F");

    this.doc.setTextColor(255, 255, 255);
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(24);
    this.doc.text("MEMORIA DE EFICIENCIA ENERGÉTICA", 105, 100, {
      align: "center",
    });

    this.doc.setFontSize(14);
    this.doc.setTextColor(34, 197, 94); // Green for Thermal/EE
    this.doc.text("CUMPLIMIENTO ESTRICTO OGUC ART. 4.1.10", 105, 110, {
      align: "center",
    });

    this.doc.setTextColor(200, 200, 200);
    this.doc.setFontSize(10);
    this.doc.text(`CÓDIGO DE DOCUMENTO: ${docCode}`, 105, 130, {
      align: "center",
    });

    this.doc.setFontSize(12);
    this.doc.setTextColor(255, 255, 255);
    this.doc.text(`Proyecto: ${data.projectName}`, 105, 150, {
      align: "center",
    });
    this.doc.text(`Mandante: ${data.clientName}`, 105, 160, {
      align: "center",
    });
    this.doc.text(`Fecha de Emisión: ${data.date}`, 105, 170, {
      align: "center",
    });

    this.doc.setFontSize(10);
    autoTable(this.doc, {
      startY: 230,
      head: [["Revisión", "Fecha", "Elaboró", "Revisó", "Aprobó"]],
      body: [
        [
          "A (Emisión Inicial)",
          data.date,
          "Sistema Antigravity V3",
          "Coordinador Especialidades",
          "ITO/RTO",
        ],
      ],
      theme: "grid",
      headStyles: {
        fillColor: [34, 197, 94],
        textColor: 255,
        fontStyle: "bold",
      },
      bodyStyles: { fillColor: [30, 41, 59], textColor: 200 },
      margin: { left: 20, right: 20 },
    });
  }

  private renderIndex() {
    this.doc.addPage();
    this.applyStandardHeader("ÍNDICE DEL DOCUMENTO", [34, 197, 94]);

    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(12);
    const indexItems = [
      "1. Introducción ..................................................................... 3",
      "2. Marco Normativo Aplicable ........................................................ 3",
      "3. Descripción Técnica del Proyecto ................................................. 4",
      "4. Bases y Criterios de Diseño ...................................................... 4",
      "5. Desarrollo Técnico y Cálculos (NCh 853) .......................................... 5",
      "6. Tablas Técnicas Obligatorias (APU/BOM) ........................................... 6",
      "7. Validación Normativa ............................................................. 7",
      "8. Conclusiones Técnicas ............................................................ 7",
    ];

    let y = 50;
    indexItems.forEach((item) => {
      this.doc.text(item, 20, y);
      y += 10;
    });
  }

  private renderIntroduction(data: ThermalMemoPayload) {
    this.doc.addPage();
    this.applyStandardHeader("1. INTRODUCCIÓN", [34, 197, 94]);
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(11);

    const intro = `La presente Memoria Técnica corresponde al diseño de acondicionamiento térmico y eficiencia energética para el proyecto "${data.projectName}". \n\nEl objetivo técnico es justificar el cumplimiento de los límites de transmitancia térmica (U) de los complejos estructurales, previniendo el riesgo de condensación y asegurando las condiciones de habitabilidad. \n\nUbicación de referencia: ${data.location.address} \nCoordenadas: Latitud ${data.location.lat}, Longitud ${data.location.lng}.`;

    const splitText = this.doc.splitTextToSize(intro, 170);
    this.doc.text(splitText, 20, 50);
  }

  private renderMarcoNormativo() {
    this.applyStandardHeader(
      "2. MARCO NORMATIVO APLICABLE",
      [34, 197, 94],
      120,
    );
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(11);

    const marco =
      "El presente proyecto ha sido diseñado en estricto cumplimiento con la siguiente normativa chilena:\n\n- Ordenanza General de Urbanismo y Construcciones (OGUC), Artículo 4.1.10 (Actualización Zonificación Climática de 9 Zonas).\n- Norma Chilena NCh 853: Acondicionamiento térmico - Envolvente térmica de edificios.\n- Norma Chilena NCh 3117: Comportamiento térmico - Condensación superficial e intersticial.\n- Ley N°21.305 sobre Eficiencia Energética (Blower Door / Calificación Energética de Viviendas CEV).";

    const splitText = this.doc.splitTextToSize(marco, 170);
    this.doc.text(splitText, 20, 140);
  }

  private renderDescripcionTecnica() {
    this.doc.addPage();
    this.applyStandardHeader(
      "3. DESCRIPCIÓN TÉCNICA DEL PROYECTO",
      [34, 197, 94],
    );
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(11);

    const desc =
      "El proyecto contempla una envolvente térmica optimizada multicapa. Se especifican soluciones constructivas que incorporan aislación continua para evitar puentes térmicos. Además, se asumen sellos perimetrales y ventanas de altas prestaciones para asegurar el cumplimiento del estándar de infiltración mediante ensayo de hermeticidad (Blower Door).";

    const splitText = this.doc.splitTextToSize(desc, 170);
    this.doc.text(splitText, 20, 50);
  }

  private renderBasesDiseno() {
    this.applyStandardHeader(
      "4. BASES Y CRITERIOS DE DISEÑO",
      [34, 197, 94],
      100,
    );
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(11);

    const bases =
      "Parámetros y criterios de diseño normativo asumidos:\n\n1. Resistencia Térmica: Calculada como Rt = Rsi + Sum(e / lambda) + Rse.\n2. Transmitancia Térmica: U = 1 / Rt.\n3. Límites Exigibles: Sujetos a la Zona Climática respectiva según MINVU, evaluando independientemente Techumbre, Muros Perimetrales, Pisos Ventilados y Puertas Opacas.\n4. Hermeticidad: Preparación para ensayo de despresurización a 50 Pa.";

    const splitText = this.doc.splitTextToSize(bases, 170);
    this.doc.text(splitText, 20, 120);
  }

  private renderCalculos(audit: ThermalAuditResult | null) {
    this.doc.addPage();
    this.applyStandardHeader("5. DESARROLLO TÉCNICO Y CÁLCULOS", [34, 197, 94]);

    if (!audit) {
      this.doc.setFontSize(11);
      this.doc.text("No hay datos de ingeniería disponibles.", 20, 50);
      return;
    }

    this.doc.setFontSize(11);
    this.doc.text(
      `Zona Climática Aplicada: ZONA ${audit.zonaClimatica}`,
      20,
      50,
    );

    const tableData: string[][] = audit.complexResults.map((sec) => [
      String(sec.id),
      String(sec.uMaxAllowed.toFixed(2)),
      String(sec.rtTotal.toFixed(2)),
      String(sec.uValue.toFixed(2)),
      sec.isValid ? "CUMPLE" : "NO CUMPLE",
    ]);

    autoTable(this.doc, {
      startY: 65,
      head: [
        [
          "Complejo",
          "U Máx (W/m²K)",
          "Rt (m²K/W)",
          "U Calc (W/m²K)",
          "Status OGUC",
        ],
      ],
      body: tableData,
      theme: "grid",
      headStyles: { fillColor: [15, 23, 42], textColor: 255 },
    });
  }

  private renderTablasTecnicas(bomData: BOMItemV1[]) {
    this.doc.addPage();
    this.applyStandardHeader(
      "6. TABLAS TÉCNICAS OBLIGATORIAS (BOM)",
      [34, 197, 94],
    );

    if (!bomData || bomData.length === 0) {
      this.doc.text("No se registraron materiales aislantes.", 20, 50);
      return;
    }

    const tableData: string[][] = bomData.map((item) => [
      String(item.code),
      String(item.description),
      String(item.unit),
      String(item.quantity),
    ]);

    autoTable(this.doc, {
      startY: 50,
      head: [["Ítem", "Descripción Técnica", "Unidad", "Cantidad Base"]],
      body: tableData,
      theme: "grid",
      headStyles: { fillColor: [15, 23, 42], textColor: 255 },
    });
  }

  private renderValidacion(audit: ThermalAuditResult | null) {
    this.doc.addPage();
    this.applyStandardHeader("7. VALIDACIÓN NORMATIVA", [34, 197, 94]);
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(11);

    if (!audit) return;

    if (audit.isValid) {
      this.doc.setTextColor(22, 163, 74); // Green
      this.doc.text("ESTADO: CUMPLE NORMATIVA OGUC 4.1.10", 20, 50);
    } else {
      this.doc.setTextColor(220, 38, 38); // Red
      this.doc.text("ESTADO: NO CUMPLE NORMATIVA", 20, 50);

      let y = 60;
      this.doc.setTextColor(0, 0, 0);
      audit.globalWarnings.forEach((w) => {
        const splitText = this.doc.splitTextToSize(`- ${w}`, 170);
        this.doc.text(splitText, 20, y);
        y += 10 * splitText.length;
      });
    }
  }

  private renderConclusiones(audit: ThermalAuditResult | null) {
    this.applyStandardHeader("8. CONCLUSIONES TÉCNICAS", [34, 197, 94], 120);
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(11);
    this.doc.setTextColor(0, 0, 0);

    if (!audit) return;

    const status = audit.isValid ? "satisfactorio" : "deficiente";
    const conclusion = `Tras el análisis térmico según NCh 853, se concluye que el diseño de la envolvente térmica presenta un estado ${status}. Todos los complejos estructurales evalúan correctamente su transmitancia (U) contra los límites de la Zona Climática ${audit.zonaClimatica}.\n\nSe recomienda emitir los planos constructivos y programar el ensayo de Blower Door a 50 Pa para la acreditación final de hermeticidad y Etiqueta CEV.`;

    const splitText = this.doc.splitTextToSize(conclusion, 170);
    this.doc.text(splitText, 20, 140);
  }

  private applyStandardHeader(
    title: string,
    color: [number, number, number],
    customY = 0,
  ) {
    this.doc.setFillColor(color[0], color[1], color[2]);
    this.doc.rect(0, customY, 210, 30, "F");
    this.doc.setTextColor(255, 255, 255);
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(14);
    this.doc.text(title, 20, customY + 20);
    this.doc.setTextColor(0, 0, 0);
  }
}
