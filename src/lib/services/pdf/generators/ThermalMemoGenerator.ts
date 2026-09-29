/**
 * Generador PDF — Memoria Técnica Térmica (DDD v2)
 * Normativa: NCh 853 · Res. Exenta MINVU N°1636/2019 · PDA · Ley N°21.305
 */

import { BasePdfGenerator } from "./BasePdfGenerator";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type {
  ThermalNetworkResult,
  ElementoTermicoResult,
  VidriazaFachadaResult,
} from "@/lib/domain/thermal/types";

const RED: [number, number, number] = [220, 38, 38];
const AMBER: [number, number, number] = [217, 119, 6];

export interface ThermalMemoPayloadV2 {
  projectId?: string;
  projectName: string;
  clientName: string;
  profesional: string;
  location: { address: string; lat?: string; lng?: string };
  date: string;
  resultado: ThermalNetworkResult;
}

export class ThermalMemoGenerator extends BasePdfGenerator<ThermalMemoPayloadV2> {
  public generate(data: ThermalMemoPayloadV2): jsPDF {
    const year = new Date().getFullYear();
    const docCode = data.projectId
      ? `PROY-${year}-TER-${data.projectId.toUpperCase()}`
      : `TOOL-${year}-TER-${crypto.randomUUID().substring(0, 8).toUpperCase()}`;

    this.renderPortada(docCode, data);
    this.renderIndice();
    this.renderMarcoNormativo(data.resultado);
    this.renderBasesDiseno(data.resultado);
    this.renderCalculos(data.resultado);
    this.renderVidriazo(data.resultado);
    this.renderValidacion(data.resultado);
    this.renderConclusiones(data.resultado, data);

    return this.doc;
  }

  // ── 0. Portada ─────────────────────────────────────────────────────────────

  private renderPortada(docCode: string, data: ThermalMemoPayloadV2) {
    const { resultado } = data;
    const estado = resultado.isValid
      ? "CUMPLE NORMATIVA"
      : "OBSERVACIONES TÉCNICAS";
    const estadoColor: [number, number, number] = resultado.isValid
      ? [22, 163, 74]
      : RED;

    // Brutalist shadow box
    this.doc.setFillColor(17, 24, 39);
    this.doc.rect(24, 34, 166, 230, "F");
    this.doc.setFillColor(255, 255, 255);
    this.doc.rect(20, 30, 166, 230, "F");
    this.doc.setDrawColor(0, 0, 0);
    this.doc.setLineWidth(1);
    this.doc.rect(20, 30, 166, 230, "S");

    // Orange "OBRAPRO /" prefix
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(10);
    this.doc.setTextColor(249, 115, 22);
    this.doc.text("OBRAPRO /", 30, 50);
    this.doc.setTextColor(0, 0, 0);
    this.doc.text("MEMORIA TÉCNICA DE EFICIENCIA ENERGÉTICA", 55, 50);

    this.doc.setDrawColor(0, 0, 0);
    this.doc.setLineWidth(1);
    this.doc.line(30, 54, 176, 54);

    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(8);
    this.doc.setTextColor(0, 0, 0);
    this.doc.text(
      "REPÚBLICA DE CHILE — MINISTERIO DE VIVIENDA Y URBANISMO",
      103,
      65,
      { align: "center" },
    );

    this.doc.setFontSize(16);
    this.doc.text("MEMORIA TÉCNICA DE EFICIENCIA ENERGÉTICA", 103, 82, {
      align: "center",
    });
    this.doc.setFontSize(10);
    this.doc.setTextColor(249, 115, 22);
    this.doc.text(
      "ENVOLVENTE TÉRMICA — NCh 853 / RES. EXENTA MINVU N°1636/2019",
      103,
      92,
      { align: "center" },
    );

    this.doc.setTextColor(0, 0, 0);
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(9);
    this.doc.text(`CÓDIGO: ${docCode}`, 103, 106, { align: "center" });

    this.doc.setFontSize(10);
    const proyInfo = [
      `PROYECTO: ${data.projectName.toUpperCase()}`,
      `MANDANTE: ${data.clientName.toUpperCase()}`,
      `PROFESIONAL: ${data.profesional.toUpperCase()}`,
      `UBICACIÓN: ${data.location.address.toUpperCase()}`,
      `ZONA TÉRMICA: ${resultado.zonaTermica}${resultado.isPDA ? " (PDA)" : ""}  —  COMUNA: ${resultado.comuna}`,
      `FECHA DE EMISIÓN: ${data.date}`,
    ];
    proyInfo.forEach((line, i) =>
      this.doc.text(line, 103, 120 + i * 9, { align: "center" }),
    );

    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(12);
    this.doc.setTextColor(...estadoColor);
    this.doc.text(`ESTADO NORMATIVO: ${estado}`, 103, 190, { align: "center" });

    autoTable(this.doc, {
      startY: 210,
      head: [["REV.", "FECHA", "ELABORÓ", "REVISÓ", "APROBÓ"]],
      body: [
        [
          "A",
          data.date,
          data.profesional,
          "COORD. ESPECIALIDADES",
          "ITO / PROFESIONAL RESP.",
        ],
      ],
      theme: "grid",
      headStyles: {
        font: "courier",
        fillColor: [0, 0, 0],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 8,
      },
      styles: {
        font: "courier",
        fontSize: 8,
        cellPadding: 3,
        lineWidth: 1,
        lineColor: [0, 0, 0],
        textColor: [0, 0, 0],
      },
      margin: { left: 25, right: 25 },
    });
  }

  // ── 1. Índice ──────────────────────────────────────────────────────────────

  private renderIndice() {
    this.doc.addPage();
    this.header("ÍNDICE DEL DOCUMENTO");

    const items = [
      "1. Marco Normativo Aplicable ................................................. 3",
      "2. Bases y Criterios de Diseño .............................................. 4",
      "3. Cálculo de Transmitancia Térmica (NCh 853) ............................... 5",
      "4. Auditoría de Superficie Vidriada ......................................... 6",
      "5. Validación Normativa ..................................................... 7",
      "6. Conclusiones Técnicas .................................................... 7",
    ];
    let y = 55;
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(11);
    this.doc.setTextColor(0, 0, 0);
    items.forEach((it) => {
      this.doc.text(it, 20, y);
      y += 12;
    });
  }

  // ── 2. Marco Normativo ─────────────────────────────────────────────────────

  private renderMarcoNormativo(res: ThermalNetworkResult) {
    this.doc.addPage();
    this.header("1. MARCO NORMATIVO APLICABLE");

    autoTable(this.doc, {
      startY: 48,
      head: [["Norma / Instrumento", "Descripción"]],
      body: [
        [
          "OGUC Art. 4.1.10",
          "Acondicionamiento térmico obligatorio de la envolvente — Zonificación climática de 9 zonas (A–I)",
        ],
        [
          "NCh 853:2007",
          "Acondicionamiento térmico — Envolvente térmica de edificios — Cálculo de resistencia y transmitancia",
        ],
        [
          "NCh 3117:2010",
          "Comportamiento térmico — Condensación superficial e intersticial en elementos de construcción",
        ],
        [
          "Res. Exenta MINVU N°1636/2019",
          `Reemplaza sistema anterior de 7 zonas; define exigencias U_max y porcentajes de vidriado para 9 zonas — Zona del proyecto: ${res.zonaTermica}${res.isPDA ? " + PDA" : ""}`,
        ],
        [
          "Ley N°21.305 (2021)",
          "Ley de Eficiencia Energética — Marco para Calificación Energética de Viviendas (CEV) y Etiqueta de Eficiencia Energética",
        ],
        [
          "DS N°189 MINVU (CEV)",
          "Sistema de Calificación Energética de Viviendas — Obligatorio para viviendas nuevas con permiso de edificación",
        ],
        [
          "ISO 6946:2017",
          "Componentes y elementos de construcción — Resistencia y transmitancia térmica — Métodos de cálculo",
        ],
        ...(res.isPDA
          ? [
              [
                "Plan de Descontaminación Atmosférica (PDA)",
                `Aplica a la comuna ${res.comuna} — exigencias de muro y techo incrementadas en una zona`,
              ],
            ]
          : []),
      ],
      theme: "grid",
      headStyles: {
        font: "courier",
        fillColor: [0, 0, 0],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 9,
      },
      styles: { font: "courier", fontSize: 8, cellPadding: 3, lineWidth: 1, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
      columnStyles: {
        0: { cellWidth: 60, fontStyle: "bold" },
        1: { cellWidth: 115 },
      },
      margin: { left: 15, right: 15 },
    });
  }

  // ── 3. Bases de Diseño ─────────────────────────────────────────────────────

  private renderBasesDiseno(res: ThermalNetworkResult) {
    this.doc.addPage();
    this.header("2. BASES Y CRITERIOS DE DISEÑO");

    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(10);
    this.doc.setTextColor(0, 0, 0);

    const lineas = [
      `Zona Térmica (Res. 1636): Zona ${res.zonaTermica}${res.isPDA ? " con PDA aplicable" : ""}`,
      `Comuna de referencia: ${res.comuna || "—"}`,
      "",
      "ALGORITMO NCh 853 — ELEMENTO HOMOGÉNEO (capas en serie):",
      "   RT = RSi + Σ(ei / λi) + RSe    [m²K/W]",
      "   U = 1 / RT                      [W/m²K]",
      "",
      "ALGORITMO NCh 853 — ELEMENTO HETEROGÉNEO (secciones en paralelo):",
      "   Para cada sección s con fracción fs:",
      "     Us = 1 / (RSi + es/λs + RSe)",
      "   U_equiv = Σ(fs × Us)            [W/m²K]",
      "",
      "EFICIENCIA NORMATIVA:",
      "   Eficiencia (%) = (U_exigido / U_calculado) × 100",
      "   ≥ 100% → CUMPLE     |     < 100% → NO CUMPLE",
      "",
      "RESISTENCIAS SUPERFICIALES NCh 853 / ISO 6946:",
      "   Muros (flujo horizontal):   RSi = 0.13 m²K/W  —  RSe = 0.04 m²K/W",
      "   Techo (flujo ascendente):   RSi = 0.10 m²K/W  —  RSe = 0.04 m²K/W",
      "   Piso  (flujo descendente):  RSi = 0.17 m²K/W  —  RSe = 0.04 m²K/W",
    ];

    let y = 48;
    lineas.forEach((l) => {
      const lines = this.doc.splitTextToSize(l, 170);
      this.doc.text(lines, 20, y);
      y += 6 * lines.length + (l === "" ? 2 : 0);
    });
  }

  // ── 4. Cálculos ───────────────────────────────────────────────────────────

  private renderCalculos(res: ThermalNetworkResult) {
    this.doc.addPage();
    this.header("3. CÁLCULO DE TRANSMITANCIA TÉRMICA (NCh 853)");

    // Sub-sección por tipo de elemento
    const tipos = ["MURO", "TECHO", "PISO", "VENTANA"] as const;

    let startY = 48;

    for (const tipo of tipos) {
      const grupo = res.elementosResultados.filter(
        (r) => r.elemento.tipo === tipo,
      );
      if (grupo.length === 0) continue;

      const label = {
        MURO: "MUROS",
        TECHO: "TECHOS / TECHUMBRES",
        PISO: "PISOS VENTILADOS",
        VENTANA: "VENTANAS / VIDRIADO",
      }[tipo];

      this.doc.setFont("courier", "bold");
      this.doc.setFontSize(9);
      this.doc.setTextColor(0, 0, 0);
      this.doc.text(label, 15, startY);

      autoTable(this.doc, {
        startY: startY + 4,
        head: [
          [
            "ELEMENTO",
            "SUP. (M²)",
            "SOLUCIÓN",
            "RT (M²K/W)",
            "U CALC. (W/M²K)",
            "U EXIG. (W/M²K)",
            "EFICIENCIA (%)",
            "ESTADO",
          ],
        ],
        body: grupo.map((r) => [
          r.elemento.nombre.toUpperCase(),
          r.elemento.superficieM2.toFixed(1),
          r.elemento.solucion === "HOMOGENEA" ? "HOMOGÉNEA" : "HETEROGÉNEA",
          r.rtM2KW > 0 ? r.rtM2KW.toFixed(3) : "—",
          r.uCalculadoWm2K > 0 ? r.uCalculadoWm2K.toFixed(3) : "—",
          r.uExigidoWm2K.toFixed(3),
          r.eficienciaPct > 0 ? `${r.eficienciaPct.toFixed(0)}%` : "—",
          r.cumple ? "CUMPLE" : "NO CUMPLE",
        ]),
        theme: "grid",
        headStyles: {
          font: "courier",
          fillColor: [0, 0, 0],
          textColor: 255,
          fontStyle: "bold",
          fontSize: 7,
        },
        styles: { font: "courier", fontSize: 7.5, cellPadding: 3, lineWidth: 1, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
        didParseCell: (hookData) => {
          if (hookData.column.index === 7 && hookData.section === "body") {
            const val = String(hookData.cell.raw);
            if (val === "CUMPLE")
              hookData.cell.styles.textColor = [22, 163, 74];
            if (val === "NO CUMPLE") hookData.cell.styles.textColor = RED;
          }
          if (hookData.column.index === 6 && hookData.section === "body") {
            const pct = parseFloat(String(hookData.cell.raw));
            if (!isNaN(pct)) {
              hookData.cell.styles.textColor =
                pct >= 100 ? [22, 163, 74] : pct >= 80 ? AMBER : RED;
              hookData.cell.styles.fontStyle = "bold";
            }
          }
        },
        margin: { left: 15, right: 15 },
      });

      // Detalles de capas / secciones para cada elemento
      for (const r of grupo) {
        const tableRef = this.doc as unknown as {
          lastAutoTable: { finalY: number };
        };
        const afterY = tableRef.lastAutoTable?.finalY ?? startY + 30;

        if (
          r.elemento.solucion === "HOMOGENEA" &&
          r.elemento.capas &&
          r.elemento.capas.length > 0
        ) {
          this.doc.setFont("courier", "italic");
          this.doc.setFontSize(7);
          this.doc.setTextColor(80, 80, 80);
          this.doc.text(`  CAPAS (${r.elemento.nombre.toUpperCase()}):`, 15, afterY + 4);

          autoTable(this.doc, {
            startY: afterY + 7,
            head: [["#", "CAPA", "ESPESOR (M)", "λ (W/MK)", "R_CAPA (M²K/W)"]],
            body: (r.elemento.capas ?? []).map((c, i) => [
              String(i + 1),
              c.nombre.toUpperCase(),
              c.espesormM.toFixed(3),
              c.lambdaWmK.toFixed(4),
              c.lambdaWmK > 0 ? (c.espesormM / c.lambdaWmK).toFixed(3) : "—",
            ]),
            theme: "grid",
            headStyles: {
              font: "courier",
              fillColor: [0, 0, 0],
              textColor: 255,
              fontSize: 7,
              fontStyle: "bold",
            },
            styles: { font: "courier", fontSize: 7, cellPadding: 2, lineWidth: 0.5, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
            margin: { left: 25, right: 25 },
          });
        }

        if (
          r.elemento.solucion === "HETEROGENEA" &&
          r.elemento.secciones &&
          r.elemento.secciones.length > 0
        ) {
          this.doc.setFont("courier", "italic");
          this.doc.setFontSize(7);
          this.doc.setTextColor(0, 0, 0);
          this.doc.text(
            `  SECCIONES PARALELAS (${r.elemento.nombre.toUpperCase()}):`,
            15,
            afterY + 4,
          );

          autoTable(this.doc, {
            startY: afterY + 7,
            head: [
              ["SECCIÓN", "FRACCIÓN", "E (M)", "λ (W/MK)", "U_SECCIÓN (W/M²K)"],
            ],
            body: (r.elemento.secciones ?? []).map((s) => {
              const uSec =
                s.lambdaWmK > 0 && s.espesormM > 0
                  ? (1 / (0.13 + s.espesormM / s.lambdaWmK + 0.04)).toFixed(3)
                  : "—";
              return [
                s.nombre.toUpperCase(),
                `${(s.fraccion * 100).toFixed(0)}%`,
                s.espesormM.toFixed(3),
                s.lambdaWmK.toFixed(4),
                uSec,
              ];
            }),
            theme: "grid",
            headStyles: {
              font: "courier",
              fillColor: [0, 0, 0],
              textColor: 255,
              fontSize: 7,
              fontStyle: "bold",
            },
            styles: { font: "courier", fontSize: 7, cellPadding: 2, lineWidth: 0.5, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
            margin: { left: 25, right: 25 },
          });
        }

        const tbl2 = this.doc as unknown as {
          lastAutoTable: { finalY: number };
        };
        startY = (tbl2.lastAutoTable?.finalY ?? startY + 40) + 8;
      }

      const tbl = this.doc as unknown as { lastAutoTable: { finalY: number } };
      startY = (tbl.lastAutoTable?.finalY ?? startY + 30) + 10;

      if (startY > 240) {
        this.doc.addPage();
        startY = 25;
      }
    }
  }

  // ── 5. Vidriazo ────────────────────────────────────────────────────────────

  private renderVidriazo(res: ThermalNetworkResult) {
    if (res.vidriazoPorFachada.length === 0) return;

    this.doc.addPage();
    this.header("4. AUDITORÍA DE SUPERFICIE VIDRIADA");

    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(9);
    this.doc.setTextColor(0, 0, 0);
    this.doc.text(
      `ZONA ${res.zonaTermica}${res.isPDA ? " (PDA)" : ""} — RES. EXENTA MINVU N°1636/2019`,
      15,
      46,
    );

    autoTable(this.doc, {
      startY: 52,
      head: [
        [
          "FACHADA",
          "A_MURO (M²)",
          "A_VENTANA (M²)",
          "% REAL",
          "% MÁX RES.1636",
          "¿%OK?",
          "U_PROM (W/M²K)",
          "U_MAX ZONA",
          "¿U_OK?",
          "ESTADO",
        ],
      ],
      body: res.vidriazoPorFachada.map((v) => [
        v.orientacion.replace("_", "/").toUpperCase(),
        v.superficieMuroM2.toFixed(1),
        v.superficieVentanasM2.toFixed(1),
        `${v.porcentajeReal.toFixed(1)}%`,
        `${v.porcentajeMaximoPct}%`,
        v.cumplePorcentaje ? "SÍ" : "NO",
        v.superficieVentanasM2 > 0 ? v.uVentanaPromedio.toFixed(2) : "—",
        v.uVentanaMaximaZona.toFixed(2),
        v.cumpleU ? "SÍ" : "NO",
        v.cumple ? "CUMPLE" : "NO CUMPLE",
      ]),
      theme: "grid",
      styles: { font: "courier", fontSize: 8, cellPadding: 3, lineWidth: 0.5, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
      headStyles: {
        fillColor: [0, 0, 0],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 7.5,
      },
      didParseCell: (hookData) => {
        if (hookData.column.index === 9 && hookData.section === "body") {
          const val = String(hookData.cell.raw);
          hookData.cell.styles.textColor =
            val === "CUMPLE" ? [22, 163, 74] : RED;
          hookData.cell.styles.fontStyle = "bold";
        }
        if (
          (hookData.column.index === 5 || hookData.column.index === 8) &&
          hookData.section === "body"
        ) {
          const val = String(hookData.cell.raw);
          hookData.cell.styles.textColor = val === "SÍ" ? [22, 163, 74] : RED;
        }
      },
      margin: { left: 10, right: 10 },
    });

    // Advertencias de vidriazo
    const warns = res.vidriazoPorFachada.flatMap((v) => v.warnings);
    if (warns.length > 0) {
      const tbl = this.doc as unknown as { lastAutoTable: { finalY: number } };
      let y = (tbl.lastAutoTable?.finalY ?? 100) + 10;
      this.doc.setFont("courier", "bold");
      this.doc.setFontSize(9);
      this.doc.setTextColor(...RED);
      this.doc.text("INFRACCIONES DETECTADAS:", 15, y);
      y += 7;
      this.doc.setFont("courier", "normal");
      this.doc.setFontSize(8);
      warns.forEach((w) => {
        const lines = this.doc.splitTextToSize(`• ${w}`, 175);
        this.doc.text(lines, 15, y);
        y += 5 * lines.length;
      });
    }
  }

  // ── 6. Validación ─────────────────────────────────────────────────────────

  private renderValidacion(res: ThermalNetworkResult) {
    this.doc.addPage();
    this.header("5. VALIDACIÓN NORMATIVA");

    const color: [number, number, number] = res.isValid ? [22, 163, 74] : RED;
    // NORMATIVA CORREGIDA 07-ago-2026: citaba la Res. Exenta MINVU
    // N°1636/2019, que fue REEMPLAZADA por el DS N°15/2024 MINVU (D.O.
    // 27-may-2024, vigente desde el 28-nov-2025). El propio código lo
    // documenta en lib/domain/thermal/validators.ts:36-53. Certificar
    // cumplimiento de una resolución derogada en un documento que se presenta
    // ante la DOM es peor que no certificar nada.
    const text = res.isValid
      ? `CUMPLE en techo, muro y piso ventilado — DS N°15/2024 MINVU, Art. 4.1.10 OGUC (Zona ${res.zonaTermica}${res.isPDA ? " PDA" : ""})`
      : `NO CUMPLE — Existen observaciones técnicas en la envolvente (Zona ${res.zonaTermica}${res.isPDA ? " PDA" : ""})`;

    this.doc.setFontSize(12);
    this.doc.setFont("courier", "bold");
    this.doc.setTextColor(...color);
    const lines = this.doc.splitTextToSize(text.toUpperCase(), 175);
    this.doc.text(lines, 15, 50);

    const allWarnings = [
      ...res.warnings,
      ...res.elementosResultados.flatMap((r) => r.warnings),
      ...res.vidriazoPorFachada.flatMap((v) => v.warnings),
    ].filter((w, i, a) => a.indexOf(w) === i);

    if (allWarnings.length > 0) {
      this.doc.setFont("courier", "bold");
      this.doc.setFontSize(9);
      this.doc.setTextColor(0, 0, 0);
      let y = 50 + 7 * lines.length + 6;
      this.doc.text("OBSERVACIONES Y ACCIONES REQUERIDAS:", 15, y);
      y += 6;
      this.doc.setFont("courier", "normal");
      this.doc.setFontSize(8);
      allWarnings.forEach((w) => {
        const wLines = this.doc.splitTextToSize(`• ${w}`, 175);
        const wColor: [number, number, number] =
          w.startsWith("INFRACCIÓN") ||
          w.startsWith("VIDRIADO") ||
          w.startsWith("U_VENTANA")
            ? RED
            : [40, 40, 40];
        this.doc.setTextColor(...wColor);
        this.doc.text(wLines, 15, y);
        y += 5 * wLines.length + 1;
        if (y > 260) {
          this.doc.addPage();
          y = 25;
        }
      });
    }
  }

  // ── 7. Conclusiones ────────────────────────────────────────────────────────

  private renderConclusiones(
    res: ThermalNetworkResult,
    data: ThermalMemoPayloadV2,
  ) {
    this.doc.addPage();
    this.header("6. CONCLUSIONES TÉCNICAS");

    const cumplientes = res.elementosResultados.filter((r) => r.cumple).length;
    const total = res.elementosResultados.length;
    const status = res.isValid ? "SATISFACTORIO" : "CON OBSERVACIONES";

    const texto = [
      `Tras el análisis térmico según NCh 853 y Resolución Exenta MINVU N°1636/2019, se concluye que el diseño de`,
      `la envolvente térmica del proyecto "${data.projectName}" presenta un estado ${status}.`,
      "",
      `Zona Térmica asignada: ${res.zonaTermica}${res.isPDA ? " (con Plan de Descontaminación Atmosférica)" : ""}  |  Comuna: ${res.comuna}`,
      `Elementos auditados: ${total}  |  Cumplen normativa: ${cumplientes}  |  Con observaciones: ${total - cumplientes}`,
      "",
      // CONCLUSIÓN CORREGIDA 07-ago-2026: antes afirmaba que el proyecto
      // "se encuentra en condiciones de ser presentado a la DOM para
      // obtención del Permiso de Edificación". Dos problemas: citaba la
      // Res.1636/2019 (derogada por el DS N°15/2024), y sobre todo, los
      // parámetros de VENTANA de este motor siguen siendo la aproximación
      // antigua — el DS N°15/2024 reemplazó el "U máximo único de ventana"
      // por una matriz de % vidriado por orientación que aún no se
      // implementa (ver lib/domain/thermal/validators.ts:47-53).
      // Declarar un proyecto listo para permiso municipal sobre esa base
      // traslada un riesgo real al profesional que firma.
      res.isValid
        ? "Los complejos de techo, muro y piso ventilado verifican U_calculado ≤ U_exigida según DS N°15/2024 MINVU."
        : "Se deben corregir los elementos marcados como NO CUMPLE antes de la presentación a la DOM.",
      res.isValid
        ? "PENDIENTE DE VERIFICACIÓN: los vidriados no fueron evaluados contra la matriz de % de superficie vidriada por orientación del DS N°15/2024. Revisar antes de presentar a la DOM."
        : "Se recomienda incrementar el espesor de aislación o mejorar las unidades de ventanas según corresponda.",
      "",
      "Se recomienda programar ensayo de hermeticidad (Blower Door Test a 50 Pa) para acreditación CEV y obtención",
      "de la Etiqueta de Eficiencia Energética según Ley N°21.305.",
      "",
      "NOTA DE VIGENCIA NORMATIVA: los límites de transmitancia (U) y porcentaje de",
      "vidriado utilizados corresponden al marco de la Res. Exenta MINVU N°1636/2019. El",
      "DS N°15/2024 (MINVU) actualizó estas exigencias. Antes de presentar a la DOM,",
      "revalidar los valores límite con las tablas vigentes del DS N°15/2024.",
    ];

    let y = 50;
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(10);
    this.doc.setTextColor(0, 0, 0);
    texto.forEach((l) => {
      if (l === "") {
        y += 4;
        return;
      }
      const ls = this.doc.splitTextToSize(l.toUpperCase(), 175);
      this.doc.text(ls, 15, y);
      y += 6 * ls.length;
    });

    // Pie de firma
    y += 20;
    this.doc.setDrawColor(0, 0, 0);
    this.doc.setLineWidth(1);
    this.doc.line(15, y, 90, y);
    this.doc.line(115, y, 195, y);
    y += 5;
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(8);
    this.doc.text(`${data.profesional.toUpperCase()}`, 52, y, { align: "center" });
    this.doc.text("PROFESIONAL RESPONSABLE", 52, y + 5, { align: "center" });
    this.doc.text("REVISADO — ITO / COORDINADOR", 155, y, { align: "center" });
    this.doc.text("FECHA: " + data.date.toUpperCase(), 155, y + 5, { align: "center" });
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private header(title: string) {
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(10);
    this.doc.setTextColor(249, 115, 22); // #F97316
    this.doc.text("OBRAPRO /", 20, 20);
    this.doc.setTextColor(0, 0, 0);
    this.doc.text(title.toUpperCase(), 45, 20);
    this.doc.setDrawColor(0, 0, 0);
    this.doc.setLineWidth(1);
    this.doc.line(20, 28, 190, 28);
  }
}
