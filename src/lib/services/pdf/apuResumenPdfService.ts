import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { APUEngine, type APUDetallado } from "@/lib/engines/apuEngine";
import { formatCLP } from "@/lib/formato";
import { empresaDocumentosActual } from "@/lib/pdf/marca/empresaActual";
import {
  dibujarMembreteJsPdf,
  estamparIdentidadJsPdf,
  ESTILO_TABLA_OBRAPRO,
} from "@/lib/pdf/marca/jspdfMarca";
import { COLOR_DOC, rgb } from "@/lib/pdf/marca/tokens";

export interface ApuResumenPdfInput {
  partidas: readonly APUDetallado[];
  leyesPct: number;
  costoDirecto: number;
}

interface JsPdfConAutoTable extends jsPDF {
  lastAutoTable?: { finalY?: number };
}

function obtenerFinalY(doc: JsPdfConAutoTable, fallback: number): number {
  return doc.lastAutoTable?.finalY ?? fallback;
}

/**
 * Construye el PDF de Análisis de Precios Unitarios (APU Detallado) con la
 * identidad ObraPro (membrete, tablas con cabecera negra y pie institucional).
 */
export function generarApuResumenPdf({
  partidas,
  leyesPct,
  costoDirecto,
}: ApuResumenPdfInput): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const empresa = empresaDocumentosActual();
  let y = dibujarMembreteJsPdf(doc, {
    empresa,
    tipo: `Leyes sociales ${(leyesPct * 100).toFixed(0)}%`,
    titulo: "Análisis de precios unitarios",
    subtitulo: `${partidas.length} partida(s)`,
  });

  const [nR, nG, nB] = rgb(COLOR_DOC.naranja);
  const [tR, tG, tB] = rgb(COLOR_DOC.tinta);

  for (const p of partidas) {
    const c = APUEngine.calcularAPUDetallado(p, leyesPct);
    if (y > 250) {
      doc.addPage();
      y = 20;
    }
    doc.setFillColor(nR, nG, nB);
    doc.rect(14, y - 2.6, 1.6, 1.6, "F");
    doc.setFontSize(9);
    doc.setTextColor(tR, tG, tB);
    doc.setFont("helvetica", "bold");
    doc.text(`${p.codigo} — ${p.descripcion} (${p.unidad})`, 18, y);
    y += 3;

    autoTable(doc, {
      ...ESTILO_TABLA_OBRAPRO,
      startY: y,
      head: [["Ítem", "Descripción", "Precio / rendimiento", "Costo unitario"]],
      body: [
        ...c.materiales.map((m) => [
          "Material",
          m.descripcion,
          `${formatCLP(m.precioComercial)} × ${m.consumo}`,
          formatCLP(m.costoUnitario ?? 0),
        ]),
        ...c.manoObra.map((m) => [
          "M.O. + L.S.",
          m.cargo,
          `${formatCLP(m.sueldoDiarioCLP ?? 0)} × ${m.rendimientoHD} HD`,
          formatCLP(m.costoUnitario ?? 0),
        ]),
        ...c.herramientas.map((h) => [
          "Herramientas",
          h.descripcion,
          `Factor ${h.factorDesgaste}`,
          formatCLP(h.costoUnitario ?? 0),
        ]),
      ],
      foot: [
        ["", "", "Precio unitario", formatCLP(c.precioUnitario ?? 0)],
        [
          "",
          `Cantidad: ${p.cantidad} ${p.unidad}`,
          "Total neto",
          formatCLP(c.totalNeto ?? 0),
        ],
      ],
      columnStyles: {
        2: { halign: "right" },
        3: { halign: "right", font: "courier" },
      },
      margin: { left: 14, right: 14, bottom: 24 },
    });
    y = obtenerFinalY(doc, y) + 9;
  }

  if (y > 262) {
    doc.addPage();
    y = 20;
  }
  doc.setFillColor(tR, tG, tB);
  doc.rect(14, y, 182, 11, "F");
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  doc.text("COSTO DIRECTO TOTAL", 18, y + 7.2);
  doc.setFont("courier", "bold");
  doc.text(formatCLP(costoDirecto), 192, y + 7.2, { align: "right" });

  estamparIdentidadJsPdf(doc, { empresa, omitirLogoEnPrimera: true });
  return doc;
}

/**
 * Genera y descarga el archivo PDF del Análisis de Precios Unitarios.
 */
export function exportarApuResumenPdf(
  input: ApuResumenPdfInput,
  nombreArchivo = "APU_Detallado.pdf",
  guardar: (doc: jsPDF, archivo: string) => void = (doc, archivo) => {
    doc.save(archivo);
  },
): void {
  const doc = generarApuResumenPdf(input);
  guardar(doc, nombreArchivo);
}
