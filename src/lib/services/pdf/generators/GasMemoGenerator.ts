import { BasePdfGenerator } from "./BasePdfGenerator";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { BOMItemV1 } from "@/types/engineering";
import type { GasAuditResult } from "@/lib/engines/gas";
import { LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII } from "@/lib/engines/gas";
import type { GasNetworkResult } from "@/lib/domain/gas/types";
import type { ResumenEquipoGLP } from "@/lib/gas/ds66";

const WARN: [number, number, number] = [220, 38, 38];
const OK: [number, number, number] = [22, 163, 74];
const NEUTRO: [number, number, number] = [60, 60, 60];

/**
 * Estado de pérdida de presión. La Tabla VIII (pérdida admisible) es imagen
 * del Diario Oficial y no está contrastada: bajo la referencia es VERIFICAR,
 * nunca CUMPLE; sobre ella, SUPERA REF.
 */
function estadoTramoPdf(valido: boolean): string {
  if (!valido) return "SUPERA REF.";
  return LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII ? "CUMPLE" : "VERIFICAR";
}
const excedeAlgo = (warnings: string[]) =>
  warnings.some((w) => !w.startsWith("VERIFICAR_"));
const colorEstadoPdf = (estado: string): [number, number, number] =>
  estado === "CUMPLE" ? OK : estado === "VERIFICAR" ? NEUTRO : WARN;

export interface GasMemoPayload {
  projectId?: string;
  projectName: string;
  clientName: string;
  location: { lat: string; lng: string; address: string };
  date: string;
  /**
   * Profesional que elabora la memoria. Si no viene, se firma con el nombre
   * del sistema. Objetivo a futuro: exigirlo con nombre/RUT/registro SEC como
   * ya lo hace ElectricalMemoGenerator.
   */
  profesional?: string;
  bomData: BOMItemV1[];
  isometricDataUri?: string;
  /** Legacy — usado por MemoriaGas.tsx hasta migración completa */
  auditResult?: GasAuditResult | null;
  /** Nuevo — resultado DDD con QMS y camino crítico correcto */
  networkResult?: GasNetworkResult | null;
  /** Equipo de cilindros GLP dimensionado según DS 66 arts. 62–66 (método normativo). */
  equipoGLP?: ResumenEquipoGLP | null;
}

export class GasMemoGenerator extends BasePdfGenerator<GasMemoPayload> {
  public generate(data: GasMemoPayload): jsPDF {
    const year = new Date().getFullYear();
    const docCode = data.projectId
      ? `PROY-${year}-GAS-${data.projectId.toUpperCase()}`
      : `TOOL-${year}-GAS-${crypto.randomUUID().substring(0, 8).toUpperCase()}`;

    this.renderCoverPage(docCode, data);
    this.renderIndex(data);
    this.renderIntroduction(data);
    this.renderMarcoNormativo();
    this.renderBasesDiseno(data.networkResult ?? null);

    // Secciones del nuevo motor DDD (si están disponibles)
    if (data.networkResult) {
      this.renderQMS(data.networkResult);
      this.renderRedGas(data.networkResult);
    } else if (data.auditResult) {
      this.renderCalculosLegacy(data.auditResult);
    }
    if (data.equipoGLP) this.renderEquipoGLP(data.equipoGLP);

    if (data.isometricDataUri) this.renderIsometrico(data.isometricDataUri);
    this.renderTablasTecnicas(data.bomData);
    this.renderValidacion(data);
    this.renderConclusiones(data);

    return this.doc;
  }

  private renderCoverPage(docCode: string, data: GasMemoPayload) {
    // Brutalist shadow box — matches ElectricalMemoGenerator portada
    this.doc.setFillColor(17, 24, 39); // shadow
    this.doc.rect(24, 34, 166, 230, "F");
    this.doc.setFillColor(255, 255, 255); // main box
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
    this.doc.text("MEMORIA TÉCNICA DE GAS", 55, 50);

    this.doc.setDrawColor(0, 0, 0);
    this.doc.setLineWidth(1);
    this.doc.line(30, 54, 176, 54);

    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(20);
    this.doc.setTextColor(0, 0, 0);
    this.doc.text("MEMORIA TÉCNICA DE GAS", 103, 80, { align: "center" });

    this.doc.setFontSize(11);
    this.doc.setTextColor(249, 115, 22);
    this.doc.text("CUMPLIMIENTO ESTRICTO DS N°66/2007 SEC", 103, 92, {
      align: "center",
    });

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
    this.doc.text(`FECHA DE EMISIÓN: ${data.date}`, 103, 145, {
      align: "center",
    });

    autoTable(this.doc, {
      startY: 210,
      head: [["REVISIÓN", "FECHA", "ELABORÓ", "REVISÓ", "APROBÓ"]],
      body: [
        [
          "A (EMISIÓN INICIAL)",
          data.date,
          data.profesional ?? "ObraPro Chile",
          "COORDINADOR ESPECIALIDADES",
          "ITO/RTO",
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

  // ── Portada ──────────────────────────────────────────────────────────────────

  private renderIndex(data: GasMemoPayload) {
    this.doc.addPage();
    this.header("ÍNDICE DEL DOCUMENTO");
    const items = [
      ["1", "Introducción y antecedentes", "3"],
      ["2", "Marco normativo DS N°66/2007 SEC", "3"],
      ["3", "Bases y criterios de diseño (Renouard BP)", "4"],
      ["4", "Caudal Máximo Simultáneo (QMS)", "5"],
      ["5", "Cálculo hidráulico — red de tuberías", "6"],
      ...(data.equipoGLP
        ? [["6", "Equipo de cilindros GLP (DS N°66 arts. 62–66)", "7"]]
        : []),
      ["7", "Cubicación y lista de materiales", "8"],
      ["8", "Validación y conclusiones normativas", "9"],
    ];
    autoTable(this.doc, {
      startY: 40,
      head: [["CAP.", "CONTENIDO", "PÁG."]],
      body: items,
      theme: "grid",
      headStyles: {
        font: "courier",
        fillColor: [0, 0, 0],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 9,
      },
      styles: {
        font: "courier",
        fontSize: 9,
        cellPadding: 3,
        lineWidth: 1,
        lineColor: [0, 0, 0],
        textColor: [0, 0, 0],
      },
      columnStyles: {
        0: { cellWidth: 12 },
        2: { cellWidth: 12, halign: "center" },
      },
      margin: { left: 20, right: 20 },
    });

    let y =
      (this.doc as unknown as { lastAutoTable: { finalY: number } })
        .lastAutoTable.finalY + 10;
    this.doc.setFontSize(8);
    this.doc.setTextColor(80, 80, 80);
    [
      "DS N°66/2007 — Reglamento de Instalaciones Interiores y Medidores de Gas (SEC)",
      "Fórmula Renouard BP (lineal): ΔP(mmCa) = 232000 × d × L_eq × Q^1.82 / D^4.82",
      "Límites ΔP según Tabla VIII del DS N°66 (45.2.9 c.1 y d); valores de diseño adoptados: GLP ≤ 150 Pa · GN ≤ 120 Pa — confirmar contra la tabla del Diario Oficial",
      "Velocidad en red BP ≤ 20 m/s (resguardo de diseño; DS N°66 45.2.9 d fija 40 m/s sobre la presión de abastecimiento directo)",
      "Longitudes equivalentes accesorios: Tabla IX DS N°66",
    ].forEach((n) => {
      this.doc.text(`• ${n}`, 22, y);
      y += 5;
    });
    this.doc.setTextColor(0, 0, 0);
  }

  private renderIntroduction(data: GasMemoPayload) {
    this.doc.addPage();
    this.header("1. INTRODUCCIÓN Y ANTECEDENTES");
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(10);
    const nr = data.networkResult;
    const lines = [
      `PROYECTO: ${data.projectName.toUpperCase()}`,
      `MANDANTE: ${data.clientName.toUpperCase()}`,
      `DIRECCIÓN: ${data.location.address.toUpperCase()}`,
      `Coordenadas: Lat ${data.location.lat}  Lng ${data.location.lng}`,
      nr
        ? `Tipo de gas: ${nr.gasType === "GLP" ? "Gas Licuado de Petróleo (GLP)" : nr.gasType === "GN" ? "Gas Natural (GN)" : "Gas de Ciudad (GC)"}`
        : "",
      nr
        ? `Comuna de diseño: ${nr.comuna || "—"}  ·  T° diseño: ${nr.temperaturaDisenoCelsius}°C`
        : "",
      nr
        ? `Método longitudes equivalentes: ${nr.metodoFittings === "TABLA_IX" ? "Tabla IX DS N°66" : nr.metodoFittings === "FACTOR_20PCT" ? "Supuesto de diseño: se asumió +20 % de longitud física" : "Longitud real ingresada por tramo"}`
        : "",
    ].filter(Boolean);

    let y = 40;
    lines.forEach((l) => {
      this.doc.text(l, 20, y);
      y += 7;
    });
  }

  private renderMarcoNormativo() {
    this.doc.addPage();
    this.header("2. MARCO NORMATIVO DS N°66/2007 SEC");
    autoTable(this.doc, {
      startY: 40,
      head: [["Referencia", "Contenido normativo"]],
      body: [
        [
          "DS N°66/2007 Art. 3",
          "Definiciones: densidad relativa, presión nominal, baja presión (BP ≤ 50 mbar)",
        ],
        [
          "DS N°66/2007 Art. 61",
          "Clasificación de artefactos: Tipo A (sin evacuación propia), Tipo B y Tipo C",
        ],
        [
          "DS N°66/2007 Art. 70.2.1 (Tabla XX)",
          "Recintos con artefactos Tipo A — volumen mínimo (criterio provisional): V_min (m³) = P (kW) − 8  [para P > 16 kW]",
        ],
        [
          "DS N°66/2007 Art. 70.2.2 (Tabla XXI)",
          "Celosías de ventilación (criterio provisional): A_min (cm²) = P×4 (directa) / P×5 (indirecta)  [para P > 25 kW]",
        ],
        [
          "DS N°66/2007 Art. 72",
          "Límite de pérdida de presión en red BP: GLP ≤ 150 Pa · GN ≤ 120 Pa",
        ],
        [
          "DS N°66/2007 Art. 75",
          "Velocidad máxima en red de baja presión: 20 m/s",
        ],
        [
          "DS N°66/2007 · Renouard BP",
          "Fórmula Renouard BP: ΔP(mmCa) = 232000 × d × Leq × Q^1.82 / D^4.82",
        ],
        [
          "DS N°66/2007 Tabla IX",
          "Relaciones L/D para longitudes equivalentes de accesorios",
        ],
        [
          "DS N°66/2007 Anexo B",
          "Tasas de vaporización de GLP por temperatura y tipo de recipiente",
        ],
        [
          "DS N°20 MINECON",
          "Características GN en Chile: densidad relativa d = 0,59 (base cálculo Renouard GN)",
        ],
      ],
      theme: "grid",
      headStyles: {
        font: "courier",
        fillColor: [0, 0, 0],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 9,
      },
      styles: {
        font: "courier",
        fontSize: 8.5,
        cellPadding: 3,
        lineWidth: 1,
        lineColor: [0, 0, 0],
        textColor: [0, 0, 0],
      },
      margin: { left: 20, right: 20 },
    });
  }

  private renderBasesDiseno(nr: GasNetworkResult | null) {
    this.doc.addPage();
    this.header("3. BASES Y CRITERIOS DE DISEÑO");
    if (!nr) {
      this.doc.setFontSize(9);
      this.doc.text("Sin parámetros de diseño calculados.", 20, 40);
      return;
    }
    autoTable(this.doc, {
      startY: 40,
      head: [["Parámetro", "Valor", "Referencia"]],
      body: [
        ["Tipo de gas", nr.gasType, "DS N°66 Art. 3"],
        ["Presión nominal", `${nr.presionNominalMbar} mbar`, "DS N°66 Art. 3"],
        [
          "ΔP máximo permitido",
          `${nr.deltaPMaxPermitidoPa} Pa (${nr.deltaPMaxPermitidoMbar} mbar)`,
          "DS N°66 Art. 72",
        ],
        ["Velocidad máxima", "20 m/s", "DS N°66 Art. 75"],
        ["Fórmula hidráulica", "Renouard BP lineal (DS N°66)", "—"],
        [
          "Temperatura diseño",
          `${nr.temperaturaDisenoCelsius}°C`,
          `DS N°66 Anexo B · ${nr.comuna || "—"}`,
        ],
        [
          "Método accesorios",
          nr.metodoFittings === "TABLA_IX"
            ? "Tabla IX DS N°66"
            : nr.metodoFittings === "FACTOR_20PCT"
              ? "Supuesto de diseño: +20 % de la longitud física por tramo"
              : "Longitud equivalente real ingresada por tramo",
          "DS N°66 Tabla IX",
        ],
      ],
      theme: "grid",
      headStyles: {
        font: "courier",
        fillColor: [0, 0, 0],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 9,
      },
      styles: {
        font: "courier",
        fontSize: 9,
        cellPadding: 3,
        lineWidth: 1,
        lineColor: [0, 0, 0],
        textColor: [0, 0, 0],
      },
      margin: { left: 20, right: 20 },
    });
  }

  // ── QMS ──────────────────────────────────────────────────────────────────────

  private renderQMS(nr: GasNetworkResult) {
    this.doc.addPage();
    this.header("4. CAUDAL MÁXIMO SIMULTÁNEO (QMS)");
    if (!nr.qmsResult) {
      this.doc.setFontSize(9);
      this.doc.text("Sin artefactos registrados.", 20, 40);
      return;
    }
    const { artefactosOrdenados, factoresPorArtefacto, caudalSimultaneoM3h } =
      nr.qmsResult;
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(60, 60, 60);
    this.doc.text(
      "MÉTODO: Σ(Q_I × F_I), F₁=1.00 · F₂=0.75 · F₃=0.50 · F₄+=0.25 — DS N°66",
      20,
      40,
    );

    const rows = artefactosOrdenados.map((a, i) => [
      a.nombre,
      a.potenciaKw.toFixed(1),
      (a.caudalM3h ?? 0).toFixed(4),
      `${(factoresPorArtefacto[i] * 100).toFixed(0)}%`,
      ((a.caudalM3h ?? 0) * factoresPorArtefacto[i]).toFixed(4),
    ]);

    autoTable(this.doc, {
      startY: 46,
      head: [
        [
          "Artefacto",
          "Potencia (kW)",
          "Q unitario (m³/h)",
          "Factor simult.",
          "Q contrib. (m³/h)",
        ],
      ],
      body: rows,
      foot: [["", "", "", "QMS TOTAL:", caudalSimultaneoM3h.toFixed(4)]],
      theme: "grid",
      headStyles: {
        font: "courier",
        fillColor: [0, 0, 0],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 8,
      },
      footStyles: {
        font: "courier",
        fillColor: [0, 0, 0],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 8.5,
      },
      styles: {
        font: "courier",
        fontSize: 8.5,
        cellPadding: 3,
        lineWidth: 1,
        lineColor: [0, 0, 0],
        textColor: [0, 0, 0],
      },
      margin: { left: 20, right: 20 },
    });
    this.doc.setTextColor(0, 0, 0);
  }

  // ── Red de tuberías ───────────────────────────────────────────────────────────

  private renderRedGas(nr: GasNetworkResult) {
    this.doc.addPage();
    this.header("5. CÁLCULO HIDRÁULICO — RED DE TUBERÍAS");
    if (nr.tramoResults.length === 0) {
      this.doc.setFontSize(9);
      this.doc.text("Sin tramos registrados.", 20, 40);
      return;
    }

    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(8);
    this.doc.setTextColor(60, 60, 60);
    this.doc.text(
      `ΔP RECORRIDO CRÍTICO: ${(nr.deltaPTotalMbar * 100).toFixed(1)} PA / REFERENCIA: ${nr.deltaPMaxPermitidoPa} PA   |   ${nr.recorridoCritico ? `RECORRIDO: ${nr.recorridoCritico.nodos.join("-")}` : `TRAMO CRÍTICO: ${nr.tramoCriticoId ?? "—"}`}`,
      20,
      40,
    );

    // Filtro defensivo: excluir filas vacías (L=0, Q=0, Ø=0) — los validators ya lo hacen,
    // pero este guard evita que filas malformadas de Firestore lleguen al PDF.
    const cleanRows = nr.tramoResults.filter(
      (r) =>
        r.tramo.longitudFisicaM > 0 &&
        r.tramo.caudalM3h > 0 &&
        r.tramo.diametroInteriorMm > 0,
    );

    const rows = cleanRows.map((r) => [
      r.tramo.desde && r.tramo.hasta
        ? `${r.tramo.nombre} (${r.tramo.desde}-${r.tramo.hasta})${r.enRecorridoCritico && nr.modoAcumulacion === "recorrido" ? " *" : ""}`
        : r.tramo.nombre,
      r.tramo.longitudFisicaM.toFixed(1),
      r.leqFittingsM.toFixed(2),
      r.longitudEfectivaM.toFixed(2),
      r.tramo.diametroInteriorMm.toFixed(2),
      r.tramo.caudalM3h.toFixed(4),
      r.velocidadMs.toFixed(2),
      (r.deltaPMbar * 100).toFixed(2),
      (r.deltaPAcumMbar * 100).toFixed(2),
      estadoTramoPdf(!excedeAlgo(r.warnings)),
    ]);

    autoTable(this.doc, {
      startY: 46,
      head: [
        [
          "Tramo",
          "L fís. (m)",
          "Leq acc. (m)",
          "Lef (m)",
          "Ø int. (mm)",
          "Q (m³/h)",
          "V (m/s)",
          "ΔP (Pa)",
          "ΔP recorrido (Pa)",
          "Estado",
        ],
      ],
      body: rows,
      theme: "grid",
      headStyles: {
        font: "courier",
        fillColor: [0, 0, 0],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 7,
      },
      styles: {
        font: "courier",
        fontSize: 7.5,
        cellPadding: 3,
        lineWidth: 1,
        lineColor: [0, 0, 0],
        textColor: [0, 0, 0],
      },
      didParseCell: (hook) => {
        if (hook.section === "body" && hook.column.index === 9) {
          hook.cell.styles.textColor = colorEstadoPdf(hook.cell.raw as string);
          hook.cell.styles.fontStyle = "bold";
        }
      },
      margin: { left: 10, right: 10 },
    });

    const allW = cleanRows.flatMap((r) =>
      r.warnings.map((w) => `[${r.tramo.nombre}] ${w}`),
    );
    if (allW.length) this.renderWarnings(allW);
  }

  // ── Equipo de cilindros GLP (DS 66 arts. 62–66) ───────────────────────────────

  private renderEquipoGLP(r: ResumenEquipoGLP) {
    this.doc.addPage();
    this.header("6. EQUIPO DE CILINDROS GLP — DS N°66 ARTS. 62 A 66");
    autoTable(this.doc, {
      startY: 40,
      head: [["Parámetro", "Valor", "Referencia"]],
      body: r.filas,
      theme: "grid",
      headStyles: {
        font: "courier",
        fillColor: [0, 0, 0],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 9,
      },
      styles: {
        font: "courier",
        fontSize: 9,
        cellPadding: 3,
        lineWidth: 1,
        lineColor: [0, 0, 0],
        textColor: [0, 0, 0],
      },
      margin: { left: 20, right: 20 },
    });
    const notas = [...r.observaciones];
    if (!r.contrastado) {
      notas.unshift(
        "RESULTADO ESTIMATIVO: las Tablas XVI a XIX, las temperaturas por comuna y la fórmula f.7 no han sido contrastadas con el Diario Oficial (19-07-2007, pp. 37–38). Verificar antes de presentar a la SEC.",
      );
    }
    if (notas.length) this.renderWarnings(notas);
  }

  // ── Legacy (MemoriaGas.tsx) ───────────────────────────────────────────────────

  private renderCalculosLegacy(audit: GasAuditResult) {
    this.doc.addPage();
    this.header("5. CÁLCULO HIDRÁULICO (MODO LEGADO)");
    autoTable(this.doc, {
      startY: 40,
      head: [
        ["ID Tramo", "L. efec. (m)", "Leq acc. (m)", "ΔP (mbar)", "Estado"],
      ],
      body: audit.sections.map((s) => [
        s.id,
        s.totalLengthMeters.toFixed(1),
        s.equivalentLengthMeters.toFixed(1),
        s.pressureDropMbar.toFixed(4),
        estadoTramoPdf(s.isValid),
      ]),
      theme: "grid",
      headStyles: {
        font: "courier",
        fillColor: [0, 0, 0],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 9,
      },
      styles: {
        font: "courier",
        fontSize: 9,
        cellPadding: 3,
        lineWidth: 1,
        lineColor: [0, 0, 0],
        textColor: [0, 0, 0],
      },
      margin: { left: 20, right: 20 },
    });
  }

  // ── BOM ──────────────────────────────────────────────────────────────────────

  private renderTablasTecnicas(bomData: BOMItemV1[]) {
    this.doc.addPage();
    this.header("7. CUBICACIÓN Y LISTA DE MATERIALES");
    if (!bomData || bomData.length === 0) {
      this.doc.setFontSize(9);
      this.doc.text("No se registraron materiales en esta red.", 20, 40);
      return;
    }
    autoTable(this.doc, {
      startY: 40,
      head: [["Código", "Descripción Técnica", "Unidad", "Cantidad"]],
      body: bomData.map((i) => [
        String(i.code),
        String(i.description),
        String(i.unit),
        String(i.quantity),
      ]),
      theme: "grid",
      headStyles: {
        font: "courier",
        fillColor: [0, 0, 0],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 9,
      },
      styles: {
        font: "courier",
        fontSize: 9,
        cellPadding: 3,
        lineWidth: 1,
        lineColor: [0, 0, 0],
        textColor: [0, 0, 0],
      },
      margin: { left: 20, right: 20 },
    });
  }

  private renderIsometrico(dataUri: string) {
    this.doc.addPage();
    this.header("ESQUEMA ISOMÉTRICO");
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(9);
    this.doc.text(
      "DIAGRAMA REFERENCIAL GENERADO A PARTIR DE LA MEMORIA DE CÁLCULO:",
      20,
      38,
    );
    this.doc.addImage(dataUri, "PNG", 20, 45, 170, 85);
  }

  // ── Validación y conclusiones ─────────────────────────────────────────────────

  private renderValidacion(data: GasMemoPayload) {
    this.doc.addPage();
    this.header("8. VALIDACIÓN Y CONCLUSIONES NORMATIVAS");
    const nr = data.networkResult;
    const audit = data.auditResult;
    const isValid = nr ? nr.isValid : (audit?.isValid ?? false);
    const allWarnings = nr ? nr.warnings : (audit?.globalWarnings ?? []);
    const total = nr
      ? `${nr.deltaPTotalPa.toFixed(1)} Pa (${nr.deltaPTotalMbar.toFixed(4)} mbar)`
      : audit
        ? `${(audit.totalPressureDropMbar * 100).toFixed(1)} Pa`
        : "—";
    const limite = nr
      ? `${nr.deltaPMaxPermitidoPa} Pa (${nr.deltaPMaxPermitidoMbar} mbar)`
      : audit
        ? `${(audit.maxAllowedDropMbar * 100).toFixed(0)} Pa`
        : "-";

    /**
     * Nota OBLIGATORIA (Parte D). Se imprime DESPUES de la tabla, para no
     * pisarla. Mientras la bandera siga en false, la perdida de carga admisible
     * del gas (120/150 Pa) NO esta verificada: la Tabla VIII del DS N°66 es una
     * imagen del Diario Oficial del 19-07-2007 y no esta en el texto de la BCN.
     * Una memoria no puede afirmar que cumple un limite que no se verifico,
     * asi que el PDF lo declara.
     */
    const notaLimitePendiente = !LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII;
    const estadoGlobal = estadoTramoPdf(
      nr
        ? !excedeAlgo(nr.warnings) &&
            nr.tramoResults.every((r) => !excedeAlgo(r.warnings))
        : isValid,
    );

    autoTable(this.doc, {
      startY: 40,
      head: [["Ítem verificado", "Resultado", "Norma"]],
      body: [
        ["ΔP total camino crítico", total, "DS N°66 Art. 72"],
        ["Límite normativo", limite, "DS N°66 Art. 72"],
        [
          "Velocidad máxima",
          nr
            ? `${Math.max(...nr.tramoResults.map((r) => r.velocidadMs), 0).toFixed(2)} m/s`
            : "—",
          "DS N°66 Art. 75",
        ],
        ["Estado global", estadoGlobal, "DS N°66/2007"],
      ],
      theme: "grid",
      headStyles: {
        font: "courier",
        fillColor: [0, 0, 0],
        textColor: 255,
        fontStyle: "bold",
        fontSize: 9,
      },
      styles: {
        font: "courier",
        fontSize: 9,
        cellPadding: 3,
        lineWidth: 1,
        lineColor: [0, 0, 0],
        textColor: [0, 0, 0],
      },
      didParseCell: (hook) => {
        if (
          hook.section === "body" &&
          hook.column.index === 1 &&
          hook.row.index === 3
        ) {
          hook.cell.styles.textColor = colorEstadoPdf(estadoGlobal);
          hook.cell.styles.fontStyle = "bold";
        }
      },
      margin: { left: 20, right: 20 },
    });

    if (notaLimitePendiente) {
      let yAviso =
        (this.doc as unknown as { lastAutoTable: { finalY: number } })
          .lastAutoTable?.finalY ?? 40;
      yAviso += 10;
      if (yAviso > 240) {
        this.doc.addPage();
        yAviso = 30;
      }
      this.doc.setFont("courier", "bold");
      this.doc.setFontSize(8.5);
      this.doc.setTextColor(...WARN);
      this.doc.text(
        "LIMITE DE PERDIDA DE CARGA ADMISIBLE: NO VERIFICADO",
        20,
        yAviso,
      );
      yAviso += 6;
      this.doc.setFont("courier", "normal");
      this.doc.setFontSize(8);
      const aviso = this.doc.splitTextToSize(
        "La perdida de carga admisible (120/150 Pa) NO pudo contrastarse con la Tabla VIII del DS N°66: es una imagen del Diario Oficial del 19-07-2007 y no esta disponible en el texto oficial. El valor consignado proviene del calculo y NO constituye verificacion de cumplimiento. La discrepancia entre 1,0 y 1,4 mbar queda pendiente de confirmar con la tabla original antes de declarar el proyecto ante la SEC.",
        170,
      );
      this.doc.text(aviso, 20, yAviso);
      this.doc.setTextColor(0, 0, 0);
    }

    if (allWarnings.length) this.renderWarnings(allWarnings);

    let y =
      (this.doc as unknown as { lastAutoTable: { finalY: number } })
        .lastAutoTable?.finalY ?? 120;
    y += 12;
    if (y > 240) {
      this.doc.addPage();
      y = 30;
    }
    this.doc.setFont("courier", "normal");
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(60, 60, 60);
    [
      "LOS CÁLCULOS HAN SIDO REALIZADOS CONFORME AL DS N°66/2007 DE LA SEC CHILE USANDO LA FÓRMULA 2 DE RENOUARD PARA BAJA PRESIÓN.",
      "DEBE SER REVISADO Y SUSCRITO POR UN INSTALADOR DE GAS CLASE A O B HABILITADO ANTE LA SEC ANTES DE SU EJECUCIÓN.",
      "LAS PRUEBAS DE HERMETICIDAD (ENSAYO DE PRESIÓN) DEBEN REALIZARSE CONFORME AL DS N°66 ART. 86 ANTES DE PONER EN SERVICIO.",
    ].forEach((c) => {
      const lines = this.doc.splitTextToSize(`• ${c}`, 170);
      this.doc.text(lines, 20, y);
      y += lines.length * 5 + 3;
    });
    this.doc.setTextColor(0, 0, 0);
  }

  private renderConclusiones(_data: GasMemoPayload) {
    /* incluido en renderValidacion */
  }

  // ── Helpers ───────────────────────────────────────────────────────────────────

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
    if (!warnings.length) return;
    let y =
      (this.doc as unknown as { lastAutoTable: { finalY: number } })
        .lastAutoTable?.finalY ?? 60;
    y += 8;
    if (y > 255) {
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
}
