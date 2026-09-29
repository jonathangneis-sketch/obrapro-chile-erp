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
  public generate(data: ThermalMemoPayload): jsPDF {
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
    // Shadow box (brutalist)
    this.doc.setFillColor(17, 24, 39);
    this.doc.rect(22, 32, 170, 140, "F");
    // White main box
    this.doc.setFillColor(255, 255, 255);
    this.doc.rect(18, 28, 170, 140, "F");
    this.doc.setDrawColor(0, 0, 0);
    this.doc.setLineWidth(1);
    this.doc.rect(18, 28, 170, 140, "S");

    // OBRAPRO / prefix
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(10);
    this.doc.setTextColor(249, 115, 22);
    this.doc.text("OBRAPRO /", 105, 50, { align: "center" });

    this.doc.setTextColor(0, 0, 0);
    this.doc.setFontSize(20);
    this.doc.text("MEMORIA DE EFICIENCIA ENERGÉTICA", 105, 65, {
      align: "center",
    });

    this.doc.setFontSize(11);
    this.doc.text("CUMPLIMIENTO ESTRICTO OGUC ART. 4.1.10", 105, 78, {
      align: "center",
    });

    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(9);
    this.doc.setTextColor(80, 80, 80);
    this.doc.text(`CÓDIGO DE DOCUMENTO: ${docCode}`, 105, 95, {
      align: "center",
    });

    this.doc.setFontSize(10);
    this.doc.setTextColor(0, 0, 0);
    this.doc.text(`PROYECTO: ${data.projectName.toUpperCase()}`, 105, 115, {
      align: "center",
    });
    this.doc.text(`MANDANTE: ${data.clientName.toUpperCase()}`, 105, 125, {
      align: "center",
    });
    this.doc.text(`FECHA DE EMISIÓN: ${data.date.toUpperCase()}`, 105, 135, {
      align: "center",
    });

    autoTable(this.doc, {
      startY: 200,
      head: [["REVISIÓN", "FECHA", "ELABORÓ", "REVISÓ", "APROBÓ"]],
      body: [
        [
          "A (EMISIÓN INICIAL)",
          data.date,
          "OBRAPRO CHILE",
          "COORDINADOR ESPECIALIDADES",
          "ITO/RTO",
        ],
      ],
      theme: "grid",
      styles: { font: "courier", fontSize: 8, cellPadding: 3, lineWidth: 0.5, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
      headStyles: {
        fillColor: [0, 0, 0],
        textColor: 255,
        fontStyle: "bold",
      },
      margin: { left: 20, right: 20 },
    });
  }

  private renderIndex() {
    this.doc.addPage();
    this.applyStandardHeader("ÍNDICE DEL DOCUMENTO");

    this.doc.setFont("courier", "normal");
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
    this.applyStandardHeader("1. INTRODUCCIÓN");
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(11);

    const intro = `LA PRESENTE MEMORIA TÉCNICA CORRESPONDE AL DISEÑO DE ACONDICIONAMIENTO TÉRMICO Y EFICIENCIA ENERGÉTICA PARA EL PROYECTO "${data.projectName.toUpperCase()}". \n\nEL OBJETIVO TÉCNICO ES JUSTIFICAR EL CUMPLIMIENTO DE LOS LÍMITES DE TRANSMITANCIA TÉRMICA (U) DE LOS COMPLEJOS ESTRUCTURALES, PREVINIENDO EL RIESGO DE CONDENSACIÓN Y ASEGURANDO LAS CONDICIONES DE HABITABILIDAD. \n\nUBICACIÓN DE REFERENCIA: ${data.location.address.toUpperCase()} \nCOORDENADAS: LATITUD ${data.location.lat}, LONGITUD ${data.location.lng}.`;

    const splitText = this.doc.splitTextToSize(intro, 170);
    this.doc.text(splitText, 20, 50);
  }

  private renderMarcoNormativo() {
    this.applyStandardHeader(
      "2. MARCO NORMATIVO APLICABLE",
      120,
    );
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(11);

    const marco =
      "EL PRESENTE PROYECTO HA SIDO DISEÑADO EN ESTRICTO CUMPLIMIENTO CON LA SIGUIENTE NORMATIVA CHILENA:\n\n- ORDENANZA GENERAL DE URBANISMO Y CONSTRUCCIONES (OGUC), ARTÍCULO 4.1.10 (ACTUALIZACIÓN ZONIFICACIÓN CLIMÁTICA DE 9 ZONAS).\n- NORMA CHILENA NCH 853: ACONDICIONAMIENTO TÉRMICO - ENVOLVENTE TÉRMICA DE EDIFICIOS.\n- NORMA CHILENA NCH 3117: COMPORTAMIENTO TÉRMICO - CONDENSACIÓN SUPERFICIAL E INTERSTICIAL.\n- LEY N°21.305 SOBRE EFICIENCIA ENERGÉTICA (BLOWER DOOR / CALIFICACIÓN ENERGÉTICA DE VIVIENDAS CEV).";

    const splitText = this.doc.splitTextToSize(marco, 170);
    this.doc.text(splitText, 20, 140);
  }

  private renderDescripcionTecnica() {
    this.doc.addPage();
    this.applyStandardHeader(
      "3. DESCRIPCIÓN TÉCNICA DEL PROYECTO",
    );
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(11);

    const desc =
      "EL PROYECTO CONTEMPLA UNA ENVOLVENTE TÉRMICA OPTIMIZADA MULTICAPA. SE ESPECIFICAN SOLUCIONES CONSTRUCTIVAS QUE INCORPORAN AISLACIÓN CONTINUA PARA EVITAR PUENTES TÉRMICOS. ADEMÁS, SE ASUMEN SELLOS PERIMETRALES Y VENTANAS DE ALTAS PRESTACIONES PARA ASEGURAR EL CUMPLIMIENTO DEL ESTÁNDAR DE INFILTRACIÓN MEDIANTE ENSAYO DE HERMETICIDAD (BLOWER DOOR).";

    const splitText = this.doc.splitTextToSize(desc, 170);
    this.doc.text(splitText, 20, 50);
  }

  private renderBasesDiseno() {
    this.applyStandardHeader(
      "4. BASES Y CRITERIOS DE DISEÑO",
      100,
    );
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(11);

    const bases =
      "PARÁMETROS Y CRITERIOS DE DISEÑO NORMATIVO ASUMIDOS:\n\n1. RESISTENCIA TÉRMICA: CALCULADA COMO RT = RSI + SUM(E / LAMBDA) + RSE.\n2. TRANSMITANCIA TÉRMICA: U = 1 / RT.\n3. LÍMITES EXIGIBLES: SUJETOS A LA ZONA CLIMÁTICA RESPECTIVA SEGÚN MINVU, EVALUANDO INDEPENDIENTEMENTE TECHUMBRE, MUROS PERIMETRALES, PISOS VENTILADOS Y PUERTAS OPACAS.\n4. HERMETICIDAD: PREPARACIÓN PARA ENSAYO DE DESPRESURIZACIÓN A 50 PA.";

    const splitText = this.doc.splitTextToSize(bases, 170);
    this.doc.text(splitText, 20, 120);
  }

  private renderCalculos(audit: ThermalAuditResult | null) {
    this.doc.addPage();
    this.applyStandardHeader("5. DESARROLLO TÉCNICO Y CÁLCULOS");

    if (!audit) {
      this.doc.setFont("courier", "normal");
      this.doc.setFontSize(11);
      this.doc.text("NO HAY DATOS DE INGENIERÍA DISPONIBLES.", 20, 50);
      return;
    }

    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(11);
    this.doc.text(
      `ZONA CLIMÁTICA APLICADA: ZONA ${audit.zonaClimatica}`,
      20,
      50,
    );

    const tableData: string[][] = audit.complexResults.map((sec) => [
      String(sec.id).toUpperCase(),
      String(sec.uMaxAllowed.toFixed(2)),
      String(sec.rtTotal.toFixed(2)),
      String(sec.uValue.toFixed(2)),
      sec.isValid ? "CUMPLE" : "NO CUMPLE",
    ]);

    autoTable(this.doc, {
      startY: 65,
      head: [
        [
          "COMPLEJO",
          "U MÁX (W/M²K)",
          "RT (M²K/W)",
          "U CALC (W/M²K)",
          "STATUS OGUC",
        ],
      ],
      body: tableData,
      theme: "grid",
      styles: { font: "courier", fontSize: 8, cellPadding: 3, lineWidth: 0.5, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
      headStyles: { fillColor: [0, 0, 0], textColor: 255, fontStyle: "bold" },
    });
  }

  private renderTablasTecnicas(bomData: BOMItemV1[]) {
    this.doc.addPage();
    this.applyStandardHeader(
      "6. TABLAS TÉCNICAS OBLIGATORIAS (BOM)",
    );

    if (!bomData || bomData.length === 0) {
      this.doc.setFont("courier", "italic");
      this.doc.setFontSize(9);
      this.doc.text("NO SE REGISTRARON MATERIALES AISLANTES.", 20, 50);
      return;
    }

    const tableData: string[][] = bomData.map((item) => [
      String(item.code).toUpperCase(),
      String(item.description).toUpperCase(),
      String(item.unit).toUpperCase(),
      String(item.quantity),
    ]);

    autoTable(this.doc, {
      startY: 50,
      head: [["ÍTEM", "DESCRIPCIÓN TÉCNICA", "UNIDAD", "CANTIDAD BASE"]],
      body: tableData,
      theme: "grid",
      styles: { font: "courier", fontSize: 8, cellPadding: 3, lineWidth: 0.5, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
      headStyles: { fillColor: [0, 0, 0], textColor: 255, fontStyle: "bold" },
    });
  }

  private renderValidacion(audit: ThermalAuditResult | null) {
    this.doc.addPage();
    this.applyStandardHeader("7. VALIDACIÓN NORMATIVA");
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(11);

    if (!audit) return;

    if (audit.isValid) {
      this.doc.setFont("courier", "bold");
      this.doc.setTextColor(22, 163, 74);
      this.doc.text("ESTADO: CUMPLE NORMATIVA OGUC 4.1.10", 20, 50);
    } else {
      this.doc.setFont("courier", "bold");
      this.doc.setTextColor(220, 38, 38);
      this.doc.text("ESTADO: NO CUMPLE NORMATIVA", 20, 50);

      let y = 60;
      this.doc.setFont("courier", "normal");
      this.doc.setTextColor(0, 0, 0);
      audit.globalWarnings.forEach((w) => {
        const splitText = this.doc.splitTextToSize(`- ${w.toUpperCase()}`, 170);
        this.doc.text(splitText, 20, y);
        y += 10 * splitText.length;
      });
    }
  }

  private renderConclusiones(audit: ThermalAuditResult | null) {
    this.applyStandardHeader("8. CONCLUSIONES TÉCNICAS", 120);
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(11);
    this.doc.setTextColor(0, 0, 0);

    if (!audit) return;

    const status = audit.isValid ? "SATISFACTORIO" : "DEFICIENTE";
    const conclusion = `TRAS EL ANÁLISIS TÉRMICO SEGÚN NCH 853, SE CONCLUYE QUE EL DISEÑO DE LA ENVOLVENTE TÉRMICA PRESENTA UN ESTADO ${status}. TODOS LOS COMPLEJOS ESTRUCTURALES EVALÚAN CORRECTAMENTE SU TRANSMITANCIA (U) CONTRA LOS LÍMITES DE LA ZONA CLIMÁTICA ${audit.zonaClimatica}.\n\nSE RECOMIENDA EMITIR LOS PLANOS CONSTRUCTIVOS Y PROGRAMAR EL ENSAYO DE BLOWER DOOR A 50 PA PARA LA ACREDITACIÓN FINAL DE HERMETICIDAD Y ETIQUETA CEV.`;

    const splitText = this.doc.splitTextToSize(conclusion, 170);
    this.doc.text(splitText, 20, 140);
  }

  private applyStandardHeader(
    title: string,
    customY = 0,
  ) {
    const y = customY > 0 ? customY : 0;
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(10);
    this.doc.setTextColor(249, 115, 22); // #F97316
    this.doc.text("OBRAPRO /", 20, y + 20);
    this.doc.setTextColor(0, 0, 0);
    this.doc.text(title.toUpperCase(), 45, y + 20);
    this.doc.setDrawColor(0, 0, 0);
    this.doc.setLineWidth(1);
    this.doc.line(20, y + 28, 190, y + 28);
  }
}
