import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { Presupuesto } from "@/types/presupuestos";

/**
 * SERVICIO DE EXPORTACIÓN — ObraPro Chile
 * Memorias técnicas, presupuestos y memoria explicativa SEC (RIC N°1-19).
 * Paleta institucional: Azul Blueprint #1E3A5F (30,58,95) · Acento #2D6BE4 (45,107,228)
 */

// ── Entrada para la Memoria Explicativa SEC (TE1) ──────────────────────────────
export interface MemoriaSECInput {
  proyecto: {
    nombre: string;
    ubicacion?: string;
    propietario?: string;
    proyectista?: string;
  };
  empalme: { tipo: string; tension: string; potenciaContratadaKW?: number };
  demanda: {
    potenciaInstaladaKW: number;
    potenciaDemandadaKW: number;
    corrienteDisenoA: number;
    fp: number;
  };
  alimentador: {
    seccion: string;
    caidaPct: number;
    kt: number;
    ka: number;
    tempServicioC?: number;
  };
  protecciones: {
    disyuntorGeneralA: number;
    polos: string;
    diferencialmA?: number;
  };
  tierra?: {
    resistenciaOhm?: number | null;
    electrodo?: string;
    conductorMm2?: number;
  };
  balance: { L1kW: number; L2kW: number; L3kW: number; desbalancePct: number };
  circuitos: Array<{
    numero: number;
    nombre: string;
    potenciaW: number;
    corrienteA: number;
    seccion: string;
    disyuntorA: number;
    caidaPct: number;
    cumple: boolean;
  }>;
  ducto?: { dn: number; ocupacionPct: number };
  cumpleGlobal: boolean;
}

export const PDFService = {
  /**
   * Generates a professional technical memory PDF with Institutional Light Standard
   */
  async generateTechnicalMemoPDF(
    data: {
      titulo?: string;
      resumenEjecutivo?: string;
      memo?: string;
      datosTecnicos?: Record<string, string | number>;
      parameters?: (string | number)[][];
      integrityHash?: string;
    },
    projectTitle: string,
  ) {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header Institucional (Navy Blue)
    doc.setFillColor(0, 32, 96); // Institucional Navy
    doc.rect(0, 0, pageWidth, 45, "F");

    // Borde de acento Rojo
    doc.setFillColor(225, 29, 72); // Institucional Red
    doc.rect(0, 43, pageWidth, 2, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text(data.titulo || "MEMORIA TÉCNICA EXPLICATIVA", 20, 22);

    doc.setTextColor(200, 200, 200);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text(`PROYECTO: ${projectTitle.toUpperCase()}`, 20, 32);
    doc.text(
      `CÓDIGO DE AUDITORÍA: OP-SEC-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`,
      20,
      37,
    );

    doc.text(`FECHA: ${new Date().toLocaleDateString()}`, pageWidth - 60, 37);

    // Marca de Agua de Seguridad
    doc.setTextColor(200, 200, 200);
    doc.setFontSize(60);
    doc.saveGraphicsState();
    doc.setGState(
      new (
        doc as unknown as {
          GState: new (options: { opacity: number }) => unknown;
        }
      ).GState({ opacity: 0.05 }),
    );
    doc.text("DOCUMENTO OFICIAL", 40, 150, { angle: 45 });
    doc.restoreGraphicsState();

    // Body
    doc.setTextColor(0, 32, 96);
    doc.setFontSize(14);
    doc.text("1. RESUMEN EJECUTIVO DE INGENIERÍA", 20, 60);

    doc.setTextColor(60, 60, 60);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    const resumen =
      data.resumenEjecutivo || data.memo || "Sin resumen ejecutivo.";
    const splitMemo = doc.splitTextToSize(resumen, pageWidth - 40);
    doc.text(splitMemo, 20, 70);

    let y = 70 + splitMemo.length * 5 + 15;

    // Tabla de Cálculos Determinísticos
    doc.setTextColor(0, 32, 96);
    doc.setFontSize(14);
    // Título corregido 07-ago-2026: decía "...Y VALIDACIÓN RIC/OGUC", pero
    // esta tabla no valida contra RIC ni OGUC — sólo lista los parámetros
    // ingresados. La validación normativa real la hacen los motores de
    // especialidad, no este generador genérico.
    doc.text("2. PARÁMETROS TÉCNICOS DEL CÁLCULO", 20, y);
    y += 8;

    /**
     * ⚠ CORREGIDO 07-ago-2026 — la última columna escribía el literal
     * "NORMATIVA VIGENTE" en TODAS las filas, sin comprobar absolutamente
     * nada. No era el resultado de una validación: era una constante de
     * string, en un documento que lleva marca de agua "DOCUMENTO OFICIAL"
     * y un código de auditoría, y que el proyectista presenta ante DOM o SEC.
     *
     * Un sello de conformidad fabricado en un documento oficial es
     * exactamente el mismo riesgo que este archivo ya evita más abajo con el
     * hash de integridad ("Nunca imprimir un hash inventado"). Aquí se aplica
     * el mismo criterio: si no hay una validación real que respalde la celda,
     * se declara que el dato no fue verificado por el sistema.
     */
    const body = data.datosTecnicos
      ? Object.entries(data.datosTecnicos).map(([key, val]) => [
          key.toUpperCase(),
          val,
          "-",
          "No verificado por el sistema",
        ])
      : data.parameters || [];

    autoTable(doc, {
      startY: y,
      head: [
        [
          "Parámetro Auditoría",
          "Valor Obtenido",
          "Unidad",
          "Validación Normativa",
        ],
      ],
      body: body,
      theme: "grid",
      headStyles: { fillColor: [0, 32, 96], textColor: [255, 255, 255] },
      styles: { fontSize: 8, cellPadding: 3 },
      margin: { left: 20, right: 20 },
    });

    y =
      (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
        .finalY + 15;

    // Hash de Integridad — solo si el llamador entrega un hash REAL.
    // Nunca imprimir un hash inventado: este PDF se presenta como documento
    // oficial y un sello de integridad falso es un riesgo legal.
    doc.setFillColor(245, 245, 245);
    doc.rect(20, y, pageWidth - 40, 15, "F");
    doc.setFontSize(7);
    doc.setTextColor(100, 100, 100);
    doc.setFont("courier", "normal");
    if (data.integrityHash) {
      doc.text(`HASH DE INTEGRIDAD DETERMINISTA (SHA-256):`, 25, y + 6);
      doc.text(`${data.integrityHash}`, 25, y + 11);
    } else {
      doc.text(
        `DOCUMENTO SIN SELLO DE INTEGRIDAD — generado sin hash de verificación.`,
        25,
        y + 6,
      );
      doc.text(
        `La validez de los valores debe verificarse contra la memoria de cálculo original.`,
        25,
        y + 11,
      );
    }

    // Footer en TODAS las páginas (autoTable puede haber creado varias)
    const footerY = 285;
    const totalPages = doc.getNumberOfPages();
    for (let page = 1; page <= totalPages; page++) {
      doc.setPage(page);
      doc.setFontSize(7);
      doc.setTextColor(150, 150, 150);
      doc.text(
        "Documento generado por ObraPro Chile v1.0 — Plataforma de Ingeniería.",
        20,
        footerY,
      );
      doc.text(`Página ${page} de ${totalPages}`, pageWidth - 40, footerY);
    }

    // En lugar de forzar descarga, abrimos el PDF en una nueva pestaña
    // para permitir visualización, ajustes de impresión (tamaño hoja), etc.
    window.open(doc.output("bloburl"), "_blank");
  },

  /**
   * Generates a High-End Budget PDF with Institutional Aesthetic
   */
  async generateBudgetPDF(presupuesto: Presupuesto, title: string) {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header
    doc.setFillColor(0, 32, 96);
    doc.rect(0, 0, pageWidth, 45, "F");
    doc.setFillColor(225, 29, 72);
    doc.rect(0, 43, pageWidth, 2, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("PRESUPUESTO TÉCNICO DE OBRA", 20, 22);

    doc.setTextColor(200, 200, 200);
    doc.setFontSize(9);
    doc.text(`PROYECTO: ${title.toUpperCase()}`, 20, 32);
    doc.text(`FECHA: ${new Date().toLocaleDateString()}`, pageWidth - 60, 32);

    // Items Table
    autoTable(doc, {
      startY: 55,
      head: [
        ["Item", "Descripción Técnica", "Und", "Cant", "P. Unitario", "Total"],
      ],
      body: presupuesto.items.map((i) => [
        i.item || "-",
        i.descripcion,
        i.unidad,
        i.cantidad.toLocaleString("es-CL"),
        `$${Math.round(i.precioUnitario).toLocaleString("es-CL")}`,
        `$${Math.round(i.total).toLocaleString("es-CL")}`,
      ]),
      theme: "striped",
      headStyles: { fillColor: [0, 32, 96], textColor: [255, 255, 255] },
      styles: { fontSize: 8 },
      columnStyles: {
        3: { halign: "right" },
        4: { halign: "right" },
        5: { halign: "right", fontStyle: "bold" },
      },
      margin: { left: 20, right: 20 },
    });

    const y =
      (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
        .finalY + 10;

    // Totals — desglose completo del cierre financiero NCh1156.
    // ⚠ FIX (jul-2026): antes el PDF solo mostraba Subtotal Neto → IVA → Total,
    // ocultando Costo Directo, Gastos Generales, Imprevistos y Utilidad. Una
    // propuesta de licitación DEBE exhibir ese desglose (estructura NCh1156);
    // los montos ya existían en presupuesto.totales, solo faltaba imprimirlos.
    const t = presupuesto.totales;
    const p = presupuesto.porcentajes;
    const clp = (n: number) => `$${Math.round(n).toLocaleString("es-CL")}`;
    const totalsData = [
      ["COSTO DIRECTO", clp(t.costoDirecto)],
      [`GASTOS GENERALES (${p.gastosGenerales}%)`, clp(t.montoGastosGenerales)],
      [`IMPREVISTOS (${p.imprevistos}%)`, clp(t.montoImprevistos)],
      [`UTILIDAD (${p.utilidad}%)`, clp(t.montoUtilidad)],
      ["SUBTOTAL NETO", clp(t.totalNeto)],
      [`IVA (${p.iva}%)`, clp(t.montoIva)],
      ["TOTAL", clp(t.totalBruto)],
    ];

    autoTable(doc, {
      startY: y,
      body: totalsData,
      theme: "plain",
      styles: { fontSize: 9, cellPadding: 1 },
      columnStyles: {
        0: { fontStyle: "bold", halign: "right", cellWidth: 140 },
        1: { halign: "right", fontStyle: "bold", textColor: [225, 29, 72] },
      },
      margin: { left: 20, right: 20 },
    });

    // Footer paginado en todas las páginas (presupuestos largos crean varias)
    const footerY = 285;
    const totalPages = doc.getNumberOfPages();
    for (let page = 1; page <= totalPages; page++) {
      doc.setPage(page);
      doc.setFontSize(7);
      doc.setTextColor(150, 150, 150);
      doc.text(
        "Documento generado por ObraPro Chile v1.0 — Plataforma de Ingeniería.",
        20,
        footerY,
      );
      doc.text(`Página ${page} de ${totalPages}`, pageWidth - 40, footerY);
    }

    // En lugar de forzar descarga, abrimos el PDF en una nueva pestaña
    // para permitir visualización, ajustes de impresión (tamaño hoja), etc.
    window.open(doc.output("bloburl"), "_blank");
  },

  /**
   * Generates a detailed Unit Price Analysis (APU) PDF
   */
  async generateApuPDF(apu: any, proyectoNombre: string) {
    const docApu = new jsPDF("portrait", "pt", "letter");
    const pageWidth = docApu.internal.pageSize.getWidth();
    const pageHeight = docApu.internal.pageSize.getHeight();
    const margin = 30;

    // Colores corporativos (Blueprint Brutalism)
    const orange = [249, 115, 22] as [number, number, number];
    const black = [0, 0, 0] as [number, number, number];
    const lightGray = [240, 240, 240] as [number, number, number];

    const formatMoney = (v: number) => `$ ${Math.round(v || 0).toLocaleString("es-CL")}`;
    const formatNum = (v: number) => (v || 0).toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 3 });

    // --- 1. MARCO PRINCIPAL ---
    docApu.setDrawColor(...black);
    docApu.setLineWidth(2);
    docApu.rect(margin, margin, pageWidth - margin * 2, pageHeight - margin * 2);

    // --- 2. HEADER ---
    docApu.setFillColor(...black);
    docApu.rect(margin, margin, pageWidth - margin * 2, 45, "F");
    
    docApu.setFont("courier", "bold");
    docApu.setFontSize(14);
    docApu.setTextColor(255, 255, 255);
    docApu.text("ANÁLISIS DE PRECIO UNITARIO (APU)", pageWidth / 2, margin + 28, { align: "center", charSpace: 2 });

    // --- 3. METADATA GRID ---
    docApu.setTextColor(...black);
    let currentY = margin + 45;

    docApu.setLineWidth(1.5);
    const rh = 25; // row height
    // Horizontales
    docApu.line(margin, currentY + rh, pageWidth - margin, currentY + rh);
    docApu.line(margin, currentY + rh * 2, pageWidth - margin, currentY + rh * 2);
    docApu.line(margin, currentY + rh * 3, pageWidth - margin, currentY + rh * 3);

    // Verticales
    const col1 = margin + 70;
    const col2 = pageWidth / 2 + 10;
    const col3 = col2 + 70;
    docApu.line(col1, currentY, col1, currentY + rh * 3);
    docApu.line(col2, currentY, col2, currentY + rh * 3);
    docApu.line(col3, currentY, col3, currentY + rh * 3);

    // Data Helpers
    const drawLabel = (t: string, x: number, y: number) => {
      docApu.setFontSize(9);
      docApu.setFont("courier", "bold");
      docApu.text(t, x, y);
    };
    const drawValue = (t: string, x: number, y: number) => {
      docApu.setFontSize(9);
      docApu.setFont("courier", "normal");
      docApu.text(t, x, y);
    };

    // Fila 1
    drawLabel("PROYECTO", margin + 5, currentY + 16);
    drawValue((proyectoNombre || "SIN NOMBRE").toUpperCase(), col1 + 5, currentY + 16);
    drawLabel("FECHA", col2 + 5, currentY + 16);
    drawValue(new Date().toLocaleDateString("es-CL"), col3 + 5, currentY + 16);

    currentY += rh;
    // Fila 2
    drawLabel("PARTIDA", margin + 5, currentY + 16);
    docApu.setFont("courier", "bold"); // Partida siempre bold
    docApu.text((apu.descripcion || "SIN DESCRIPCIÓN").toUpperCase(), col1 + 5, currentY + 16);
    drawLabel("CÓDIGO", col2 + 5, currentY + 16);
    drawValue((apu.codigo || "-").toUpperCase(), col3 + 5, currentY + 16);

    currentY += rh;
    // Fila 3
    drawLabel("UNIDAD", margin + 5, currentY + 16);
    drawValue((apu.unidad || "UN").toUpperCase(), col1 + 5, currentY + 16);
    drawLabel("CANTIDAD", col2 + 5, currentY + 16);
    drawValue(String(apu.cantidad || 1), col3 + 5, currentY + 16);

    currentY += 45;

    // --- 4. CONFIGURACIÓN DE TABLAS (Brutalism AutoTable) ---
    const tableConfig = {
      theme: "plain" as const,
      styles: { 
        font: "courier", 
        fontSize: 8, 
        textColor: black,
        cellPadding: 4,
      },
      headStyles: { 
        fontStyle: "bold" as const, 
        fillColor: black,
        textColor: [255, 255, 255] as [number,number,number],
        halign: "left" as const, 
      },
      footStyles: { 
        fontStyle: "bold" as const,
        fillColor: lightGray,
        textColor: black,
      },
      columnStyles: {
        0: { halign: "left" as const },
        1: { halign: "center" as const, cellWidth: 50 },
        2: { halign: "right" as const, cellWidth: 70 },
        3: { halign: "right" as const, cellWidth: 75 },
        4: { halign: "right" as const, cellWidth: 85 }
      },
      margin: { left: margin + 10, right: margin + 10 },
      tableLineWidth: 1.5,
      tableLineColor: black,
    };

    const renderTable = (title: string, dataBody: any[][], subTotal: number) => {
      if (dataBody.length === 0) dataBody.push(["(SIN REGISTROS)", "-", "-", "-", "-"]);
      autoTable(docApu, {
        ...tableConfig,
        startY: currentY,
        head: [[title, "UND.", "RENDIM.", "P. UNIT.", "SUBTOTAL"]],
        body: dataBody,
        foot: [["", "", "", "SUBTOTAL", formatMoney(subTotal)]],
      });
      currentY = (docApu as any).lastAutoTable.finalY + 15;
    };

    // 1. MATERIALES
    const matBody = (apu.materiales || []).map((m: any) => [
      (m.descripcion || "").toUpperCase(), 
      (m.unidad || "UN").toUpperCase(), 
      formatNum(m.consumo), 
      formatMoney(m.precioComercial), 
      formatMoney(m.costoUnitario)
    ]);
    renderTable("1. MATERIALES", matBody, apu.costoMateriales || 0);

    // 2. EQUIPOS
    const eqBody = (apu.herramientas || []).map((e: any) => [
      (e.descripcion || "").toUpperCase(), 
      (e.unidad || "UN").toUpperCase(), 
      formatNum(e.factorDesgaste), 
      formatMoney(e.precioHerramienta), 
      formatMoney(e.costoUnitario)
    ]);
    renderTable("2. MAQUINARIAS Y EQUIPOS", eqBody, apu.costoHerramientas || 0);

    // 3. MANO DE OBRA
    const moBody = (apu.manoObra || []).map((mo: any) => [
      (mo.cargo || "").toUpperCase(), 
      "DÍA", 
      formatNum(mo.rendimientoHD), 
      formatMoney(mo.sueldoDiarioCLP), 
      formatMoney(mo.costoUnitario)
    ]);
    if (apu.manoObra && apu.manoObra.length > 0) {
      const lsPct = apu.leyesSocialesPct || 0;
      const lsCost = (apu.costoManoObra || 0) - ((apu.costoManoObra || 0) / (1 + lsPct));
      moBody.push([
        `LEYES SOCIALES (${Math.round(lsPct * 100)}%)`, 
        "%", 
        formatNum(lsPct), 
        "-", 
        formatMoney(lsCost)
      ]);
    }
    renderTable("3. MANO DE OBRA", moBody, apu.costoManoObra || 0);

    // 4. SUBCONTRATOS
    const subBody = (apu.subcontratos || []).map((s: any) => [
      (s.descripcion || "").toUpperCase(), 
      (s.unidad || "GL").toUpperCase(), 
      formatNum(s.cantidad), 
      formatMoney(s.precioUnitario), 
      formatMoney(s.costoUnitario)
    ]);
    renderTable("4. SUB-CONTRATOS", subBody, apu.costoSubcontratos || 0);

    // --- 5. TOTAL FOOTER ---
    const costoDirecto = Math.round(apu.precioUnitario || 0);
    const totalPartida = costoDirecto * (apu.cantidad || 1);
    
    // Si el pie de página no cabe, añadir página
    if (currentY > pageHeight - margin - 80) {
      docApu.addPage();
      currentY = margin + 20;
      docApu.setDrawColor(...black);
      docApu.setLineWidth(2);
      docApu.rect(margin, margin, pageWidth - margin * 2, pageHeight - margin * 2);
    }

    currentY += 10;
    
    // Sombra brutalista
    docApu.setFillColor(...black);
    docApu.rect(margin + 13, currentY + 3, pageWidth - margin * 2 - 20, 35, "F");

    // Caja Naranja
    docApu.setFillColor(...orange);
    docApu.rect(margin + 10, currentY, pageWidth - margin * 2 - 20, 35, "F");
    
    // Borde negro caja naranja
    docApu.setDrawColor(...black);
    docApu.setLineWidth(2);
    docApu.rect(margin + 10, currentY, pageWidth - margin * 2 - 20, 35, "S");

    docApu.setFont("courier", "bold");
    docApu.setFontSize(11);
    docApu.setTextColor(255, 255, 255);
    docApu.text(`COSTO DIRECTO UNITARIO: ${formatMoney(costoDirecto)}`, margin + 25, currentY + 22);
    docApu.text(`TOTAL NETO PARTIDA: ${formatMoney(totalPartida)}`, pageWidth - margin - 25, currentY + 22, { align: "right" });

    // --- 6. ANEXO DE LEYES SOCIALES ---
    if (apu.leyesSocialesPct && apu.leyesSocialesPct > 0) {
      currentY += 60;
      if (currentY > pageHeight - margin - 150) {
        docApu.addPage();
        currentY = margin + 20;
        docApu.setDrawColor(...black);
        docApu.setLineWidth(2);
        docApu.rect(margin, margin, pageWidth - margin * 2, pageHeight - margin * 2);
      }
      
      const lsPct = apu.leyesSocialesPct;
      autoTable(docApu, {
        ...tableConfig,
        startY: currentY,
        head: [["ANEXO: JUSTIFICACIÓN LEYES SOCIALES (M.O.)", "MARCO LEGAL / REFERENCIA", "FACTOR ESTIMADO"]],
        body: [
          ["Carga Base (Gratificación, Feriado, Aguinaldos)", "Art. 47 y 67 CT, CChC", "39.5%"],
          ["Aportes Empleador (SIS, Seguro Cesantía)", "Ley 21.735, Ley 19.728", "6.5%"],
          ["Riesgo Accidente (Mutualidad) e Improductividad", "Ley 16.744 D.S. N°67, ONDAC", "Variable por Riesgo"],
          ["Viáticos, Colación, Movilización y Otros", "CT Art. 41", "Variable por Faena"],
        ],
        foot: [["", "TOTAL LEYES SOCIALES APLICADO", `${Math.round(lsPct * 100)}%`]],
        columnStyles: {
          0: { halign: "left" },
          1: { halign: "left", cellWidth: 200 },
          2: { halign: "right", cellWidth: 120 }
        }
      });
    }

    window.open(docApu.output("bloburl"), "_blank");
  },

  async exportToExcel(data: Record<string, unknown>[], filename: string) {
    const workbook = new ExcelJS.Workbook();
    const ws = workbook.addWorksheet("Datos_Ingenieria");
    if (data.length > 0) {
      ws.columns = Object.keys(data[0]).map((key) => ({
        header: key,
        key,
        width: 20,
      }));
    }
    ws.addRows(data);
    const buffer = await workbook.xlsx.writeBuffer();
    saveAs(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      `MPV_EXPORT_${filename}_${Date.now()}.xlsx`,
    );
  },
};
