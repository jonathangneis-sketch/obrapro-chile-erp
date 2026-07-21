import { BasePdfGenerator } from "./BasePdfGenerator";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { BOMItemV1 } from "@/types/engineering";
import type {
  RedAPResult,
  TramoAlcantarilladoResult,
  CamaCIResult,
  WaterMethod,
} from "@/lib/domain/sanitary/types";

// ── Payload ─────────────────────────────────────────────────────────────────

export interface SanitarioMemoPayload {
  projectId?: string;
  projectName: string;
  clientName: string;
  location: { lat: string; lng: string; address: string };
  date: string;
  bomData: BOMItemV1[];
  method?: WaterMethod;
  redAPResult?: RedAPResult | null;
  sewerResults?: TramoAlcantarilladoResult[] | null;
  camaraResults?: CamaCIResult[] | null;
}

// ── Helper types ─────────────────────────────────────────────────────────────

type Row = string[];

const BLUE: [number, number, number] = [29, 78, 216]; // Sanitario azul
const DARK: [number, number, number] = [15, 23, 42];
const WARN: [number, number, number] = [220, 38, 38];
const OK: [number, number, number] = [22, 163, 74];

// ── Generator ───────────────────────────────────────────────────────────────

export class SanitarioMemoGenerator extends BasePdfGenerator<SanitarioMemoPayload> {
  public generate(data: SanitarioMemoPayload): InstanceType<typeof jsPDF> {
    const year = new Date().getFullYear();
    const docCode = data.projectId
      ? `PROY-${year}-SAN-${data.projectId.toUpperCase()}`
      : `TOOL-${year}-SAN-${crypto.randomUUID().substring(0, 8).toUpperCase()}`;

    this.renderCover(docCode, data);
    this.renderIndex(data);
    this.renderAntecedentes(data);
    this.renderQMP(data);
    this.renderRedAP(data);
    this.renderSewer(data);
    this.renderCamaras(data);
    this.renderBOM(data.bomData);
    this.renderConclusiones(data);

    return this.doc;
  }

  // ── Portada ──────────────────────────────────────────────────────────────

  private renderCover(docCode: string, data: SanitarioMemoPayload) {
    this.doc.setFillColor(...DARK);
    this.doc.rect(0, 0, 210, 297, "F");

    this.doc.setTextColor(255, 255, 255);
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(22);
    this.doc.text("MEMORIA EXPLICATIVA SANITARIA", 105, 95, {
      align: "center",
    });

    this.doc.setFontSize(11);
    this.doc.setTextColor(...BLUE);
    this.doc.text(
      "CUMPLIMIENTO NORMATIVO RIDAA · NCh 2485 · NCh 2702",
      105,
      105,
      { align: "center" },
    );

    this.doc.setTextColor(180, 180, 180);
    this.doc.setFontSize(9);
    this.doc.text(`CÓDIGO: ${docCode}`, 105, 118, { align: "center" });

    this.doc.setFontSize(11);
    this.doc.setTextColor(255, 255, 255);
    this.doc.text(`Proyecto: ${data.projectName}`, 105, 138, {
      align: "center",
    });
    this.doc.text(`Mandante: ${data.clientName}`, 105, 148, {
      align: "center",
    });
    this.doc.text(`Dirección: ${data.location.address}`, 105, 158, {
      align: "center",
    });
    this.doc.text(`Fecha: ${data.date}`, 105, 168, { align: "center" });

    autoTable(this.doc, {
      startY: 225,
      head: [["Revisión", "Fecha", "Elaboró", "Revisó"]],
      body: [
        [
          "A — Emisión Inicial",
          data.date,
          "ObraPro Chile",
          "Profesional Responsable",
        ],
      ],
      theme: "grid",
      headStyles: {
        fillColor: BLUE,
        textColor: 255,
        fontStyle: "bold",
        fontSize: 8,
      },
      bodyStyles: {
        fillColor: [30, 41, 59],
        textColor: [180, 180, 180],
        fontSize: 8,
      },
      margin: { left: 20, right: 20 },
    });
  }

  // ── Índice ───────────────────────────────────────────────────────────────

  private renderIndex(data: SanitarioMemoPayload) {
    this.doc.addPage();
    this.header("ÍNDICE DEL DOCUMENTO");
    const items = [
      ["1", "Memoria Descriptiva y Marco Normativo", "3"],
      ["2", "Antecedentes de Diseño y Entorno", "4"],
      ["3", "Cálculo QMP y Dimensionamiento Medidor (NCh 2485)", "5"],
      ["4", "Red de Agua Potable — Tramos y Pérdidas de Carga", "6"],
      ["5", "Red de Alcantarillado — Auditoría UEH (RIDAA Anexo N°5)", "7"],
      ["6", "Cámaras de Inspección — Cotas Topográficas", "8"],
      ["7", "Cubicación y Lista de Materiales", "9"],
      ["8", "Conclusiones Normativas", "10"],
    ];
    autoTable(this.doc, {
      startY: 40,
      head: [["Cap.", "Contenido", "Pág."]],
      body: items,
      theme: "striped",
      headStyles: { fillColor: BLUE, textColor: 255, fontSize: 9 },
      styles: { fontSize: 9 },
      columnStyles: {
        0: { cellWidth: 12 },
        2: { cellWidth: 12, halign: "center" },
      },
      margin: { left: 20, right: 20 },
    });

    // Normative boilerplate
    this.doc.setFontSize(8);
    this.doc.setTextColor(100, 100, 100);
    const normas = [
      "NCh 2485:2000  — Instalaciones domiciliarias de agua potable",
      "RIDAA DS N°50  — Reglamento de Instalaciones Domiciliarias de Agua y Alcantarillado",
      "NCh 2702:2002  — Alcantarillados — Diseño hidráulico",
      "DS N°50 Art. 52 — Velocidades y presiones en instalaciones de AP",
      "RIDAA Anexo N°5/N°6 — Capacidades de conducción de colectores domiciliarios",
    ];
    let y =
      (this.doc as unknown as { lastAutoTable: { finalY: number } })
        .lastAutoTable.finalY + 12;
    this.doc.text("Marco normativo de referencia:", 20, y);
    y += 6;
    normas.forEach((n) => {
      this.doc.text(`• ${n}`, 24, y);
      y += 5;
    });
  }

  // ── Antecedentes ─────────────────────────────────────────────────────────

  private renderAntecedentes(data: SanitarioMemoPayload) {
    this.doc.addPage();
    this.header("1. ANTECEDENTES DE DISEÑO Y ENTORNO");
    let y = 40;
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(10);
    this.doc.setTextColor(0, 0, 0);
    this.doc.text(`Dirección del proyecto: ${data.location.address}`, 20, y);
    y += 8;
    this.doc.text(
      `Coordenadas: Lat ${data.location.lat}  Lng ${data.location.lng}`,
      20,
      y,
    );
    y += 8;
    this.doc.text(
      `Método de cálculo AP: ${data.method === "KINETIC" ? "Cinético (largo real + accesorios)" : "Longitud Equivalente (L × 1.5)"}`,
      20,
      y,
    );
    y += 12;

    // Map placeholder
    this.doc.setDrawColor(180, 180, 180);
    this.doc.setLineDashPattern([2, 2], 0);
    this.doc.rect(20, y, 170, 70);
    this.doc.setFontSize(9);
    this.doc.setTextColor(140, 140, 140);
    this.doc.text(
      "PLANO DE UBICACIÓN / EMPLAZAMIENTO (insertar imagen)",
      105,
      y + 35,
      { align: "center" },
    );
    this.doc.setLineDashPattern([], 0);
  }

  // ── QMP y Medidor ────────────────────────────────────────────────────────

  private renderQMP(data: SanitarioMemoPayload) {
    this.doc.addPage();
    this.header("2. CÁLCULO QMP Y MEDIDOR — NCh 2485");
    let y = 40;

    if (!data.redAPResult) {
      this.doc.setFontSize(10);
      this.doc.text("Sin datos de auditoría de agua potable.", 20, y);
      return;
    }

    const { qmpResult, medidorJmapMm, method } = data.redAPResult;

    // Normative basis
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(9);
    this.doc.setTextColor(60, 60, 60);
    const formula =
      "QMP = 1,7391 × (ΣQI)^0,6891   [NCh 2485 Art. 4.3.3]   (excepción: 1 art.→QI; 2 arts.→ΣQI; ≥3→max(fórmula, ΣQI_top2))";
    this.doc.text(formula, 20, y, { maxWidth: 170 });
    y += 14;

    autoTable(this.doc, {
      startY: y,
      head: [["Parámetro", "Valor", "Unidad", "Referencia"]],
      body: [
        [
          "ΣQI (suma gasto unitario)",
          qmpResult.sumQI.toFixed(2),
          "L/min",
          "RIDAA Anexo N°1",
        ],
        [
          "QMP — fórmula NCh 2485",
          qmpResult.formulaQMP.toFixed(2),
          "L/min",
          "NCh 2485 Art. 4.3.3",
        ],
        [
          "QMP — Top 2 QI",
          qmpResult.top2QI.toFixed(2),
          "L/min",
          "NCh 2485 Art. 4.3.3 (excepción)",
        ],
        [
          "QMP adoptado",
          qmpResult.qmp.toFixed(2),
          "L/min",
          `Excepción: ${this.excepcionLabel(qmpResult.excepcion)}`,
        ],
        [
          "Método cálculo AP",
          method === "KINETIC"
            ? "Cinético (Jsing = ΣK×V²/2g)"
            : "Longitud Equiv. (L×1.5)",
          "—",
          "DS N°50 Art. 52",
        ],
        [
          "Medidor JMAP sugerido",
          `Ø ${medidorJmapMm} mm`,
          "mm",
          "RIDAA / JMAP",
        ],
      ],
      theme: "grid",
      headStyles: { fillColor: BLUE, textColor: 255, fontSize: 9 },
      styles: { fontSize: 9 },
      margin: { left: 20, right: 20 },
    });
  }

  // ── Red AP ───────────────────────────────────────────────────────────────

  private renderRedAP(data: SanitarioMemoPayload) {
    this.doc.addPage();
    this.header("3. RED AGUA POTABLE — TRAMOS Y PÉRDIDAS DE CARGA");

    if (!data.redAPResult || data.redAPResult.tramoResults.length === 0) {
      this.doc.setFontSize(10);
      this.doc.text("Sin tramos de agua potable registrados.", 20, 40);
      return;
    }

    const rows: Row[] = data.redAPResult.tramoResults.map((r) => [
      r.tramo.nombre,
      r.tramo.longitudM.toFixed(1),
      r.headLoss.longitudEfectiva.toFixed(1),
      r.tramo.diametroInteriorMm.toFixed(1),
      r.tramo.material,
      r.tramo.qmpLmin.toFixed(2),
      r.headLoss.velocidadMs.toFixed(3),
      r.headLoss.hfTotal.toFixed(3),
      r.presionFinalMca.toFixed(2),
      r.isValid ? "CUMPLE" : "NO CUMPLE",
    ]);

    autoTable(this.doc, {
      startY: 40,
      head: [
        [
          "Tramo",
          "L (m)",
          "Leq (m)",
          "Ø int. (mm)",
          "Material",
          "QMP (L/min)",
          "V (m/s)",
          "hf (m.c.a.)",
          "P final (m.c.a.)",
          "Estado",
        ],
      ],
      body: rows,
      theme: "grid",
      headStyles: {
        fillColor: DARK,
        textColor: 255,
        fontSize: 7.5,
        fontStyle: "bold",
      },
      styles: { fontSize: 7.5 },
      didParseCell: (hook) => {
        if (hook.section === "body" && hook.column.index === 9) {
          const val = hook.cell.raw as string;
          hook.cell.styles.textColor = val === "CUMPLE" ? OK : WARN;
          hook.cell.styles.fontStyle = "bold";
        }
      },
      margin: { left: 10, right: 10 },
    });

    // Warnings
    const allWarnings = data.redAPResult.tramoResults.flatMap((r) =>
      r.warnings.map((w) => `[${r.tramo.nombre}] ${w}`),
    );
    if (allWarnings.length > 0) this.renderWarnings(allWarnings);
  }

  // ── Alcantarillado ────────────────────────────────────────────────────────

  private renderSewer(data: SanitarioMemoPayload) {
    this.doc.addPage();
    this.header("4. ALCANTARILLADO — AUDITORÍA UEH (RIDAA ANEXO N°5)");

    if (!data.sewerResults || data.sewerResults.length === 0) {
      this.doc.setFontSize(10);
      this.doc.text("Sin tramos de alcantarillado registrados.", 20, 40);
      return;
    }

    // Normative note
    this.doc.setFont("helvetica", "italic");
    this.doc.setFontSize(8);
    this.doc.setTextColor(80, 80, 80);
    this.doc.text(
      "Límites: V mín 0.6 m/s (autolimpieza) · V máx 3.0 m/s (erosión) — NCh 2702 · Pendiente 1%–15% — RIDAA Art. 5.4",
      20,
      40,
    );

    const rows: Row[] = data.sewerResults.map((r) => [
      r.tramo.nombre,
      r.tramo.longitudM.toFixed(1),
      r.tramo.pendientePercent.toFixed(1),
      String(r.tramo.diametroMm),
      String(r.tramo.uehAcumuladas),
      String(r.capacidadUEH),
      r.velocidadEstimadaMs.toFixed(3),
      r.isCapacidadOk ? "OK" : "EXCEDIDA",
      r.isVelocidadOk ? "OK" : "FUERA RANGO",
      r.isValid ? "CUMPLE" : "NO CUMPLE",
    ]);

    autoTable(this.doc, {
      startY: 48,
      head: [
        [
          "Tramo",
          "L (m)",
          "Pend. (%)",
          "Ø (mm)",
          "UEH acum.",
          "Cap. UEH",
          "V Manning (m/s)",
          "Capacidad",
          "Velocidad",
          "Estado",
        ],
      ],
      body: rows,
      theme: "grid",
      headStyles: { fillColor: DARK, textColor: 255, fontSize: 7.5 },
      styles: { fontSize: 7.5 },
      didParseCell: (hook) => {
        if (hook.section === "body" && hook.column.index === 9) {
          hook.cell.styles.textColor =
            (hook.cell.raw as string) === "CUMPLE" ? OK : WARN;
          hook.cell.styles.fontStyle = "bold";
        }
      },
      margin: { left: 10, right: 10 },
    });

    const allWarnings = data.sewerResults.flatMap((r) =>
      r.warnings.map((w) => `[${r.tramo.nombre}] ${w}`),
    );
    if (allWarnings.length > 0) this.renderWarnings(allWarnings);
  }

  // ── Cámaras de Inspección ─────────────────────────────────────────────────

  private renderCamaras(data: SanitarioMemoPayload) {
    this.doc.addPage();
    this.header("5. CÁMARAS DE INSPECCIÓN — COTAS TOPOGRÁFICAS");

    if (!data.camaraResults || data.camaraResults.length === 0) {
      this.doc.setFontSize(10);
      this.doc.text("Sin cámaras de inspección registradas.", 20, 40);
      return;
    }

    this.doc.setFont("helvetica", "italic");
    this.doc.setFontSize(8);
    this.doc.setTextColor(80, 80, 80);
    this.doc.text(
      "Algoritmo: CRE = CRS anterior − L × pend/100  ·  CRS = CRE − salto (2–4 cm)  ·  Altura = cotaTerreno − CRS — RIDAA",
      20,
      40,
    );

    const rows: Row[] = data.camaraResults.map((r) => [
      r.camara.nombre,
      r.camara.cotaTerreno.toFixed(3),
      r.cotaRadierEntrada.toFixed(3),
      r.cotaRadierSalida.toFixed(3),
      String(r.alturaMm),
      r.camara.pendientePercent.toFixed(1),
      r.camara.longitudM.toFixed(1),
      String(r.camara.diametroColectorMm),
      r.isValid ? "CUMPLE" : "NO CUMPLE",
    ]);

    autoTable(this.doc, {
      startY: 48,
      head: [
        [
          "Cámara",
          "Cota terreno",
          "CRE (m)",
          "CRS (m)",
          "H cámara (mm)",
          "Pend. (%)",
          "L tramo (m)",
          "Ø col. (mm)",
          "Estado",
        ],
      ],
      body: rows,
      theme: "grid",
      headStyles: { fillColor: DARK, textColor: 255, fontSize: 7.5 },
      styles: { fontSize: 7.5 },
      didParseCell: (hook) => {
        if (hook.section === "body" && hook.column.index === 8) {
          hook.cell.styles.textColor =
            (hook.cell.raw as string) === "CUMPLE" ? OK : WARN;
          hook.cell.styles.fontStyle = "bold";
        }
      },
      margin: { left: 10, right: 10 },
    });

    const allWarnings = data.camaraResults.flatMap((r) =>
      r.warnings.map((w) => `[${r.camara.nombre}] ${w}`),
    );
    if (allWarnings.length > 0) this.renderWarnings(allWarnings);
  }

  // ── BOM ──────────────────────────────────────────────────────────────────

  private renderBOM(bomData: BOMItemV1[]) {
    this.doc.addPage();
    this.header("6. CUBICACIÓN Y LISTA DE MATERIALES — NCh 1156");

    if (!bomData || bomData.length === 0) {
      this.doc.setFontSize(10);
      this.doc.text("No se registraron materiales en esta red.", 20, 40);
      return;
    }

    const rows: Row[] = bomData.map((item) => [
      String(item.code),
      String(item.description),
      String(item.unit),
      String(item.quantity),
    ]);

    autoTable(this.doc, {
      startY: 40,
      head: [["Código", "Descripción Técnica", "Unidad", "Cantidad"]],
      body: rows,
      theme: "grid",
      headStyles: { fillColor: DARK, textColor: 255, fontSize: 9 },
      styles: { fontSize: 9 },
      margin: { left: 20, right: 20 },
    });
  }

  // ── Conclusiones ──────────────────────────────────────────────────────────

  private renderConclusiones(data: SanitarioMemoPayload) {
    this.doc.addPage();
    this.header("7. CONCLUSIONES NORMATIVAS");

    const ap = data.redAPResult;
    const sewer = data.sewerResults;
    const ci = data.camaraResults;

    const resumen: Row[] = [];
    if (ap) {
      resumen.push([
        "Red Agua Potable",
        ap.isValid ? "CUMPLE" : "NO CUMPLE",
        ap.isValid
          ? "Todos los tramos dentro de límites DS N°50"
          : "Ver advertencias Sección 3",
      ]);
    }
    if (sewer && sewer.length > 0) {
      const ok = sewer.every((r) => r.isValid);
      resumen.push([
        "Alcantarillado — UEH",
        ok ? "CUMPLE" : "NO CUMPLE",
        ok
          ? "Capacidad RIDAA Anexo N°5 verificada"
          : "Ver advertencias Sección 4",
      ]);
    }
    if (ci && ci.length > 0) {
      const ok = ci.every((r) => r.isValid);
      resumen.push([
        "Cámaras Inspección",
        ok ? "CUMPLE" : "NO CUMPLE",
        ok
          ? "Alturas y pendientes dentro de rango RIDAA"
          : "Ver advertencias Sección 5",
      ]);
    }

    autoTable(this.doc, {
      startY: 40,
      head: [["Sistema", "Estado", "Observación"]],
      body: resumen,
      theme: "grid",
      headStyles: {
        fillColor: BLUE,
        textColor: 255,
        fontSize: 10,
        fontStyle: "bold",
      },
      styles: { fontSize: 9 },
      didParseCell: (hook) => {
        if (hook.section === "body" && hook.column.index === 1) {
          hook.cell.styles.textColor =
            (hook.cell.raw as string) === "CUMPLE" ? OK : WARN;
          hook.cell.styles.fontStyle = "bold";
        }
      },
      margin: { left: 20, right: 20 },
    });

    let y =
      (this.doc as unknown as { lastAutoTable: { finalY: number } })
        .lastAutoTable.finalY + 14;
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(60, 60, 60);
    const clausulas = [
      "Los cálculos han sido realizados conforme a NCh 2485, RIDAA DS N°50, NCh 2702 y la práctica sanitaria chilena vigente.",
      "El presente documento es de carácter referencial. Debe ser revisado y suscrito por un Ingeniero Civil habilitado antes de su presentación ante la SEREMI de Salud o SISS.",
      "Las presiones y velocidades calculadas corresponden a condiciones de régimen estacionario. El diseño sísmico del sistema de tuberías debe verificarse por separado conforme NCh 2745.",
    ];
    clausulas.forEach((c) => {
      if (y > 260) {
        this.doc.addPage();
        y = 30;
      }
      const lines = this.doc.splitTextToSize(`• ${c}`, 170);
      this.doc.text(lines, 20, y);
      y += lines.length * 5 + 4;
    });
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  private header(title: string) {
    this.doc.setFillColor(...BLUE);
    this.doc.rect(0, 0, 210, 28, "F");
    this.doc.setTextColor(255, 255, 255);
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(13);
    this.doc.text(title, 20, 19);
    this.doc.setTextColor(0, 0, 0);
  }

  private renderWarnings(warnings: string[]) {
    if (warnings.length === 0) return;
    let y =
      (this.doc as unknown as { lastAutoTable: { finalY: number } })
        .lastAutoTable?.finalY ?? 60;
    y += 8;
    if (y > 250) {
      this.doc.addPage();
      y = 30;
    }
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(...WARN);
    this.doc.text("Advertencias normativas:", 20, y);
    y += 6;
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(8);
    warnings.forEach((w) => {
      if (y > 270) {
        this.doc.addPage();
        y = 20;
      }
      const lines = this.doc.splitTextToSize(`• ${w}`, 168);
      this.doc.text(lines, 22, y);
      y += lines.length * 4.5 + 1;
    });
    this.doc.setTextColor(0, 0, 0);
  }

  private excepcionLabel(e: string): string {
    switch (e) {
      case "UN_ARTEFACTO":
        return "1 artefacto → QMP = QI";
      case "DOS_ARTEFACTOS":
        return "2 artefactos → QMP = ΣQI";
      case "FORMULA":
        return "Fórmula NCh 2485";
      case "TOP2":
        return "Top 2 QI (mayor que fórmula)";
      default:
        return e;
    }
  }
}
