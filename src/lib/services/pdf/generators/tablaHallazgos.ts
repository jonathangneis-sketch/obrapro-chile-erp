/**
 * Tabla de hallazgos normativos para las memorias en PDF.
 *
 * ── Por qué existe ───────────────────────────────────────────────────────────
 * La Parte D del cierre de ingeniería: lo que se ve en pantalla tiene que
 * estar en el documento que se firma. Si el proyecto NO cumple, el PDF lo
 * dice: las filas «No cumple» van visibles, no escondidas en un anexo.
 *
 * Es un helper y no un metodo de cada generador porque las tres memorias
 * (electrica, gas y sanitaria) usan la misma libreria (jspdf + jspdf-autotable)
 * y el mismo estilo de tabla. Lo que cambia entre ellas es el encabezado, y eso
 * lo recibe como callback.
 */
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export interface OpcionesTablaHallazgos {
  /** Encabezado de la sección. Ya se imprime arriba de la tabla. */
  titulo: string;
  /** Encabezados de las columnas. */
  headers: string[];
  /** Ancho relativo de cada columna (proporciones, no px). */
  anchos?: number[];
  /** Filas de la tabla. */
  filas: string[][];
  /** Indice de la columna que lleva el estado (para colorearla). */
  columnaEstado?: number;
  /**
   * Devuelve el color del texto de una fila, o null para el color por
   * defecto. Se usa para marcar «No cumple» en rojo y «Cumple» en verde.
   */
  colorDeFila?: (fila: string[]) => [number, number, number] | null;
  /** Posicion vertical donde empieza la tabla. */
  y: number;
  /** Margenes laterales. */
  margen?: { left: number; right: number };
  /** Tamano de fuente. */
  fontSize?: number;
}

const OK: [number, number, number] = [22, 163, 74];
const WARN: [number, number, number] = [220, 38, 38];

/**
 * Imprime la tabla de hallazgos y devuelve la coordenada vertical donde
 * termina, para que el generador siga con la siguiente seccion.
 */
export function renderTablaHallazgos(
  doc: jsPDF,
  opciones: OpcionesTablaHallazgos,
): number {
  const { titulo, filas, columnaEstado, colorDeFila, y } = opciones;
  const margen = opciones.margen ?? { left: 20, right: 20 };
  const fontSize = opciones.fontSize ?? 8;

  doc.setFont("courier", "bold");
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);
  doc.text(titulo.toUpperCase(), 20, y);
  const yTabla = y + 6;

  if (filas.length === 0) {
    doc.setFont("courier", "normal");
    doc.setFontSize(fontSize);
    doc.setTextColor(90, 90, 90);
    doc.text("Sin hallazgos registrados.", 20, yTabla);
    doc.setTextColor(0, 0, 0);
    return yTabla + 6;
  }

  autoTable(doc, {
    startY: yTabla,
    head: [opciones.headers ?? []],
    body: filas,
    theme: "grid",
    headStyles: {
      font: "courier",
      fillColor: [0, 0, 0],
      textColor: 255,
      fontStyle: "bold",
      fontSize,
    },
    styles: {
      font: "courier",
      fontSize,
      cellPadding: 3,
      lineWidth: 1,
      lineColor: [0, 0, 0],
      textColor: [0, 0, 0],
    },
    columnStyles: opciones.anchos
      ? Object.fromEntries(opciones.anchos.map((w, i) => [i, { cellWidth: w }]))
      : undefined,
    didParseCell: (hook) => {
      if (hook.section !== "body") return;
      const fila = filas[hook.row.index] ?? [];
      const color = colorDeFila ? colorDeFila(fila) : null;
      if (color) {
        hook.cell.styles.textColor = color;
        hook.cell.styles.fontStyle = "bold";
        return;
      }
      if (columnaEstado !== undefined && hook.column.index === columnaEstado) {
        const valor = String(fila[columnaEstado] ?? "").toUpperCase();
        if (valor.includes("NO CUMPLE") || valor.includes("INCUMPLE")) {
          hook.cell.styles.textColor = WARN;
          hook.cell.styles.fontStyle = "bold";
        } else if (valor.includes("CUMPLE")) {
          hook.cell.styles.textColor = OK;
          hook.cell.styles.fontStyle = "bold";
        }
      }
    },
    margin: { ...margen, top: margen.left },
  });

  return (
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
      .finalY ?? yTabla
  );
}
