/**
 * memoriaTemplate.ts
 * Motor de exportación PDF profesional — ObraPro Chile
 * Usado por: sanitario, gas, térmico, estructural
 */
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { IVA_TASA } from "@/lib/kernel/constants/tributario";

// ── Types ──────────────────────────────────────────────────────────────────────

export interface MemoKPI {
  label: string;
  value: string;
  sub?: string;
  ok?: boolean;
}

export interface MemoCapitulo {
  orden: number;
  titulo: string;
  contenido: string;
}

export interface MemoComputo {
  item: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitarioCLP: number;
}

export interface MemoriaPDFConfig {
  tituloDocumento: string; // "MEMORIA EXPLICATIVA — INST. SANITARIAS"
  normativa: string; // "RIDAA / NCh 2485"
  especialidadBadge: string; // "SANITARIO"
  color: [number, number, number];

  codigoDocumento: string;
  revision: string;
  fechaEmision: string;
  calculista: string;
  rutCalculista: string;
  registroSEREMI: string;
  receptorITO: string;

  nombreProyecto: string;
  mandante: string;
  direccion: string;
  datosExtra?: { label: string; value: string }[];

  kpis?: MemoKPI[];
  capitulos: MemoCapitulo[];
  computos: MemoComputo[];

  filename: string;
}

// ── Helper ─────────────────────────────────────────────────────────────────────

function lighten(c: number, amt = 220): number {
  return Math.min(255, c + amt);
}

// ── Main export ─────────────────────────────────────────────────────────────────

export async function exportMemoriaPDF(cfg: MemoriaPDFConfig): Promise<void> {
  const doc = new jsPDF({ format: "letter", unit: "mm" });
  const W = 216;
  const [R, G, B] = cfg.color;
  const lR = lighten(R, 195),
    lG = lighten(G, 195),
    lB = lighten(B, 195);
  let pageNum = 1;

  // ── Low-level helpers ─────────────────────────────────────────────────────

  const fill = (r: number, g: number, b: number) => doc.setFillColor(r, g, b);
  const stroke = (r: number, g: number, b: number) => doc.setDrawColor(r, g, b);
  const ink = (r: number, g: number, b: number) => doc.setTextColor(r, g, b);
  const bold = (size: number) => {
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(size);
  };
  const normal = (size: number) => {
    doc.setFont("Helvetica", "normal");
    doc.setFontSize(size);
  };
  const box = (x: number, y: number, w: number, h: number, r = 1.5) =>
    doc.roundedRect(x, y, w, h, r, r, "F");

  // ── Running header (pages 2+) ─────────────────────────────────────────────

  const renderHeader = (pn: number, total: number) => {
    // Thin accent strip
    fill(R, G, B);
    doc.rect(0, 0, W, 10, "F");
    // Left: monogram
    fill(255, 255, 255);
    box(5, 2, 10, 6, 1);
    ink(R, G, B);
    bold(5.5);
    doc.text("OP", 10, 6.5, { align: "center" });
    // Center: doc title
    ink(255, 255, 255);
    normal(6);
    doc.text(cfg.tituloDocumento, W / 2, 7, { align: "center" });
    // Right: código + pag
    ink(255, 255, 255);
    bold(6);
    doc.text(`${cfg.codigoDocumento}  ·  Pág. ${pn}/${total}`, W - 5, 7, {
      align: "right",
    });
    // Separator
    stroke(R, G, B);
    doc.setLineWidth(0.3);
    doc.line(14, 12, W - 14, 12);
  };

  // ── Running footer ────────────────────────────────────────────────────────

  const renderFooter = () => {
    stroke(200, 210, 220);
    doc.setLineWidth(0.2);
    doc.line(14, 272, W - 14, 272);
    ink(140, 155, 170);
    normal(5.5);
    doc.text(
      `ObraPro Chile  ·  ${cfg.especialidadBadge}  ·  ${cfg.normativa}`,
      14,
      276,
    );
    bold(5.5);
    ink(R, G, B);
    doc.text("USO PROFESIONAL RESTRINGIDO", W / 2, 276, { align: "center" });
    ink(140, 155, 170);
    normal(5.5);
    doc.text(cfg.fechaEmision, W - 14, 276, { align: "right" });
  };

  // ── Section title bar ─────────────────────────────────────────────────────

  const sectionTitle = (text: string, y: number): number => {
    fill(R, G, B);
    doc.rect(14, y, W - 28, 9, "F");
    // left accent tab
    fill(Math.max(0, R - 30), Math.max(0, G - 30), Math.max(0, B - 30));
    doc.rect(14, y, 3, 9, "F");
    ink(255, 255, 255);
    bold(8);
    doc.text(text, 21, y + 6.2);
    return y + 13;
  };

  // ── KPI row ───────────────────────────────────────────────────────────────

  const renderKPIs = (kpis: MemoKPI[], y: number): number => {
    const n = kpis.length;
    const boxW = (W - 28 - (n - 1) * 3) / n;
    kpis.forEach((k, i) => {
      const x = 14 + i * (boxW + 3);
      // bg
      fill(lR, lG, lB);
      box(x, y, boxW, 20, 2);
      // accent top bar
      fill(R, G, B);
      doc.rect(x, y, boxW, 2.5, "F");
      // label
      ink(80, 95, 110);
      normal(6);
      doc.text(k.label.toUpperCase(), x + boxW / 2, y + 7, { align: "center" });
      // value
      const okColor = (k.ok === false ? [200, 30, 30] : [R, G, B]) as [
        number,
        number,
        number,
      ];
      ink(...okColor);
      bold(11.5);
      doc.text(k.value, x + boxW / 2, y + 14.5, { align: "center" });
      // sub
      if (k.sub) {
        ink(100, 115, 130);
        normal(5.5);
        doc.text(k.sub, x + boxW / 2, y + 18.5, { align: "center" });
      }
    });
    return y + 24;
  };

  // ── Signature block ───────────────────────────────────────────────────────

  const renderSignatures = (y: number) => {
    const colW = (W - 28) / 2;
    const signatories = [
      {
        title: "CALCULISTA / PROYECTISTA",
        name: cfg.calculista,
        sub1: `RUT: ${cfg.rutCalculista}`,
        sub2: cfg.registroSEREMI,
      },
      {
        title: "INSPECTOR TÉCNICO (ITO)",
        name: cfg.receptorITO,
        sub1: "",
        sub2: "V°B° Revisión",
      },
    ];
    signatories.forEach((s, i) => {
      const x = 14 + i * (colW + 14);
      // signature line
      stroke(R, G, B);
      doc.setLineWidth(0.4);
      doc.line(x, y, x + colW - 10, y);
      ink(15, 23, 42);
      bold(7.5);
      doc.text(s.name.toUpperCase(), x, y + 5);
      ink(80, 95, 110);
      normal(7);
      doc.text(s.sub1, x, y + 10);
      doc.text(s.sub2, x, y + 15);
      ink(R, G, B);
      bold(6);
      doc.text(s.title, x, y + 21);
    });
  };

  // ── Antecedentes data row ─────────────────────────────────────────────────

  const antecRow = (label: string, value: string, y: number): number => {
    ink(100, 115, 130);
    normal(6.5);
    doc.text(label.toUpperCase() + ":", 14, y);
    ink(15, 23, 42);
    bold(8.5);
    doc.text(value, 14, y + 5);
    return y + 10;
  };

  // ════════════════════════════════════════════════════════════════════════════
  // PAGE 1 — CARÁTULA
  // ════════════════════════════════════════════════════════════════════════════

  // Top colored band
  fill(R, G, B);
  doc.rect(0, 0, W, 70, "F");

  // Darker inner stripe for depth
  fill(Math.max(0, R - 20), Math.max(0, G - 20), Math.max(0, B - 20));
  doc.rect(0, 0, 4, 70, "F");

  // OP monogram box
  fill(255, 255, 255);
  box(10, 12, 20, 16, 2);
  ink(R, G, B);
  bold(12);
  doc.text("OP", 20, 23.5, { align: "center" });

  // Company name
  ink(255, 255, 255);
  bold(10);
  doc.text("OBRAPR", 35, 20);
  fill(255, 255, 255);
  doc.ellipse(35 + doc.getTextWidth("OBRAPR") + 1.5, 18.5, 1.2, 1.2, "F");
  ink(255, 255, 255);
  bold(10);
  doc.text(" CHILE", 35 + doc.getTextWidth("OBRAPR") + 3.5, 20);
  normal(7);
  doc.text("Centro Operacional de Ingeniería", 35, 27);

  // Document type
  ink(255, 255, 255);
  bold(18);
  doc.text("MEMORIA TÉCNICA", 14, 46);
  normal(11);
  doc.text(cfg.especialidadBadge, 14, 55);

  // Normativa badge
  fill(255, 255, 255);
  box(14, 59, doc.getTextWidth(cfg.normativa) + 8, 8, 1.5);
  ink(R, G, B);
  bold(7);
  doc.text(cfg.normativa, 18, 65);

  // ── Antecedentes section ───────────────────────────────────────────────────
  let y = 82;
  ink(15, 23, 42);
  bold(11);
  doc.text(cfg.tituloDocumento.toUpperCase(), 14, y);
  stroke(R, G, B);
  doc.setLineWidth(0.6);
  doc.line(14, y + 3, W - 14, y + 3);
  y += 10;
  y = antecRow("Proyecto", cfg.nombreProyecto, y);
  y = antecRow("Mandante", cfg.mandante, y);
  y = antecRow("Dirección", cfg.direccion, y);
  if (cfg.datosExtra) {
    cfg.datosExtra.forEach((d) => {
      y = antecRow(d.label, d.value, y);
    });
  }

  // ── Document info box ──────────────────────────────────────────────────────
  y += 4;
  fill(lR, lG, lB);
  box(14, y, W - 28, 28, 2);
  fill(R, G, B);
  doc.rect(14, y, W - 28, 3, "F");
  const infoW = (W - 28) / 3;
  [
    { l: "Código de Documento", v: cfg.codigoDocumento },
    { l: "Revisión", v: cfg.revision },
    { l: "Fecha de Emisión", v: cfg.fechaEmision },
  ].forEach((item, i) => {
    const ix = 14 + i * infoW + infoW / 2;
    ink(80, 95, 110);
    normal(6.5);
    doc.text(item.l.toUpperCase(), ix, y + 9, { align: "center" });
    ink(R, G, B);
    bold(9.5);
    doc.text(item.v, ix, y + 18, { align: "center" });
  });
  y += 34;

  // ── Calculista ─────────────────────────────────────────────────────────────
  stroke(lR, lG, lB);
  doc.setLineWidth(0.3);
  doc.line(14, y, W - 14, y);
  y += 6;
  ink(80, 95, 110);
  normal(6.5);
  doc.text("CALCULISTA / PROFESIONAL RESPONSABLE", 14, y);
  y += 6;
  ink(15, 23, 42);
  bold(9);
  doc.text(cfg.calculista, 14, y);
  y += 6;
  ink(80, 95, 110);
  normal(7.5);
  doc.text(`RUT: ${cfg.rutCalculista}   ·   ${cfg.registroSEREMI}`, 14, y);
  y += 8;
  normal(6.5);
  doc.text("RECEPTOR / ITO:", 14, y);
  y += 5;
  ink(15, 23, 42);
  bold(8);
  doc.text(cfg.receptorITO, 14, y);

  // Bottom band
  fill(lR, lG, lB);
  doc.rect(0, 262, W, 17, "F");
  fill(R, G, B);
  doc.rect(0, 262, W, 2, "F");
  ink(80, 95, 110);
  normal(6.5);
  doc.text(
    "Documento generado por ObraPro Chile  ·  ERP de Ingeniería para Proyectos de Construcción",
    W / 2,
    271,
    { align: "center" },
  );
  ink(R, G, B);
  bold(6);
  doc.text("USO PROFESIONAL — CONFIDENCIAL", W / 2, 276, { align: "center" });

  // ════════════════════════════════════════════════════════════════════════════
  // Collect total pages (we'll estimate: need to count, then render)
  // We do a two-pass: first count chapters to estimate pages, then render.
  // For simplicity we render in one pass and update header after.
  // ════════════════════════════════════════════════════════════════════════════

  // ── PAGE 2 — KPIs + Capítulos ──────────────────────────────────────────────
  doc.addPage();
  pageNum = 2;
  renderHeader(pageNum, 99); // placeholder, will fix
  renderFooter();
  y = 18;

  // KPI row
  if (cfg.kpis && cfg.kpis.length > 0) {
    y = renderKPIs(cfg.kpis, y);
    y += 4;
  }

  // Chapters
  const sortedCaps = [...cfg.capitulos].sort((a, b) => a.orden - b.orden);
  const checkBreak = (space: number) => {
    if (y + space > 268) {
      renderFooter();
      doc.addPage();
      pageNum++;
      renderHeader(pageNum, 99);
      renderFooter();
      y = 18;
    }
  };

  sortedCaps.forEach((cap) => {
    checkBreak(24);
    y = sectionTitle(`${cap.orden}. ${cap.titulo}`, y);
    doc.setFont("Helvetica", "normal");
    doc.setFontSize(9);
    ink(30, 40, 55);
    const lines = doc.splitTextToSize(cap.contenido, W - 28) as string[];
    lines.forEach((line: string) => {
      checkBreak(6);
      doc.text(line, 14, y);
      y += 5.2;
    });
    y += 6;
  });

  // ── Cómputos page ──────────────────────────────────────────────────────────
  checkBreak(50);
  y = sectionTitle("D. CÓMPUTOS MÉTRICOS Y PRESUPUESTO ESTIMADO", y);

  const subtotal = cfg.computos.reduce(
    (s, c) => s + c.cantidad * c.precioUnitarioCLP,
    0,
  );
  const iva = subtotal * IVA_TASA;
  const total = subtotal + iva;

  autoTable(doc, {
    startY: y,
    head: [
      ["Ítem", "Descripción", "Unid.", "Cant.", "P. Unit. ($)", "Total ($)"],
    ],
    body: [
      ...cfg.computos.map((c) => [
        c.item,
        c.descripcion,
        c.unidad,
        c.cantidad.toString(),
        c.precioUnitarioCLP.toLocaleString("es-CL"),
        (c.cantidad * c.precioUnitarioCLP).toLocaleString("es-CL"),
      ]),
      ["", "", "", "", "SUBTOTAL", subtotal.toLocaleString("es-CL")],
      ["", "", "", "", "IVA (19%)", iva.toLocaleString("es-CL")],
      ["", "", "", "", "TOTAL", total.toLocaleString("es-CL")],
    ],
    theme: "grid",
    headStyles: {
      fillColor: [R, G, B],
      textColor: 255,
      fontStyle: "bold",
      fontSize: 7.5,
      cellPadding: 3,
    },
    bodyStyles: { fontSize: 8, cellPadding: 2.5 },
    alternateRowStyles: { fillColor: [lR, lG, lB] },
    columnStyles: {
      0: { cellWidth: 12, halign: "center" },
      2: { cellWidth: 13, halign: "center" },
      3: { cellWidth: 12, halign: "center" },
      4: { cellWidth: 28, halign: "right" },
      5: { cellWidth: 28, halign: "right", fontStyle: "bold" },
    },
    margin: { left: 14, right: 14 },
    didParseCell: (data) => {
      const isTotal = data.row.index >= cfg.computos.length;
      if (isTotal) {
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.fillColor = [R, G, B];
        data.cell.styles.textColor = [255, 255, 255];
      }
      if (data.row.index === cfg.computos.length + 2) {
        data.cell.styles.fontSize = 9;
      }
    },
    didDrawPage: (data) => {
      if (data.cursor) {
        y = data.cursor.y + 8;
      }
      renderHeader(pageNum, 99);
      renderFooter();
    },
  });

  // ── Firma ──────────────────────────────────────────────────────────────────
  checkBreak(50);
  y += 6;
  stroke(lR, lG, lB);
  doc.setLineWidth(0.3);
  doc.line(14, y, W - 14, y);
  y += 6;
  renderSignatures(y);
  y += 30;

  // ── Update real page count ─────────────────────────────────────────────────
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);
    // Overwrite center text of header with correct total
    fill(R, G, B);
    doc.rect(W / 2 - 60, 0, 120, 10, "F");
    normal(6);
    ink(255, 255, 255);
    doc.text(cfg.tituloDocumento, W / 2, 7, { align: "center" });
    // Overwrite right
    fill(R, G, B);
    doc.rect(W - 75, 0, 75, 10, "F");
    bold(6);
    ink(255, 255, 255);
    doc.text(`${cfg.codigoDocumento}  ·  Pág. ${p}/${totalPages}`, W - 5, 7, {
      align: "right",
    });
  }

  doc.save(cfg.filename);
}
