/**
 * PresupuestoMaestroExcelExporter
 *
 * Exportador Excel profesional para el PanelPresupuestoMaestro.
 * Usa los tipos REALES del sistema (Partida, EDP, ConfiguracionEconomica)
 * en vez del store local.
 *
 * Estructura del libro:
 *   Hoja 1 — Presupuesto   : Itemizado NCh 1156 + pie de costos
 *   Hoja 2 — Estados Pago  : (solo si se entregan EDP) Historial EDP con avance anterior / periodo / acumulado
 *   Hoja 3 — Control Costos: Presupuestado vs incurrido vs comprometido por partida
 *
 * Principios:
 * - Lógica pura: recibe datos, retorna Blob. Sin efectos de UI.
 * - ExcelJS cargado de forma lazy para no afectar el bundle inicial.
 * - Bordes con ARGB explícito para coherencia entre Excel en Win/macOS.
 * - Formato moneda CLP (#.##0 sin decimales) y % sin decimales.
 */

import { formatFechaConOpciones } from "@/lib/formato";
type ExcelJSModule = typeof import("exceljs");
import type { Partida, EDP } from "@/lib/services/presupuestoMaestroService";
import {
  calcularCierreFinanciero,
  CONFIGURACION_ECONOMICA_DEFAULT,
  ETIQUETA_GRUPO,
  type ConfiguracionEconomica,
} from "@/lib/domain/economia";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { claveCapitulo, nombreDeCapitulo } from "@/lib/domain/presupuesto/capitulos";

// ─── Paleta ObraPro (Blueprint) ─────────────────────────────────────────────
const C = {
  dark: "FF1F1C18",
  orange: "FFFF6B35",
  cream: "FFF4ECDA",
  beige: "FFEEE2C6",
  ink: "FF2B2318",
  muted: "FF5C5138",
  green: "FF2D6A4F",
  red: "FFA53410",
  blue: "FF1D4ED8",
  white: "FFFFFFFF",
  bdr: "FF2B2318",
} as const;

type Workbook = InstanceType<ExcelJSModule["Workbook"]>;
type Worksheet = ReturnType<Workbook["addWorksheet"]>;
type Cell = ReturnType<Worksheet["getCell"]>;
type Border = { style: "thin" | "medium" | "thick"; color: { argb: string } };

// ─── Style helpers ──────────────────────────────────────────────────────────

const bdr = (style: Border["style"] = "thin"): Border => ({
  style,
  color: { argb: C.bdr },
});

const allBdr = (s: Border["style"] = "thin") => ({
  top: bdr(s),
  left: bdr(s),
  bottom: bdr(s),
  right: bdr(s),
});

const solidFill = (argb: string) => ({
  type: "pattern" as const,
  pattern: "solid" as const,
  fgColor: { argb },
});

function cell(
  c: Cell,
  value: Cell["value"],
  {
    bold = false,
    align = "left" as "left" | "right" | "center",
    argb = C.ink,
    fill,
    numFmt,
    size = 10,
    italic = false,
    indent,
  }: {
    bold?: boolean;
    align?: "left" | "right" | "center";
    argb?: string;
    fill?: string;
    numFmt?: string;
    size?: number;
    italic?: boolean;
    indent?: number;
  } = {},
) {
  c.value = value;
  c.font = { name: "Courier New", bold, size, italic, color: { argb } };
  c.alignment = { horizontal: align, vertical: "middle", indent };
  if (fill) c.fill = solidFill(fill);
  if (numFmt) c.numFmt = numFmt;
  c.border = allBdr();
}

function sectionBanner(ws: Worksheet, label: string, cols: number) {
  const row = ws.addRow([]);
  ws.mergeCells(row.number, 1, row.number, cols);
  const c = row.getCell(1);
  c.value = label.toUpperCase();
  c.font = {
    name: "Courier New",
    bold: true,
    size: 11,
    color: { argb: C.orange },
  };
  c.fill = solidFill(C.dark);
  c.border = allBdr("medium");
  c.alignment = { horizontal: "left", indent: 1, vertical: "middle" };
  row.height = 22;
}

function titleRows(
  ws: Worksheet,
  title: string,
  subtitle: string,
  cols: number,
) {
  const r1 = ws.addRow([]);
  ws.mergeCells(r1.number, 1, r1.number, cols);
  const c1 = r1.getCell(1);
  c1.value = "OBRA PRO";
  c1.font = {
    name: "Courier New",
    bold: true,
    size: 16,
    color: { argb: C.orange },
  };
  c1.fill = solidFill(C.dark);
  c1.alignment = { horizontal: "center", vertical: "middle" };
  r1.height = 34;

  const r2 = ws.addRow([]);
  ws.mergeCells(r2.number, 1, r2.number, cols);
  const c2 = r2.getCell(1);
  c2.value = title.toUpperCase();
  c2.font = {
    name: "Courier New",
    bold: true,
    size: 11,
    color: { argb: C.cream },
  };
  c2.fill = solidFill(C.dark);
  c2.alignment = { horizontal: "center" };
  r2.height = 20;

  const r3 = ws.addRow([]);
  ws.mergeCells(r3.number, 1, r3.number, cols);
  const c3 = r3.getCell(1);
  c3.value = subtitle;
  c3.font = {
    name: "Courier New",
    size: 9,
    italic: true,
    color: { argb: C.muted },
  };
  c3.fill = solidFill(C.beige);
  c3.alignment = { horizontal: "center" };
  r3.height = 14;

  ws.addRow([]).height = 6; // spacer
}

function hdrRow(ws: Worksheet, labels: string[]) {
  const row = ws.addRow([]);
  labels.forEach((l, i) => {
    const c = row.getCell(i + 1);
    c.value = l.toUpperCase();
    c.font = {
      name: "Courier New",
      bold: true,
      size: 9,
      color: { argb: C.muted },
    };
    c.fill = solidFill(C.beige);
    c.border = allBdr();
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  });
  row.height = 18;
}

function spacer(ws: Worksheet) {
  ws.addRow([]).height = 8;
}

function totalLine(
  ws: Worksheet,
  label: string,
  value: number,
  cols: number,
  accent = false,
) {
  const row = ws.addRow([]);
  ws.mergeCells(row.number, 1, row.number, cols - 1);
  const lc = row.getCell(1);
  lc.value = label.toUpperCase();
  lc.font = {
    name: "Courier New",
    bold: accent,
    size: accent ? 12 : 10,
    color: { argb: accent ? C.cream : C.ink },
  };
  lc.fill = solidFill(accent ? C.dark : C.beige);
  lc.border = allBdr(accent ? "medium" : "thin");
  lc.alignment = { horizontal: "left", indent: 2, vertical: "middle" };

  const vc = row.getCell(cols);
  vc.value = value;
  vc.numFmt = "#.##0";
  vc.font = {
    name: "Courier New",
    bold: true,
    size: accent ? 14 : 10,
    color: { argb: accent ? C.orange : C.ink },
  };
  vc.fill = solidFill(accent ? C.dark : C.beige);
  vc.border = allBdr(accent ? "medium" : "thin");
  vc.alignment = { horizontal: "right", vertical: "middle" };
  row.height = accent ? 26 : 18;
}

// ─── HOJA 1: PRESUPUESTO NCh 1156 ────────────────────────────────────────────
function buildPresupuesto(
  wb: Workbook,
  partidas: Partida[],
  config: ConfiguracionEconomica | null,
  proyectoNombre: string,
) {
  const ws = wb.addWorksheet("Presupuesto", {
    properties: { tabColor: { argb: "FF1F1C18" } },
  });
  const COLS = 6;
  ws.columns = [
    { width: 14 }, // Código
    { width: 44 }, // Descripción
    { width: 8 }, // Und
    { width: 14 }, // Cantidad
    { width: 18 }, // P.Unit
    { width: 22 }, // Total
  ];

  titleRows(
    ws,
    partidas.some((p) => p.creadoPorImportacion)
      ? `Presupuesto de Obra`
      : `Presupuesto de Obra — NCh 1156`,
    `Proyecto: ${proyectoNombre}  ·  Generado: ${formatFechaConOpciones(new Date())}`,
    COLS,
  );
  hdrRow(ws, [
    "Código",
    "Descripción",
    "Und",
    "Cantidad",
    "P. Unit $",
    "Total $",
  ]);

  // Agrupar por prefijo de código (capítulo)
  const capitulos = new Map<string, Partida[]>();
  partidas.forEach((p) => {
    const cap = claveCapitulo(p.codigo);
    if (!capitulos.has(cap)) capitulos.set(cap, []);
    capitulos.get(cap)!.push(p);
  });

  let costoDirecto = 0;

  capitulos.forEach((items, cap) => {
    const nombre = nombreDeCapitulo(cap, items);
    // Fila de capítulo
    const capRow = ws.addRow([]);
    ws.mergeCells(capRow.number, 1, capRow.number, COLS);
    const cc = capRow.getCell(1);
    cc.value =
      cap === "CUB" || cap === "O" || nombre === `Capítulo ${cap}` ? nombre : `Capítulo ${cap} · ${nombre}`;
    cc.font = {
      name: "Courier New",
      bold: true,
      size: 11,
      color: { argb: C.cream },
    };
    cc.fill = solidFill(C.dark);
    cc.border = allBdr("medium");
    cc.alignment = { horizontal: "left", indent: 1, vertical: "middle" };
    capRow.height = 22;

    items.forEach((p) => {
      const total = p.cantidad * p.precioUnitario;
      costoDirecto += total;
      const row = ws.addRow([]);
      cell(row.getCell(1), p.codigo, { indent: 1 });
      cell(row.getCell(2), p.descripcion, { bold: true });
      cell(row.getCell(3), p.unidad, { align: "center" });
      cell(row.getCell(4), p.cantidad, { align: "right", numFmt: "#.##0.00" });
      cell(row.getCell(5), p.precioUnitario, {
        align: "right",
        numFmt: "#.##0",
      });
      cell(row.getCell(6), total, {
        align: "right",
        numFmt: "#.##0",
        bold: true,
      });
      row.height = 16;
    });
  });

  spacer(ws);
  sectionBanner(ws, "Resumen Económico", COLS);
  spacer(ws);

  // Mismo motor que la pantalla: misma cascada, bases y gastos generales
  // itemizados. Antes el Excel recalculaba todo sobre el CD por su cuenta.
  const cierre = calcularCierreFinanciero(
    costoDirecto,
    config ?? CONFIGURACION_ECONOMICA_DEFAULT,
  );
  const pctTxt = (n: number) => n.toLocaleString("es-CL", { maximumFractionDigits: 2 });

  totalLine(ws, "Costo Directo", cierre.costoDirecto, COLS);
  const lineasDe = (grupos: NonNullable<typeof cierre.desglose>["gastosGenerales"]["grupos"]) => {
    for (const g of grupos) {
      if (g.lineas.length === 0) continue;
      totalLine(ws, `   ${ETIQUETA_GRUPO[g.grupo]}`, g.total, COLS);
      for (const l of g.lineas) {
        totalLine(ws, `      ${l.descripcion || "(sin descripción)"}`, l.total, COLS);
      }
    }
  };
  if (cierre.desglose) {
    totalLine(
      ws,
      `Costos indirectos de obra (${pctTxt(cierre.costosIndirectos.pct)}% del CD)`,
      cierre.costosIndirectos.monto,
      COLS,
    );
    lineasDe(cierre.desglose.costosIndirectos.grupos);
    totalLine(ws, "Costo de obra", cierre.costoObra, COLS, false);
  }
  totalLine(
    ws,
    `Gastos Generales${cierre.desglose ? " de la empresa" : ""} (${pctTxt(cierre.gastosGenerales.pct)}% del CD)`,
    cierre.gastosGenerales.monto,
    COLS,
  );
  if (cierre.desglose) lineasDe(cierre.desglose.gastosGenerales.grupos);
  totalLine(ws, `Imprevistos (${pctTxt(cierre.imprevistos.pct)}%)`, cierre.imprevistos.monto, COLS);
  totalLine(ws, `Utilidad (${pctTxt(cierre.utilidad.pct)}%)`, cierre.utilidad.monto, COLS);
  totalLine(ws, "Total Neto", cierre.subtotalNeto, COLS, false);
  totalLine(ws, `IVA (${cierre.ivaPct}%)`, cierre.montoIva, COLS);
  totalLine(ws, "TOTAL PRESUPUESTO", cierre.totalPresupuesto, COLS, true);

  spacer(ws);
  spacer(ws);
  // Pie de firma
  const sigRow = ws.addRow([]);
  ws.mergeCells(sigRow.number, 1, sigRow.number, 3);
  ws.mergeCells(sigRow.number, 4, sigRow.number, COLS);
  sigRow.getCell(1).value = "Responsable Técnico";
  sigRow.getCell(4).value = "V° B° Mandante";
  [1, 4].forEach((ci) => {
    sigRow.getCell(ci).font = {
      name: "Courier New",
      size: 9,
      color: { argb: C.muted },
    };
    sigRow.getCell(ci).alignment = { horizontal: "center" };
    sigRow.getCell(ci).border = { bottom: bdr("medium") };
  });
}

// ─── HOJA 2: ESTADOS DE PAGO ─────────────────────────────────────────────────
function buildEdp(
  wb: Workbook,
  edps: EDP[],
  partidas: Partida[],
  proyectoNombre: string,
) {
  const ws = wb.addWorksheet("Est.Pago", {
    properties: { tabColor: { argb: "FF2D6A4F" } },
  });
  const COLS = 8;
  ws.columns = [
    { width: 6 }, // N°
    { width: 12 }, // Fecha
    { width: 12 }, // Estado
    { width: 16 }, // Monto Neto
    { width: 16 }, // IVA
    { width: 18 }, // Total Bruto
    { width: 12 }, // % Avance
    { width: 12 }, // Observaciones
  ];

  titleRows(
    ws,
    "Historial de Estados de Pago",
    `Proyecto: ${proyectoNombre}`,
    COLS,
  );
  hdrRow(ws, [
    "N°",
    "Fecha",
    "Estado",
    "Monto Neto $",
    "IVA $",
    "Total Bruto $",
    "% Avance",
    "Obs.",
  ]);

  let totalFacturado = 0;

  edps.forEach((e) => {
    const row = ws.addRow([]);
    const isPaid = e.estado === "pagado" || e.estado === "aprobado";
    const fillArgb = isPaid ? undefined : C.beige;

    cell(row.getCell(1), e.numero, { align: "center", bold: true });
    cell(row.getCell(2), e.fecha, { align: "center", fill: fillArgb });
    cell(row.getCell(3), e.estado.toUpperCase(), {
      align: "center",
      argb:
        e.estado === "pagado"
          ? C.green
          : e.estado === "aprobado"
            ? C.blue
            : e.estado === "enviado"
              ? "FFCA8A04"
              : C.muted,
      bold: isPaid,
      fill: fillArgb,
    });
    cell(row.getCell(4), e.montoNeto, {
      align: "right",
      numFmt: "#.##0",
      fill: fillArgb,
    });
    cell(row.getCell(5), e.iva, {
      align: "right",
      numFmt: "#.##0",
      fill: fillArgb,
    });
    cell(row.getCell(6), e.montoTotal, {
      align: "right",
      numFmt: "#.##0",
      bold: isPaid,
      fill: fillArgb,
    });
    cell(
      row.getCell(7),
      e.partidas?.reduce((s, p) => s + (p.avancePct ?? 0), 0) /
        Math.max(1, e.partidas?.length ?? 1) /
        100,
      {
        align: "right",
        numFmt: "0%",
        fill: fillArgb,
      },
    );
    cell(row.getCell(8), e.observaciones?.slice(0, 40) ?? "", {
      fill: fillArgb,
    });
    row.height = 16;

    if (isPaid) totalFacturado += e.montoTotal;
  });

  spacer(ws);
  totalLine(
    ws,
    "Total Cobrado (aprobado + pagado)",
    totalFacturado,
    COLS,
    true,
  );

  // Detalle de partidas por EDP si tiene el dato
  edps.forEach((e) => {
    if (!e.partidas?.length) return;
    spacer(ws);
    sectionBanner(ws, `EDP N° ${e.numero} — Detalle de Partidas`, COLS);
    hdrRow(ws, [
      "#",
      "Partida",
      "Und",
      "Contratado",
      "% Ant.",
      "% Periodo",
      "% Acum.",
      "$ EDP",
    ]);

    e.partidas.forEach((ep, idx) => {
      const partidaBase = partidas.find((p) => p.id === ep.partidaId);
      const row = ws.addRow([]);
      cell(row.getCell(1), idx + 1, { align: "center" });
      cell(row.getCell(2), ep.descripcion, { bold: true });
      cell(row.getCell(3), partidaBase?.unidad ?? "", { align: "center" });
      cell(row.getCell(4), ep.cantidadContrato, {
        align: "right",
        numFmt: "#.##0.00",
      });
      cell(row.getCell(5), ep.avanceAnteriorPct / 100, {
        align: "right",
        numFmt: "0%",
      });
      cell(row.getCell(6), (ep.avancePct - ep.avanceAnteriorPct) / 100, {
        align: "right",
        numFmt: "0%",
        bold: true,
        argb: C.orange,
      });
      cell(row.getCell(7), ep.avancePct / 100, {
        align: "right",
        numFmt: "0%",
      });
      cell(row.getCell(8), ep.montoEDP, {
        align: "right",
        numFmt: "#.##0",
        bold: true,
      });
      row.height = 16;
    });
  });
}

// ─── HOJA 3: CONTROL DE COSTOS ───────────────────────────────────────────────
function buildControlCostos(
  wb: Workbook,
  partidas: Partida[],
  proyectoNombre: string,
) {
  const ws = wb.addWorksheet("Control Costos", {
    properties: { tabColor: { argb: "FFA53410" } },
  });
  const COLS = 8;
  ws.columns = [
    { width: 12 }, // Código
    { width: 38 }, // Partida
    { width: 8 }, // Und
    { width: 14 }, // Cant.
    { width: 18 }, // Presupuestado $
    { width: 18 }, // Incurrido $
    { width: 18 }, // Comprometido $
    { width: 14 }, // Desviación %
  ];

  titleRows(
    ws,
    "Control de Costos — Presupuestado vs Incurrido",
    `Proyecto: ${proyectoNombre}`,
    COLS,
  );
  hdrRow(ws, [
    "Código",
    "Partida",
    "Und",
    "Cantidad",
    "Presupuestado $",
    "Incurrido $",
    "Comprometido $",
    "Desv. %",
  ]);

  let totPres = 0,
    totInc = 0,
    totComp = 0;

  partidas.forEach((p) => {
    const pres = p.cantidad * p.precioUnitario;
    const inc = p.costoIncurridoTotal ?? 0;
    const comp = p.costoComprometido ?? 0;
    const desvPct = pres > 0 ? (inc - pres) / pres : 0;
    const warn = inc > pres;

    totPres += pres;
    totInc += inc;
    totComp += comp;

    const row = ws.addRow([]);
    cell(row.getCell(1), p.codigo, { indent: 1 });
    cell(row.getCell(2), p.descripcion, { bold: true });
    cell(row.getCell(3), p.unidad, { align: "center" });
    cell(row.getCell(4), p.cantidad, { align: "right", numFmt: "#.##0.00" });
    cell(row.getCell(5), pres, { align: "right", numFmt: "#.##0" });
    cell(row.getCell(6), inc, {
      align: "right",
      numFmt: "#.##0",
      argb: warn ? C.red : C.green,
      bold: warn,
      fill: warn ? "FFFCE8E6" : undefined,
    });
    cell(row.getCell(7), comp, { align: "right", numFmt: "#.##0" });
    cell(row.getCell(8), desvPct, {
      align: "right",
      numFmt: "+0%;-0%;0%",
      argb: warn ? C.red : C.green,
      bold: warn,
    });
    row.height = 16;
  });

  spacer(ws);
  sectionBanner(ws, "Totales", COLS);

  [
    ["Total Presupuestado", totPres],
    ["Total Incurrido", totInc],
    ["Total Comprometido", totComp],
    ["Desviación Neta", totInc - totPres],
  ].forEach(([l, v], i) => {
    totalLine(ws, l as string, v as number, COLS, i === 3);
  });
}

// ─── PUNTO DE ENTRADA PÚBLICO ─────────────────────────────────────────────────
export interface ExportOptions {
  proyectoId: string;
  proyectoNombre?: string;
  partidas: Partida[];
  edps: EDP[];
  configEconomica: ConfiguracionEconomica | null;
}

/**
 * Genera el .xlsx y lo descarga en el navegador.
 * Se llama desde PanelPresupuestoMaestro con los datos en vivo del panel.
 */
export async function exportarPresupuestoMaestroExcel(
  opts: ExportOptions,
): Promise<void> {
  const ExcelJS = (await import("exceljs")) as unknown as ExcelJSModule;
  const wb: Workbook = new ExcelJS.Workbook();

  const nombre = opts.proyectoNombre ?? "Proyecto";

  wb.creator = "OBRA PRO";
  wb.created = new Date();
  wb.modified = new Date();
  wb.title = `Presupuesto — ${nombre}`;

  buildPresupuesto(wb, opts.partidas, opts.configEconomica, nombre);
  // La hoja de estados de pago solo va si hay estados de pago que mostrar.
  if (opts.edps.length > 0) buildEdp(wb, opts.edps, opts.partidas, nombre);
  buildControlCostos(wb, opts.partidas, nombre);

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const date = fechaISOChile();
  a.href = url;
  a.download = `ObraPro_${nombre.replace(/\s+/g, "_").slice(0, 30)}_${date}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 100);
}
