/**
 * PresupuestoExcelExporter — Generador de Excel profesional para ObraPro
 *
 * Usa ExcelJS (ya instalado) para producir un libro de trabajo multi-hoja
 * con formato de ingeniería real:
 *
 *   Hoja 1 — APU          : Materiales / Mano de obra / Equipos / Varios
 *   Hoja 2 — Presupuesto   : Itemizado NCh 1156 con pie de costos
 *   Hoja 3 — Costos        : GG / Utilidad / IVA / Total
 *   Hoja 4 — Est. de Pago  : Avance por partida / Retención / Líquido
 *   Hoja 5 — Control       : Techo por recurso vs gastado
 *
 * Principios:
 * - Lógica pura (sin efectos de UI): recibe los datos del store y devuelve
 *   un Blob para que el llamador descargue con un <a> link.
 * - Todos los anchos de columna se calculan sobre el contenido real.
 * - Nunca se usa el estilo "thin" solo — siempre con color hex explícito
 *   para evitar que Excel cambie el color en diferentes versiones.
 * - Formatos numéricos: moneda chilena (#.##0 sin decimales), porcentaje, rendimiento 4dp.
 */

// ExcelJS es una dependencia pesada — se carga de forma lazy para no
// impactar el bundle inicial del cliente.
import { formatFechaConOpciones } from "@/lib/formato";
type ExcelJSModule = typeof import("exceljs");

import type {
  ApuPptoState,
  ApuResource,
  PptoRow,
  GgItem,
  EpRow,
  CtrlRecurso,
} from "@/hooks/useApuPptoStore";
import { fechaISOChile } from "@/lib/utils/fechaChile";

// ─── Paleta ObraPro ────────────────────────────────────────────────────────
const COLORS = {
  /** Fondo oscuro principal */
  dark: "FF1F1C18",
  /** Acento naranja ObraPro */
  orange: "FFFF6B35",
  /** Crema / fondo página */
  cream: "FFF4ECDA",
  /** Beige sección */
  beige: "FFEEE2C6",
  /** Texto oscuro */
  ink: "FF2B2318",
  /** Texto secundario */
  muted: "FF5C5138",
  /** Verde positivo */
  green: "FF2D6A4F",
  /** Rojo negativo */
  red: "FFA53410",
  /** Blanco */
  white: "FFFFFFFF",
  /** Negro puro para bordes */
  border: "FF2B2318",
} as const;

// ─── Tipos internos de ExcelJS (extraídos del módulo) ─────────────────────
type Workbook = InstanceType<ExcelJSModule["Workbook"]>;
type Worksheet = ReturnType<Workbook["addWorksheet"]>;
type Cell = ReturnType<Worksheet["getCell"]>;
type Row = ReturnType<Worksheet["getRow"]>;
type FillPattern = {
  type: "pattern";
  pattern: "solid";
  fgColor: { argb: string };
};
type Border = { style: "thin" | "medium" | "thick"; color: { argb: string } };
type BorderSet = {
  top?: Border;
  left?: Border;
  bottom?: Border;
  right?: Border;
};

// ─── Helpers de estilo ──────────────────────────────────────────────────────

function fill(argb: string): FillPattern {
  return { type: "pattern", pattern: "solid", fgColor: { argb } };
}

function border(style: Border["style"] = "thin"): Border {
  return { style, color: { argb: COLORS.border } };
}

function allBorders(style: Border["style"] = "thin"): BorderSet {
  const b = border(style);
  return { top: b, left: b, bottom: b, right: b };
}

/** Aplica encabezado de sección (fondo oscuro, texto naranja, fuente mono). */
function sectionHeader(row: Row, label: string, span: number): void {
  const cell = row.getCell(1);
  cell.value = label.toUpperCase();
  cell.font = {
    name: "Courier New",
    bold: true,
    size: 11,
    color: { argb: COLORS.orange },
  };
  cell.fill = fill(COLORS.dark);
  cell.border = allBorders("medium");
  cell.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  row.height = 22;
  // Merge visual — ExcelJS merge is by address string
  const ws = row.worksheet;
  ws.mergeCells(row.number, 1, row.number, span);
}

/** Encabezado de columna: fondo beige, fuente mono bold, borde fino. */
function colHeader(cell: Cell, label: string): void {
  cell.value = label.toUpperCase();
  cell.font = {
    name: "Courier New",
    bold: true,
    size: 9,
    color: { argb: COLORS.muted },
  };
  cell.fill = fill(COLORS.beige);
  cell.border = allBorders();
  cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
}

/** Fila de dato normal */
function dataCell(
  cell: Cell,
  value: Cell["value"],
  opts: {
    bold?: boolean;
    align?: "left" | "right" | "center";
    argb?: string;
    numFmt?: string;
    fillArgb?: string;
    indent?: number;
  } = {},
): void {
  cell.value = value;
  cell.font = {
    name: "Courier New",
    bold: opts.bold ?? false,
    size: 10,
    color: { argb: opts.argb ?? COLORS.ink },
  };
  cell.alignment = {
    horizontal: opts.align ?? "left",
    vertical: "middle",
    indent: opts.indent,
  };
  if (opts.numFmt) cell.numFmt = opts.numFmt;
  if (opts.fillArgb) cell.fill = fill(opts.fillArgb);
  cell.border = allBorders();
}

/** Fila de subtotal: beige + negrita */
function subtotalRow(
  row: Row,
  label: string,
  value: number,
  span: number,
): void {
  const ws = row.worksheet;
  for (let c = 1; c <= span; c++) {
    const cell = row.getCell(c);
    cell.fill = fill(COLORS.beige);
    cell.border = allBorders("medium");
    if (c === 1) {
      ws.mergeCells(row.number, 1, row.number, span - 1);
      cell.value = label.toUpperCase();
      cell.font = {
        name: "Courier New",
        bold: true,
        size: 10,
        color: { argb: COLORS.ink },
      };
      cell.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
    }
  }
  const lastCell = row.getCell(span);
  lastCell.value = value;
  lastCell.numFmt = "#.##0";
  lastCell.font = {
    name: "Courier New",
    bold: true,
    size: 11,
    color: { argb: COLORS.orange },
  };
  lastCell.fill = fill(COLORS.dark);
  lastCell.border = allBorders("medium");
  lastCell.alignment = { horizontal: "right", vertical: "middle" };
  row.height = 20;
}

/** Agrega fila vacía separadora */
function spacerRow(ws: Worksheet): void {
  const row = ws.addRow([]);
  row.height = 8;
}

// ─── Pie de página con firma ────────────────────────────────────────────────
function addFooter(ws: Worksheet, state: ApuPptoState, cols: number): void {
  spacerRow(ws);
  spacerRow(ws);
  const r1 = ws.addRow([]);
  ws.mergeCells(r1.number, 1, r1.number, Math.floor(cols / 2));
  const c1 = r1.getCell(1);
  c1.value = state.empresa || "OBRA PRO Spa";
  c1.font = {
    name: "Courier New",
    bold: true,
    size: 10,
    color: { argb: COLORS.ink },
  };
  c1.border = { bottom: border("medium") };
  c1.alignment = { horizontal: "center" };

  ws.mergeCells(r1.number, Math.floor(cols / 2) + 1, r1.number, cols);
  const c2 = r1.getCell(Math.floor(cols / 2) + 1);
  c2.value = state.mandante || "Mandante";
  c2.font = c1.font;
  c2.border = { bottom: border("medium") };
  c2.alignment = { horizontal: "center" };

  const r2 = ws.addRow([]);
  const l1 = r2.getCell(1);
  l1.value = "Responsable Técnico — " + (state.respNombre || "");
  l1.font = { name: "Courier New", size: 9, color: { argb: COLORS.muted } };
  l1.alignment = { horizontal: "center" };

  const l2 = r2.getCell(Math.floor(cols / 2) + 1);
  l2.value = "V° B° Mandante";
  l2.font = l1.font;
  l2.alignment = { horizontal: "center" };

  spacerRow(ws);
  const note = ws.addRow([
    `Generado por OBRA PRO · ${formatFechaConOpciones(new Date())} · NCh 1156`,
  ]);
  ws.mergeCells(note.number, 1, note.number, cols);
  note.getCell(1).font = {
    name: "Courier New",
    size: 8,
    italic: true,
    color: { argb: COLORS.muted },
  };
  note.getCell(1).alignment = { horizontal: "center" };
}

// ─── HOJA 1: APU ──────────────────────────────────────────────────────────
function buildApuSheet(wb: Workbook, state: ApuPptoState): void {
  const ws = wb.addWorksheet("APU", {
    properties: { tabColor: { argb: COLORS.orange.slice(2) } },
  });

  // Anchos de columna fijos (en caracteres)
  ws.columns = [
    { width: 36 }, // Descripción
    { width: 8 }, // Und
    { width: 12 }, // Rendimiento
    { width: 16 }, // Precio
    { width: 18 }, // Total
  ];
  const COLS = 5;

  // ── Encabezado corporativo ──────────────────────────────────────────────
  const h1 = ws.addRow([state.empresa || "OBRA PRO"]);
  ws.mergeCells(h1.number, 1, h1.number, COLS);
  h1.getCell(1).value = (state.empresa || "OBRA PRO").toUpperCase();
  h1.getCell(1).font = {
    name: "Courier New",
    bold: true,
    size: 14,
    color: { argb: COLORS.orange },
  };
  h1.getCell(1).fill = fill(COLORS.dark);
  h1.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
  h1.height = 32;

  const h2 = ws.addRow(["Análisis de Precio Unitario (APU)"]);
  ws.mergeCells(h2.number, 1, h2.number, COLS);
  h2.getCell(1).font = {
    name: "Courier New",
    bold: true,
    size: 11,
    color: { argb: COLORS.cream },
  };
  h2.getCell(1).fill = fill(COLORS.dark);
  h2.getCell(1).alignment = { horizontal: "center" };
  h2.height = 20;

  spacerRow(ws);

  // ── Metadatos ─────────────────────────────────────────────────────────
  const meta: [string, string][] = [
    ["Obra", state.obra],
    ["Dirección", state.dir],
    ["Mandante", state.mandante],
    ["Fecha", state.fecha],
    ["Partida", `${state.apuCod} — ${state.apuDesc}`],
    ["Unidad", state.apuUnd],
    ["Leyes SS.", `${state.apuLeyes}%`],
    ["Pérdidas", `${state.apuPerd}%`],
    ["Ajuste", `${state.apuAjuste} (${state.apuAjusteNota})`],
  ];
  meta.forEach(([k, v]) => {
    const row = ws.addRow([k, "", v]);
    ws.mergeCells(row.number, 2, row.number, COLS);
    row.getCell(1).font = {
      name: "Courier New",
      bold: true,
      size: 9,
      color: { argb: COLORS.muted },
    };
    row.getCell(1).fill = fill(COLORS.beige);
    row.getCell(1).border = { right: border() };
    row.getCell(2).font = {
      name: "Courier New",
      size: 10,
      color: { argb: COLORS.ink },
    };
    row.height = 16;
  });

  spacerRow(ws);

  // ── Función auxiliar para sección de recursos ──────────────────────────
  function addResourceSection(
    label: string,
    items: ApuResource[],
    subtotal: number,
    isMo: boolean,
    leyes: number,
    leyesPct: number,
  ): void {
    sectionHeader(ws.addRow([]), label, COLS);

    const hdr = ws.addRow([]);
    [
      "Descripción",
      "Und",
      "Rendimiento",
      isMo ? "Jornal $" : "P.Unit $",
      "Total $",
    ].forEach((h, i) => colHeader(hdr.getCell(i + 1), h));
    hdr.height = 18;

    items.forEach((it) => {
      const total = it.r * it.p;
      const row = ws.addRow([]);
      dataCell(row.getCell(1), it.d, { align: "left" });
      dataCell(row.getCell(2), it.u, { align: "center" });
      dataCell(row.getCell(3), it.r, { align: "right", numFmt: "0.0000" });
      dataCell(row.getCell(4), it.p, { align: "right", numFmt: "#.##0" });
      dataCell(row.getCell(5), total, {
        align: "right",
        numFmt: "#.##0",
        bold: true,
      });
      row.height = 16;
    });

    if (items.length === 0) {
      const empty = ws.addRow(["(Sin renglones)"]);
      ws.mergeCells(empty.number, 1, empty.number, COLS);
      empty.getCell(1).font = {
        name: "Courier New",
        italic: true,
        size: 9,
        color: { argb: COLORS.muted },
      };
      empty.getCell(1).alignment = { horizontal: "center" };
    }

    if (isMo && leyes > 0) {
      const lRow = ws.addRow([]);
      ws.mergeCells(lRow.number, 1, lRow.number, COLS - 1);
      dataCell(lRow.getCell(1), `Leyes sociales (${leyesPct}%)`, {
        fillArgb: COLORS.beige,
        bold: false,
      });
      dataCell(lRow.getCell(COLS), leyes, {
        align: "right",
        numFmt: "#.##0",
        bold: true,
        fillArgb: COLORS.beige,
      });
      lRow.height = 16;
    }

    subtotalRow(ws.addRow([]), `Subtotal ${label}`, subtotal, COLS);
    spacerRow(ws);
  }

  addResourceSection("A · Materiales", state.mat, state.apuSubMat, false, 0, 0);
  addResourceSection("B · Equipos", state.eq, state.apuSubEq, false, 0, 0);
  addResourceSection(
    "C · Mano de Obra",
    state.mo,
    state.apuSubMo,
    true,
    state.apuLeyesM,
    state.apuLeyes,
  );
  addResourceSection("D · Varios", state.va, state.apuSubVar, false, 0, 0);

  // ── Total APU ──────────────────────────────────────────────────────────
  const totalRow = ws.addRow([]);
  ws.mergeCells(totalRow.number, 1, totalRow.number, COLS - 1);
  totalRow.getCell(1).value = "COSTO DIRECTO UNITARIO (APU AJUSTADO)";
  totalRow.getCell(1).font = {
    name: "Courier New",
    bold: true,
    size: 12,
    color: { argb: COLORS.cream },
  };
  totalRow.getCell(1).fill = fill(COLORS.dark);
  totalRow.getCell(1).border = allBorders("medium");
  totalRow.getCell(1).alignment = {
    horizontal: "left",
    indent: 1,
    vertical: "middle",
  };
  totalRow.getCell(COLS).value = state.apuCD;
  totalRow.getCell(COLS).numFmt = "#.##0";
  totalRow.getCell(COLS).font = {
    name: "Courier New",
    bold: true,
    size: 14,
    color: { argb: COLORS.orange },
  };
  totalRow.getCell(COLS).fill = fill(COLORS.dark);
  totalRow.getCell(COLS).border = allBorders("medium");
  totalRow.getCell(COLS).alignment = {
    horizontal: "right",
    vertical: "middle",
  };
  totalRow.height = 28;

  addFooter(ws, state, COLS);
}

// ─── HOJA 2: PRESUPUESTO ──────────────────────────────────────────────────
function buildPresupuestoSheet(wb: Workbook, state: ApuPptoState): void {
  const ws = wb.addWorksheet("Presupuesto", {
    properties: { tabColor: { argb: "FF2B2318" } },
  });

  ws.columns = [
    { width: 14 }, // Código
    { width: 42 }, // Descripción
    { width: 8 }, // Und
    { width: 12 }, // Cantidad
    { width: 18 }, // P.Unit
    { width: 20 }, // Total
  ];
  const COLS = 6;

  // Cabecera corporativa
  const h1 = ws.addRow([(state.empresa || "OBRA PRO").toUpperCase()]);
  ws.mergeCells(h1.number, 1, h1.number, COLS);
  h1.getCell(1).font = {
    name: "Courier New",
    bold: true,
    size: 14,
    color: { argb: COLORS.orange },
  };
  h1.getCell(1).fill = fill(COLORS.dark);
  h1.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
  h1.height = 32;

  const h2 = ws.addRow(["Presupuesto Detallado — NCh 1156"]);
  ws.mergeCells(h2.number, 1, h2.number, COLS);
  h2.getCell(1).font = {
    name: "Courier New",
    bold: true,
    size: 11,
    color: { argb: COLORS.cream },
  };
  h2.getCell(1).fill = fill(COLORS.dark);
  h2.getCell(1).alignment = { horizontal: "center" };
  h2.height = 20;

  // Sub-cabecera de obra
  const h3 = ws.addRow([
    `OBRA: ${state.obra}   ·   MANDANTE: ${state.mandante}   ·   FECHA: ${state.fecha}`,
  ]);
  ws.mergeCells(h3.number, 1, h3.number, COLS);
  h3.getCell(1).font = {
    name: "Courier New",
    size: 9,
    color: { argb: COLORS.muted },
  };
  h3.getCell(1).fill = fill(COLORS.beige);
  h3.getCell(1).alignment = { horizontal: "center" };
  h3.height = 14;

  spacerRow(ws);

  // Encabezado de columnas
  const hdr = ws.addRow([]);
  ["Código", "Descripción", "Und", "Cantidad", "P.Unit $", "Total $"].forEach(
    (h, i) => colHeader(hdr.getCell(i + 1), h),
  );
  hdr.height = 20;

  // Filas del itemizado
  state.rows.forEach((r: PptoRow) => {
    const row = ws.addRow([]);

    if (r.t === "C") {
      // Capítulo: fondo oscuro
      ws.mergeCells(row.number, 1, row.number, COLS);
      row.getCell(1).value = `${r.c}  ${r.d}`.toUpperCase();
      row.getCell(1).font = {
        name: "Courier New",
        bold: true,
        size: 11,
        color: { argb: COLORS.cream },
      };
      row.getCell(1).fill = fill(COLORS.dark);
      row.getCell(1).border = allBorders("medium");
      row.getCell(1).alignment = {
        horizontal: "left",
        indent: 1,
        vertical: "middle",
      };
      row.height = 22;
    } else if (r.t === "S") {
      // Subcapítulo: beige bold
      ws.mergeCells(row.number, 1, row.number, COLS);
      row.getCell(1).value = `  ${r.c}  ${r.d}`.toUpperCase();
      row.getCell(1).font = {
        name: "Courier New",
        bold: true,
        size: 10,
        color: { argb: COLORS.ink },
      };
      row.getCell(1).fill = fill(COLORS.beige);
      row.getCell(1).border = allBorders("medium");
      row.getCell(1).alignment = {
        horizontal: "left",
        indent: 2,
        vertical: "middle",
      };
      row.height = 20;
    } else {
      // Partida
      const total = r.q * r.p;
      dataCell(row.getCell(1), r.c, { align: "left", indent: 1 });
      dataCell(row.getCell(2), r.d, { align: "left" });
      dataCell(row.getCell(3), r.u, { align: "center" });
      dataCell(row.getCell(4), r.q, { align: "right", numFmt: "#.##0.00" });
      dataCell(row.getCell(5), r.p, { align: "right", numFmt: "#.##0" });
      dataCell(row.getCell(6), total, {
        align: "right",
        numFmt: "#.##0",
        bold: true,
      });
      row.height = 16;
    }
  });

  spacerRow(ws);

  // ── Pie de costos ──────────────────────────────────────────────────────
  sectionHeader(ws.addRow([]), "Resumen de Costos", COLS);
  spacerRow(ws);

  const costRows: [string, number, string?][] = [
    ["Costo Directo", state.cDirecto],
    [`GG / Indirectos (${state.ggPct}%)`, state.cGg],
    [`Utilidad (${state.utilPct}%)`, state.cUtil],
    ["Subtotal Neto", state.cNeto, COLORS.orange],
    [`IVA (${state.ivaPct}%)`, state.cNeto * (state.ivaPct / 100)],
    ["TOTAL PRESUPUESTO", state.cTotal, COLORS.orange],
  ];

  costRows.forEach(([label, value, accent]) => {
    const row = ws.addRow([]);
    ws.mergeCells(row.number, 1, row.number, COLS - 1);
    const isTotal = label.startsWith("TOTAL") || label.startsWith("Subtotal");
    row.getCell(1).value = label.toUpperCase();
    row.getCell(1).font = {
      name: "Courier New",
      bold: isTotal,
      size: isTotal ? 11 : 10,
      color: { argb: isTotal ? COLORS.cream : COLORS.ink },
    };
    row.getCell(1).fill = fill(isTotal ? COLORS.dark : COLORS.beige);
    row.getCell(1).border = allBorders(isTotal ? "medium" : "thin");
    row.getCell(1).alignment = {
      horizontal: "left",
      indent: 2,
      vertical: "middle",
    };

    row.getCell(COLS).value = value;
    row.getCell(COLS).numFmt = "#.##0";
    row.getCell(COLS).font = {
      name: "Courier New",
      bold: isTotal,
      size: isTotal ? 13 : 10,
      color: { argb: accent ?? (isTotal ? COLORS.orange : COLORS.ink) },
    };
    row.getCell(COLS).fill = fill(isTotal ? COLORS.dark : COLORS.beige);
    row.getCell(COLS).border = allBorders(isTotal ? "medium" : "thin");
    row.getCell(COLS).alignment = { horizontal: "right", vertical: "middle" };
    row.height = isTotal ? 24 : 18;
  });

  // GG detalle si existe
  if (state.ggItems.length > 0) {
    spacerRow(ws);
    sectionHeader(ws.addRow([]), "Detalle Gastos Generales", COLS);
    state.ggItems.forEach((it: GgItem) => {
      const row = ws.addRow([]);
      ws.mergeCells(row.number, 1, row.number, COLS - 1);
      dataCell(row.getCell(1), it.d, { fillArgb: COLORS.cream, indent: 2 });
      dataCell(row.getCell(COLS), it.m, { align: "right", numFmt: "#.##0" });
      row.height = 15;
    });
  }

  addFooter(ws, state, COLS);
}

// ─── HOJA 3: ESTADO DE PAGO ───────────────────────────────────────────────
function buildEdpSheet(wb: Workbook, state: ApuPptoState): void {
  const ws = wb.addWorksheet("Est.Pago", {
    properties: { tabColor: { argb: "FF2D6A4F" } },
  });

  ws.columns = [
    { width: 14 }, // Código
    { width: 38 }, // Partida
    { width: 8 }, // Und
    { width: 14 }, // Contratado
    { width: 14 }, // Avance
    { width: 18 }, // PU
    { width: 20 }, // Valorizado
    { width: 14 }, // Saldo
  ];
  const COLS = 8;

  const h1 = ws.addRow([(state.empresa || "OBRA PRO").toUpperCase()]);
  ws.mergeCells(h1.number, 1, h1.number, COLS);
  h1.getCell(1).font = {
    name: "Courier New",
    bold: true,
    size: 14,
    color: { argb: COLORS.orange },
  };
  h1.getCell(1).fill = fill(COLORS.dark);
  h1.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
  h1.height = 32;

  const h2 = ws.addRow([`${state.epNum}  —  Periodo: ${state.epPeriodo}`]);
  ws.mergeCells(h2.number, 1, h2.number, COLS);
  h2.getCell(1).font = {
    name: "Courier New",
    bold: true,
    size: 11,
    color: { argb: COLORS.cream },
  };
  h2.getCell(1).fill = fill(COLORS.dark);
  h2.getCell(1).alignment = { horizontal: "center" };
  h2.height = 20;

  spacerRow(ws);

  const hdr = ws.addRow([]);
  [
    "Código",
    "Partida",
    "Und",
    "Contratado",
    "Avance",
    "PU $",
    "Valorizado $",
    "Saldo",
  ].forEach((h, i) => colHeader(hdr.getCell(i + 1), h));
  hdr.height = 20;

  state.ep.forEach((r: EpRow) => {
    const val = r.av * r.p;
    const saldo = r.q - r.av;
    const row = ws.addRow([]);
    dataCell(row.getCell(1), r.c, { align: "left" });
    dataCell(row.getCell(2), r.d, { align: "left", bold: true });
    dataCell(row.getCell(3), r.u, { align: "center" });
    dataCell(row.getCell(4), r.q, { align: "right", numFmt: "#.##0.00" });
    dataCell(row.getCell(5), r.av, {
      align: "right",
      numFmt: "#.##0.00",
      bold: true,
      argb: COLORS.orange,
    });
    dataCell(row.getCell(6), r.p, { align: "right", numFmt: "#.##0" });
    dataCell(row.getCell(7), val, {
      align: "right",
      numFmt: "#.##0",
      bold: true,
    });
    dataCell(row.getCell(8), saldo, {
      align: "right",
      numFmt: "#.##0.00",
      argb: saldo < 0 ? COLORS.red : COLORS.green,
      bold: saldo < 0,
    });
    row.height = 16;
  });

  spacerRow(ws);

  // Totales EDP
  const totales: [string, number, string][] = [
    ["Total Valorizado", state.epVal, COLORS.ink],
    [`Retención (${state.epRet}%)`, state.epRetM, COLORS.red],
    ["Líquido a Pago", state.epLiq, COLORS.green],
  ];

  totales.forEach(([label, value, argb], i) => {
    const row = ws.addRow([]);
    const isLiq = i === 2;
    ws.mergeCells(row.number, 1, row.number, COLS - 1);
    row.getCell(1).value = label.toUpperCase();
    row.getCell(1).font = {
      name: "Courier New",
      bold: isLiq,
      size: isLiq ? 12 : 10,
      color: { argb: isLiq ? COLORS.cream : COLORS.ink },
    };
    row.getCell(1).fill = fill(isLiq ? COLORS.dark : COLORS.beige);
    row.getCell(1).border = allBorders(isLiq ? "medium" : "thin");
    row.getCell(1).alignment = {
      horizontal: "left",
      indent: 2,
      vertical: "middle",
    };

    row.getCell(COLS).value = value;
    row.getCell(COLS).numFmt = "#.##0";
    row.getCell(COLS).font = {
      name: "Courier New",
      bold: true,
      size: isLiq ? 14 : 10,
      color: { argb: isLiq ? COLORS.orange : argb },
    };
    row.getCell(COLS).fill = fill(isLiq ? COLORS.dark : COLORS.beige);
    row.getCell(COLS).border = allBorders(isLiq ? "medium" : "thin");
    row.getCell(COLS).alignment = { horizontal: "right", vertical: "middle" };
    row.height = isLiq ? 26 : 18;
  });

  addFooter(ws, state, COLS);
}

// ─── HOJA 4: CONTROL DE RECURSOS ──────────────────────────────────────────
function buildControlSheet(wb: Workbook, state: ApuPptoState): void {
  const ws = wb.addWorksheet("Control", {
    properties: { tabColor: { argb: "FFA53410" } },
  });

  ws.columns = [
    { width: 32 }, // Recurso
    { width: 8 }, // Und
    { width: 14 }, // Rend.APU
    { width: 14 }, // Cant.Partida
    { width: 16 }, // Necesidad
    { width: 20 }, // $ Disponible
    { width: 20 }, // $ Gastado
    { width: 20 }, // Saldo $
    { width: 12 }, // %
  ];
  const COLS = 9;

  const h1 = ws.addRow([(state.empresa || "OBRA PRO").toUpperCase()]);
  ws.mergeCells(h1.number, 1, h1.number, COLS);
  h1.getCell(1).font = {
    name: "Courier New",
    bold: true,
    size: 14,
    color: { argb: COLORS.orange },
  };
  h1.getCell(1).fill = fill(COLORS.dark);
  h1.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
  h1.height = 32;

  const h2 = ws.addRow(["Control de Recursos — Techo APU vs. Gastado"]);
  ws.mergeCells(h2.number, 1, h2.number, COLS);
  h2.getCell(1).font = {
    name: "Courier New",
    bold: true,
    size: 11,
    color: { argb: COLORS.cream },
  };
  h2.getCell(1).fill = fill(COLORS.dark);
  h2.getCell(1).alignment = { horizontal: "center" };
  h2.height = 20;

  spacerRow(ws);

  const hdr = ws.addRow([]);
  [
    "Recurso",
    "Und",
    "Rend.APU",
    "Cant.Partida",
    "Necesidad",
    "$ Disponible",
    "$ Gastado",
    "Saldo $",
    "%",
  ].forEach((h, i) => colHeader(hdr.getCell(i + 1), h));
  hdr.height = 20;

  state.recursos.forEach((rc: CtrlRecurso) => {
    const cantRow = state.rows.find(
      (r: PptoRow) => r.t === "P" && r.c === rc.codPartida,
    );
    const cant = cantRow?.q ?? 0;
    const need = rc.rend * state.ctrlAjuste * cant;
    const disp = need * rc.punit;
    const gast = rc.gastado || 0;
    const sal = disp - gast;
    const pct = disp > 0 ? Math.min(100, (gast / disp) * 100) : 0;
    const warn = sal < 0;

    const row = ws.addRow([]);
    dataCell(row.getCell(1), rc.name, { bold: true });
    dataCell(row.getCell(2), rc.und, { align: "center" });
    dataCell(row.getCell(3), rc.rend, { align: "right", numFmt: "0.0000" });
    dataCell(row.getCell(4), cant, { align: "right", numFmt: "#.##0.00" });
    dataCell(row.getCell(5), need, { align: "right", numFmt: "#.##0.00" });
    dataCell(row.getCell(6), disp, { align: "right", numFmt: "#.##0" });
    dataCell(row.getCell(7), gast, {
      align: "right",
      numFmt: "#.##0",
      argb: warn ? COLORS.red : COLORS.ink,
    });
    dataCell(row.getCell(8), sal, {
      align: "right",
      numFmt: "#.##0",
      bold: warn,
      argb: warn ? COLORS.red : COLORS.green,
      fillArgb: warn ? "FFFCE8E6" : undefined,
    });
    dataCell(row.getCell(9), pct / 100, {
      align: "right",
      numFmt: "0%",
      argb: warn ? COLORS.red : COLORS.green,
    });
    row.height = 16;
  });

  addFooter(ws, state, COLS);
}

// ─── PUNTO DE ENTRADA PÚBLICO ──────────────────────────────────────────────
/**
 * Genera el libro Excel con las 4 hojas y retorna un Blob descargable.
 * Se llama desde el cliente — ExcelJS se carga de forma lazy.
 *
 * @example
 * const blob = await exportPresupuestoToExcel(store);
 * const url  = URL.createObjectURL(blob);
 * const a    = document.createElement("a");
 * a.href     = url;
 * a.download = `presupuesto_${store.cod || "obra"}.xlsx`;
 * a.click();
 * URL.revokeObjectURL(url);
 */
export async function exportPresupuestoToExcel(
  state: ApuPptoState,
): Promise<Blob> {
  // Carga lazy: ExcelJS no se incluye en el bundle inicial (~450 KB min)
  const ExcelJS = (await import("exceljs")) as unknown as ExcelJSModule;
  const wb: Workbook = new ExcelJS.Workbook();

  // Propiedades del libro
  wb.creator = state.empresa || "OBRA PRO";
  wb.created = new Date();
  wb.modified = new Date();
  wb.title = `Presupuesto — ${state.obra || "Proyecto"}`;
  wb.subject = "APU · Presupuesto · EDP · Control";
  wb.keywords = "NCh 1156, APU, construcción, presupuesto";

  buildApuSheet(wb, state);
  buildPresupuestoSheet(wb, state);
  buildEdpSheet(wb, state);
  buildControlSheet(wb, state);

  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

/**
 * Descarga el Excel directamente desde el navegador.
 * Crea un <a> temporal, activa el click y lo limpia.
 */
export async function downloadPresupuestoExcel(
  state: ApuPptoState,
): Promise<void> {
  const blob = await exportPresupuestoToExcel(state);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const cod =
    state.cod || state.obra.slice(0, 20).replace(/\s+/g, "_") || "presupuesto";
  const date = fechaISOChile();
  a.href = url;
  a.download = `ObraPro_${cod}_${date}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Libera el object URL después de 100 ms (tiempo suficiente para que
  // el navegador inicie la descarga)
  setTimeout(() => URL.revokeObjectURL(url), 100);
}
