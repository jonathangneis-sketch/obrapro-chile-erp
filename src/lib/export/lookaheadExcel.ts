/**
 * Lookahead → Excel (exceljs). Se carga bajo demanda y funciona en el
 * navegador y en el servidor. Hojas: Resumen, una por semana, Restricciones
 * (lista plana para filtrar) y Atrasadas y sin fecha.
 *
 * Identidad ObraPro: cabeceras en tinta con texto blanco, sin colores
 * decorativos; el estado se distingue por texto, no por color de relleno.
 */

import type ExcelJS from "exceljs";
import { esFechaISO, formatoCorto, formatoDiaMes } from "@/lib/domain/asistentes/lookahead/fechas";
import { ETIQUETA_TIPO } from "@/lib/domain/asistentes/lookahead/tarjetas";
import type {
  ActividadEvaluada,
  EstadoActividad,
  FuenteDato,
  ResultadoLookahead,
} from "@/lib/domain/asistentes/lookahead/tipos";
import { AVISO_IA } from "@/lib/ai/asistentes/tipos";

export const ETIQUETA_ESTADO: Record<EstadoActividad, string> = {
  lista: "Lista",
  con_restriccion: "Con restricción",
  bloqueada: "Bloqueada",
};

export const ETIQUETA_FUENTE: Record<FuenteDato, string> = {
  cronograma: "Cronograma",
  requerimientos: "Solicitudes y órdenes de compra",
  planos_rfi: "Planos y RDI",
  cuadrillas: "Cuadrillas (Plan semanal)",
  permisos: "Permisos",
};

export interface OpcionesExcelLookahead {
  obra: string;
  empresa?: string;
  resumen?: { texto: string; accionesSugeridas: string[]; estado: string; generadoConIA: boolean } | null;
}

const TINTA = "FF0A0A0A";
const BORDE = "FFDCDCD5";

function aDate(f: string | null): Date | null {
  if (!f || !esFechaISO(f)) return null;
  return new Date(Date.UTC(Number(f.slice(0, 4)), Number(f.slice(5, 7)) - 1, Number(f.slice(8, 10))));
}

function nombreHoja(base: string, usados: Set<string>): string {
  let n = base.replace(/[\\/?*[\]:]/g, " ").slice(0, 31).trim() || "Hoja";
  let i = 2;
  while (usados.has(n.toLowerCase())) n = `${n.slice(0, 28)} ${i++}`;
  usados.add(n.toLowerCase());
  return n;
}

function estilarCabecera(fila: ExcelJS.Row) {
  fila.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TINTA } };
    c.alignment = { vertical: "middle", wrapText: true };
  });
  fila.height = 22;
}

function bordear(fila: ExcelJS.Row) {
  fila.eachCell((c) => {
    c.border = { bottom: { style: "thin", color: { argb: BORDE } } };
    c.alignment = { vertical: "top", wrapText: true };
  });
}

const COLUMNAS_DETALLE = [
  { header: "Actividad", key: "actividad", width: 38 },
  { header: "Inicio", key: "inicio", width: 12, style: { numFmt: "dd-mm-yyyy" } },
  { header: "Término", key: "fin", width: 12, style: { numFmt: "dd-mm-yyyy" } },
  { header: "Avance %", key: "avance", width: 10 },
  { header: "Estado", key: "estado", width: 16 },
  { header: "Tipo de restricción", key: "tipo", width: 22 },
  { header: "Restricción", key: "restriccion", width: 58 },
  { header: "Quién la libera", key: "responsable", width: 28 },
  { header: "Fecha de liberación", key: "liberacion", width: 16, style: { numFmt: "dd-mm-yyyy" } },
  { header: "¿Llega a tiempo?", key: "aTiempo", width: 16 },
];

function agregarFilasActividad(hoja: ExcelJS.Worksheet, a: ActividadEvaluada) {
  const base = {
    actividad: a.codigo && !a.nombre.startsWith(a.codigo) ? `${a.codigo} ${a.nombre}` : a.nombre,
    inicio: aDate(a.inicio),
    fin: aDate(a.fin),
    avance: a.avance === null ? "" : Math.round(a.avance),
    estado: ETIQUETA_ESTADO[a.estado],
  };
  if (a.restricciones.length === 0) {
    bordear(hoja.addRow({ ...base, tipo: "", restriccion: a.cumplidas.length ? `Sin restricciones registradas. Verificado: ${a.cumplidas.map((c) => c.descripcion).join(" ")}` : "Sin restricciones registradas", responsable: "", liberacion: null, aTiempo: "" }));
    return;
  }
  a.restricciones.forEach((r, i) => {
    bordear(
      hoja.addRow({
        actividad: i === 0 ? base.actividad : "",
        inicio: i === 0 ? base.inicio : null,
        fin: i === 0 ? base.fin : null,
        avance: i === 0 ? base.avance : "",
        estado: i === 0 ? base.estado : "",
        tipo: ETIQUETA_TIPO[r.tipo],
        restriccion: r.detalle ? `${r.descripcion} ${r.detalle}` : r.descripcion,
        responsable: r.responsable ?? "Sin responsable asignado",
        liberacion: aDate(r.fechaLiberacion),
        aTiempo: r.fechaLiberacion === null ? (r.fechaVencida ? `No (venció el ${formatoCorto(r.fechaVencida)})` : "Sin fecha comprometida") : r.enRiesgo ? "No" : "Sí",
      }),
    );
  });
}

function hojaDetalle(libro: ExcelJS.Workbook, nombre: string, actividades: readonly ActividadEvaluada[], vacio: string) {
  const hoja = libro.addWorksheet(nombre, { views: [{ state: "frozen", ySplit: 1 }] });
  hoja.columns = COLUMNAS_DETALLE;
  estilarCabecera(hoja.getRow(1));
  if (actividades.length === 0) {
    hoja.addRow({ actividad: vacio });
  } else {
    for (const a of actividades) agregarFilasActividad(hoja, a);
  }
  hoja.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: COLUMNAS_DETALLE.length } };
  return hoja;
}

export async function construirExcelLookahead(r: ResultadoLookahead, o: OpcionesExcelLookahead): Promise<Blob> {
  const ExcelJSModulo = (await import("exceljs")).default;
  const libro = new ExcelJSModulo.Workbook();
  libro.creator = "ObraPro";
  libro.created = new Date();
  const usados = new Set<string>();

  // ── Resumen ────────────────────────────────────────────────────────────────
  const res = libro.addWorksheet(nombreHoja("Resumen", usados));
  res.columns = [{ width: 34 }, { width: 22 }, { width: 22 }, { width: 70 }];
  const titulo = res.addRow([`Lookahead de ${r.semanasSolicitadas} semanas`]);
  titulo.font = { bold: true, size: 16 };
  res.addRow([o.obra]).font = { bold: true, size: 11 };
  if (o.empresa) res.addRow([o.empresa]);
  res.addRow([`Calculado el ${formatoCorto(r.hoy)} · ventana ${formatoCorto(r.ventana.desde)} al ${formatoCorto(r.ventana.hasta)} (semanas ISO, lunes a domingo, hora de Chile)`]);
  res.addRow([]);

  const kpi = res.addRow(["Indicador", "Cantidad"]);
  estilarCabecera(kpi);
  const filasKpi: [string, number][] = [
    ["Actividades en la ventana", r.resumen.actividadesEnVentana],
    ["Listas", r.resumen.lista],
    ["Con restricción", r.resumen.con_restriccion],
    ["Bloqueadas", r.resumen.bloqueada],
    ["Atrasadas (terminaban antes de la ventana)", r.resumen.atrasadas],
    ["Sin fecha que permita ubicarlas", r.resumen.sinFecha],
    ["Restricciones abiertas", r.resumen.restriccionesAbiertas],
    ["Restricciones que no llegan a tiempo", r.resumen.restriccionesEnRiesgo],
  ];
  for (const [k, v] of filasKpi) bordear(res.addRow([k, v]));
  res.addRow([]);

  const sem = res.addRow(["Semana", "Del", "Al", "Listas / con restricción / bloqueadas"]);
  estilarCabecera(sem);
  for (const s of r.semanas) {
    bordear(res.addRow([`Semana ${s.indice} · ${s.etiqueta}`, formatoDiaMes(s.lunes), formatoDiaMes(s.domingo), `${s.conteo.lista} / ${s.conteo.con_restriccion} / ${s.conteo.bloqueada}`]));
  }
  res.addRow([]);

  const ej = res.addRow(["Lo que ya puedes ejecutar"]);
  estilarCabecera(ej);
  const nombreDe = new Map(r.actividades.map((a) => [a.id, a]));
  if (r.puedesEjecutarYa.length === 0) res.addRow(["Ninguna actividad está lista para arrancar esta semana según los datos cargados."]);
  for (const id of r.puedesEjecutarYa) {
    const a = nombreDe.get(id);
    if (a) bordear(res.addRow([a.nombre, a.inicio ? `Inicio ${formatoCorto(a.inicio)}` : "", a.fin ? `Término ${formatoCorto(a.fin)}` : ""]));
  }
  res.addRow([]);

  const lib = res.addRow(["Quién libera", "Restricciones", "Fecha más próxima", "No llegan a tiempo"]);
  estilarCabecera(lib);
  if (r.liberaPorResponsable.length === 0) res.addRow(["Sin restricciones abiertas."]);
  for (const g of r.liberaPorResponsable) {
    bordear(res.addRow([g.responsable ?? "Sin responsable asignado", g.restricciones, g.proximaFecha ? formatoCorto(g.proximaFecha) : "Sin fecha comprometida", g.enRiesgo]));
  }
  res.addRow([]);

  const cob = res.addRow(["Fuente de datos", "Estado", "Registros", "Detalle"]);
  estilarCabecera(cob);
  for (const c of r.cobertura) bordear(res.addRow([ETIQUETA_FUENTE[c.fuente], c.conDatos ? "Con datos" : "Sin datos", c.registros, c.detalle]));
  res.addRow([]);
  res.addRow(["«Lista» significa que no hay restricciones registradas en los datos cargados; las fuentes sin datos no pudieron verificarse."]);

  if (r.pendientesDeObra.length > 0) {
    res.addRow([]);
    estilarCabecera(res.addRow(["Pendientes de la obra sin actividad asociada", "Responsable", "Fecha", "Detalle"]));
    for (const p of r.pendientesDeObra) bordear(res.addRow([p.descripcion, p.responsable ?? "Sin responsable asignado", p.fecha ? formatoCorto(p.fecha) : "", p.detalle ?? ""]));
  }
  if (r.advertencias.length > 0) {
    res.addRow([]);
    estilarCabecera(res.addRow(["Advertencias"]));
    for (const a of r.advertencias) res.addRow([a]);
  }
  if (o.resumen) {
    res.addRow([]);
    estilarCabecera(res.addRow([`Resumen ejecutivo (${o.resumen.estado})`]));
    for (const linea of o.resumen.texto.split(/\n+/)) res.addRow([linea]);
    if (o.resumen.accionesSugeridas.length > 0) {
      res.addRow(["Acciones sugeridas"]).font = { bold: true };
      for (const a of o.resumen.accionesSugeridas) res.addRow([`• ${a}`]);
    }
    if (o.resumen.generadoConIA) res.addRow([AVISO_IA]).font = { italic: true };
  }
  res.eachRow((fila) => {
    fila.eachCell((c) => {
      if (!c.alignment) c.alignment = { vertical: "top", wrapText: true };
    });
  });

  // ── Una hoja por semana ────────────────────────────────────────────────────
  for (const s of r.semanas) {
    const ids = new Set(s.actividades.map((x) => x.id));
    hojaDetalle(
      libro,
      nombreHoja(`S${s.indice} ${s.etiqueta} (${formatoDiaMes(s.lunes)})`, usados),
      r.actividades.filter((a) => ids.has(a.id)),
      "Sin actividades programadas en esta semana.",
    );
  }

  // ── Restricciones (plana) ──────────────────────────────────────────────────
  hojaDetalle(
    libro,
    nombreHoja("Restricciones", usados),
    r.actividades.filter((a) => a.restricciones.length > 0),
    "No hay restricciones abiertas.",
  );

  // ── Atrasadas y sin fecha ──────────────────────────────────────────────────
  hojaDetalle(
    libro,
    nombreHoja("Atrasadas y sin fecha", usados),
    r.actividades.filter((a) => a.atrasada || a.sinFecha),
    "No hay actividades atrasadas ni sin fecha.",
  );

  const buffer = await libro.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
