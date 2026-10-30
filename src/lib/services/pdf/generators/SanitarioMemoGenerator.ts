import { BasePdfGenerator } from "./BasePdfGenerator";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { BOMItemV1 } from "@/types/engineering";
import type { ChequeoRIDAA, CuadroTramosAgua } from "@/lib/sanitario/ridaa";
import { renderTablaHallazgos } from "./tablaHallazgos";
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
  /**
   * Chequeos del proyecto contra el RIDAA (`verificarProyectoRIDAA`), los
   * mismos que se ven en pantalla. Lo que se ve en pantalla tiene que estar
   * en el documento que se firma, incluidos los «No cumple».
   */
  chequeosRIDAA?: ChequeoRIDAA[] | null;
  /**
   * Cuadro de cálculo por tramos (RIDAA Art. 52 b.e) declarado en el paso
   * Cálculo. Sin cuadro calculado no se imprime el capítulo 4.1.
   */
  cuadroTramos?: CuadroTramosAgua | null;
}

// ── Helper types ─────────────────────────────────────────────────────────────

type Row = string[];

const WARN: [number, number, number] = [220, 38, 38];
const OK: [number, number, number] = [22, 163, 74];

// ── Generator ───────────────────────────────────────────────────────────────

export class SanitarioMemoGenerator extends BasePdfGenerator<SanitarioMemoPayload> {
  public generate(data: SanitarioMemoPayload): jsPDF {
    const year = new Date().getFullYear();
    const docCode = data.projectId
      ? `PROY-${year}-SAN-${data.projectId.toUpperCase()}`
      : `TOOL-${year}-SAN-${crypto.randomUUID().substring(0, 8).toUpperCase()}`;

    this.renderCover(docCode, data);
    this.renderIndex(data);
    this.renderAntecedentes(data);
    this.renderQMP(data);
    this.renderRedAP(data);
    this.renderCuadroTramos(data);
    this.renderSewer(data);
    this.renderCamaras(data);
    this.renderBOM(data.bomData);
    this.renderVerificacionRIDAA(data);
    this.renderConclusiones(data);

    return this.doc;
  }

  // ── Portada ──────────────────────────────────────────────────────────────

  private renderCover(docCode: string, data: SanitarioMemoPayload) {
    // Brutalist shadow box — matches ElectricalMemoGenerator portada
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
    this.doc.text("MEMORIA EXPLICATIVA SANITARIA", 55, 50);

    this.doc.setDrawColor(0, 0, 0);
    this.doc.setLineWidth(1);
    this.doc.line(30, 54, 176, 54);

    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(18);
    this.doc.setTextColor(0, 0, 0);
    this.doc.text("MEMORIA EXPLICATIVA SANITARIA", 103, 80, {
      align: "center",
    });

    this.doc.setFontSize(10);
    this.doc.setTextColor(249, 115, 22);
    this.doc.text(
      "CUMPLIMIENTO NORMATIVO RIDAA · NCh 2485 · NCh 2702",
      103,
      92,
      { align: "center" },
    );

    this.doc.setTextColor(0, 0, 0);
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(9);
    this.doc.text(`CÓDIGO: ${docCode}`, 103, 106, { align: "center" });

    this.doc.setFontSize(10);
    this.doc.text(`PROYECTO: ${data.projectName.toUpperCase()}`, 103, 125, {
      align: "center",
    });
    this.doc.text(`MANDANTE: ${data.clientName.toUpperCase()}`, 103, 135, {
      align: "center",
    });
    this.doc.text(`DIRECCIÓN: ${data.location.address.toUpperCase()}`, 103, 145, {
      align: "center",
    });
    this.doc.text(`FECHA: ${data.date}`, 103, 155, { align: "center" });

    autoTable(this.doc, {
      startY: 210,
      head: [["REVISIÓN", "FECHA", "ELABORÓ", "REVISÓ"]],
      body: [
        [
          "A — EMISIÓN INICIAL",
          data.date,
          "ObraPro Chile",
          "PROFESIONAL RESPONSABLE",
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

  // ── Índice ───────────────────────────────────────────────────────────────

  private renderIndex(data: SanitarioMemoPayload) {
    this.doc.addPage();
    this.header("ÍNDICE DEL DOCUMENTO");
    const items = [
      ["1", "Memoria Descriptiva y Marco Normativo", "3"],
      ["2", "Antecedentes de Diseño y Entorno", "4"],
      ["3", "Cálculo QMP y Dimensionamiento Medidor (NCh 2485)", "5"],
      ["4", "Red de Agua Potable — Tramos y Pérdidas de Carga (4.1 cuadro por tramos, Art. 52 b.e, si se declaró)", "6"],
      ["5", "Red de Alcantarillado — Auditoría UEH (RIDAA Anexo N°5)", "7"],
      ["6", "Cámaras de Inspección — Cotas Topográficas", "8"],
      ["7", "Cubicación y Lista de Materiales", "9"],
      ["8", "Verificación contra el RIDAA (DS N°50)", "10"],
      ["9", "Conclusiones Normativas", "11"],
    ];
    autoTable(this.doc, {
      startY: 40,
      head: [["CAP.", "CONTENIDO", "PÁG."]],
      body: items,
      theme: "grid",
      headStyles: { font: "courier", fillColor: [0, 0, 0], textColor: 255, fontStyle: "bold", fontSize: 9 },
      styles: { font: "courier", fontSize: 9, cellPadding: 3, lineWidth: 1, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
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
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(10);
    this.doc.setTextColor(0, 0, 0);
    this.doc.text(`DIRECCIÓN DEL PROYECTO: ${data.location.address.toUpperCase()}`, 20, y);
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
    this.doc.setFont("courier", "normal");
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
      headStyles: { font: "courier", fillColor: [0, 0, 0], textColor: 255, fontStyle: "bold", fontSize: 9 },
      styles: { font: "courier", fontSize: 9, cellPadding: 3, lineWidth: 1, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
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
        font: "courier",
        fillColor: [0, 0, 0],
        textColor: 255,
        fontSize: 7.5,
        fontStyle: "bold",
      },
      styles: { font: "courier", fontSize: 7.5, cellPadding: 3, lineWidth: 1, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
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

  // ── 4.1 Cuadro por tramos (RIDAA Art. 52 b.e) ──────────────────────────────

  private renderCuadroTramos(data: SanitarioMemoPayload) {
    const c = data.cuadroTramos;
    if (!c || c.errores.length > 0 || c.filas.length === 0) return;
    this.doc.addPage();
    this.header("4.1 CUADRO DE CÁLCULO POR TRAMOS (RIDAA ART. 52 B.E)");

    autoTable(this.doc, {
      startY: 40,
      head: [
        [
          "Tramo",
          "L total (m)",
          "Q dis. (L/min)",
          "Ø int. (mm)",
          "v (m/s)",
          "v máx.",
          "j (m/m)",
          "ΔH acum. (m)",
          "P (m.c.a.)",
          "Vel.",
        ],
      ],
      body: c.filas.map((f) => [
        `${f.id} (${f.desde}-${f.hasta})`,
        f.longitudTotalM.toFixed(2),
        f.gastoDisenoLmin.toFixed(2),
        f.diametroInteriorMm.toFixed(2),
        f.velocidadMs.toFixed(2),
        f.velocidadMaxMs.toFixed(1),
        f.perdidaUnitaria.toFixed(3),
        f.perdidaAcumuladaMca.toFixed(2),
        f.presionMca.toFixed(2),
        f.estadoVelocidad === "CUMPLE" ? "CUMPLE" : "NO CUMPLE",
      ]),
      theme: "grid",
      headStyles: { font: "courier", fillColor: [0, 0, 0], textColor: 255, fontSize: 7.5, fontStyle: "bold" },
      styles: { font: "courier", fontSize: 7.5, cellPadding: 3, lineWidth: 1, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
      didParseCell: (hook) => {
        if (hook.section === "body" && hook.column.index === 9) {
          hook.cell.styles.textColor = (hook.cell.raw as string) === "CUMPLE" ? OK : WARN;
          hook.cell.styles.fontStyle = "bold";
        }
      },
      margin: { left: 10, right: 10 },
    });

    const r = c.resumen;
    const estado = { CUMPLE: "CUMPLE", NO_CUMPLE: "NO CUMPLE", VERIFICAR: "VERIFICAR" } as const;
    const lineas = [
      `Artefacto más desfavorable: nodo ${r.nodoCritico ?? "sin registro"}${
        r.presionMinimaMca !== null ? `, ${r.presionMinimaMca.toFixed(2)} m.c.a.` : ""
      } (recorrido ${r.recorridoCritico.join(" > ") || "sin registro"}).`,
      `Presión: ${estado[r.estadoPresion]}. Velocidad: ${estado[r.estadoVelocidad]}. Resultado: ${estado[r.estadoGeneral]}.`,
      ...r.pendientes,
    ];
    this.renderWarnings(lineas);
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
    this.doc.setFont("courier", "italic");
    this.doc.setFontSize(8);
    this.doc.setTextColor(80, 80, 80);
    this.doc.text(
      "LÍMITES: V MÍN 0.6 M/S (AUTOLIMPIEZA) · V MÁX 3.0 M/S (EROSIÓN) — NCh 2702 · PENDIENTE 1%–15% — RIDAA ART. 5.4",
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
      headStyles: { font: "courier", fillColor: [0, 0, 0], textColor: 255, fontStyle: "bold", fontSize: 7.5 },
      styles: { font: "courier", fontSize: 7.5, cellPadding: 3, lineWidth: 1, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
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

    this.doc.setFont("courier", "italic");
    this.doc.setFontSize(8);
    this.doc.setTextColor(80, 80, 80);
    this.doc.text(
      "ALGORITMO: CRE = CRS ANTERIOR − L × PEND/100  ·  CRS = CRE − SALTO (2–4 CM)  ·  ALTURA = COTATERRENO − CRS — RIDAA",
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
      headStyles: { font: "courier", fillColor: [0, 0, 0], textColor: 255, fontStyle: "bold", fontSize: 7.5 },
      styles: { font: "courier", fontSize: 7.5, cellPadding: 3, lineWidth: 1, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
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
      headStyles: { font: "courier", fillColor: [0, 0, 0], textColor: 255, fontStyle: "bold", fontSize: 9 },
      styles: { font: "courier", fontSize: 9, cellPadding: 3, lineWidth: 1, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
      margin: { left: 20, right: 20 },
    });
  }

  // ── Conclusiones ──────────────────────────────────────────────────────────

  // ── Verificación contra el RIDAA ──────────────────────────────────────────

  private renderVerificacionRIDAA(data: SanitarioMemoPayload) {
    this.doc.addPage();
    this.header("7. VERIFICACIÓN CONTRA EL RIDAA (DS N°50)");

    const chequeos = data.chequeosRIDAA ?? [];
    if (chequeos.length === 0) {
      this.doc.setFont("courier", "normal");
      this.doc.setFontSize(9);
      this.doc.setTextColor(WARN[0], WARN[1], WARN[2]);
      const l = this.doc.splitTextToSize(
        "La verificación contra el RIDAA no se ejecutó para este documento. Sin ella, la memoria no acredita cumplimiento de los artículos y anexos del DS N°50.",
        170,
      );
      this.doc.text(l, 20, 40);
      this.doc.setTextColor(0, 0, 0);
      return;
    }

    const etiqueta = {
      CUMPLE: "CUMPLE",
      NO_CUMPLE: "NO CUMPLE",
      ADVERTENCIA: "VERIFICAR",
      INFO: "DATO",
    } as const;
    // Los «No cumple» van primero: no se esconden al final del listado.
    const orden = { NO_CUMPLE: 0, ADVERTENCIA: 1, CUMPLE: 2, INFO: 3 } as const;
    const filas: Row[] = [...chequeos]
      .sort((a, b) => orden[a.estado] - orden[b.estado])
      .map((c) => [etiqueta[c.estado], c.titulo, c.detalle, c.referencia]);

    const noCumple = chequeos.filter((c) => c.estado === "NO_CUMPLE").length;
    const porVerificar = chequeos.filter(
      (c) => c.estado === "ADVERTENCIA",
    ).length;
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(60, 60, 60);
    const intro = this.doc.splitTextToSize(
      `Se evaluaron ${chequeos.length} puntos del proyecto contra el RIDAA (DS MOP N°50) y sus anexos: ${noCumple} no se cumplen y ${porVerificar} quedan por verificar. Los puntos «VERIFICAR» requieren confirmación del proyectista antes de presentar el proyecto; «DATO» es información de apoyo, no un resultado.`,
      170,
    );
    this.doc.text(intro, 20, 34);
    this.doc.setTextColor(0, 0, 0);

    renderTablaHallazgos(this.doc, {
      titulo: "Resultado por exigencia",
      headers: ["Estado", "Verificación", "Detalle", "Referencia"],
      anchos: [20, 42, 80, 28],
      filas,
      columnaEstado: 0,
      y: 34 + intro.length * 4.2 + 8,
      fontSize: 7.5,
    });
  }

  private renderConclusiones(data: SanitarioMemoPayload) {
    this.doc.addPage();
    this.header("8. CONCLUSIONES NORMATIVAS");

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

    const chequeos = data.chequeosRIDAA;
    if (chequeos && chequeos.length > 0) {
      const noCumple = chequeos.filter((c) => c.estado === "NO_CUMPLE").length;
      const porVerificar = chequeos.filter(
        (c) => c.estado === "ADVERTENCIA",
      ).length;
      resumen.push([
        "Verificación RIDAA (artículos y anexos)",
        noCumple > 0 ? "NO CUMPLE" : "CUMPLE",
        noCumple > 0
          ? `${noCumple} exigencia(s) no se cumplen — ver Sección 7`
          : porVerificar > 0
            ? `${porVerificar} punto(s) por verificar — ver Sección 7`
            : "Sin observaciones — ver Sección 7",
      ]);
    } else {
      resumen.push([
        "Verificación RIDAA (artículos y anexos)",
        "NO CUMPLE",
        "No se ejecutó la verificación: este documento no acredita cumplimiento del RIDAA",
      ]);
    }

    autoTable(this.doc, {
      startY: 40,
      head: [["Sistema", "Estado", "Observación"]],
      body: resumen,
      theme: "grid",
      headStyles: {
        font: "courier",
        fillColor: [0, 0, 0],
        textColor: 255,
        fontSize: 10,
        fontStyle: "bold",
      },
      styles: { font: "courier", fontSize: 9, cellPadding: 3, lineWidth: 1, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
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
    this.doc.setFont("courier", "normal");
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
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(10);
    this.doc.setTextColor(249, 115, 22);
    this.doc.text("OBRAPRO /", 20, 20);
    this.doc.setTextColor(0, 0, 0);
    this.doc.text(title.toUpperCase(), 45, 20);
    this.doc.setDrawColor(0, 0, 0);
    this.doc.setLineWidth(1);
    this.doc.line(20, 24, 190, 24);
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
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(...WARN);
    this.doc.text("ADVERTENCIAS NORMATIVAS:", 20, y);
    y += 6;
    this.doc.setFont("courier", "normal");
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
