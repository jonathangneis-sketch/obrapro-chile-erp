import {
  formatFechaConOpciones,
  formatCLP as formatCLPCanonical,
} from "@/lib/formato";
import {
  Document,
  Packer,
  Paragraph,
  Table,
  TableRow,
  TableCell,
  TextRun,
  HeadingLevel,
  AlignmentType,
  WidthType,
  BorderStyle,
  ShadingType,
} from "docx";
import { MemoriaExplicativa, ResultadoCalculo } from "@/lib/memoria-template";

// ─── Helpers ───────────────────────────────────────────────────────────────

function boldCell(text: string): TableCell {
  return new TableCell({
    shading: { type: ShadingType.SOLID, color: "1B365D" },
    children: [
      new Paragraph({
        children: [
          new TextRun({ text, bold: true, color: "FFFFFF", size: 18 }),
        ],
        alignment: AlignmentType.CENTER,
      }),
    ],
  });
}

function dataCell(text: string, highlight = false): TableCell {
  return new TableCell({
    shading: highlight
      ? { type: ShadingType.SOLID, color: "F8FAFC" }
      : undefined,
    children: [
      new Paragraph({
        children: [new TextRun({ text, size: 18 })],
      }),
    ],
  });
}

function cumpleCell(cumple: boolean, verificar = false): TableCell {
  if (verificar) {
    // Dato que decide pendiente de cotejo: nunca se imprime «cumple».
    return new TableCell({
      shading: { type: ShadingType.SOLID, color: "F8FAFC" },
      children: [
        new Paragraph({
          children: [
            new TextRun({
              text: "VERIFICAR",
              bold: true,
              color: "334155",
              size: 18,
            }),
          ],
          alignment: AlignmentType.CENTER,
        }),
      ],
    });
  }
  return new TableCell({
    shading: {
      type: ShadingType.SOLID,
      color: cumple ? "DCFCE7" : "FEE2E2",
    },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text: cumple ? "✓ CUMPLE" : "✗ NO CUMPLE",
            bold: true,
            color: cumple ? "166534" : "991B1B",
            size: 18,
          }),
        ],
        alignment: AlignmentType.CENTER,
      }),
    ],
  });
}

// ─── Main export function ──────────────────────────────────────────────────

export async function exportarMemoriaDOCX(
  memoria: MemoriaExplicativa,
  nombreArchivo: string,
) {
  const especialidadLabel: Record<string, string> = {
    electrico: "ELÉCTRICA",
    sanitario: "SANITARIA",
    gas: "GAS COMBUSTIBLE",
    termico: "TÉRMICA",
  };

  const doc = new Document({
    creator: "ObraPro Chile",
    title: `Memoria de Cálculo ${especialidadLabel[memoria.especialidad] ?? memoria.especialidad}`,
    description: memoria.descripcionProyecto,
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1440, right: 1080, bottom: 1440, left: 1080 },
          },
        },
        children: [
          // ── Título principal
          new Paragraph({
            children: [
              new TextRun({
                text: `MEMORIA DE CÁLCULO — ESPECIALIDAD ${especialidadLabel[memoria.especialidad] ?? memoria.especialidad.toUpperCase()}`,
                bold: true,
                size: 28,
                color: "1B365D",
              }),
            ],
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
          }),

          new Paragraph({
            children: [
              new TextRun({
                text: memoria.proyecto.nombre.toUpperCase(),
                bold: true,
                size: 22,
                color: "334155",
              }),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 400 },
          }),

          // ── Datos del proyecto
          new Paragraph({
            children: [
              new TextRun({
                text: "DATOS DEL PROYECTO Y EXPEDIENTE MUNICIPAL",
                bold: true,
                size: 22,
                color: "1B365D",
              }),
            ],
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 200, after: 100 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
              bottom: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
              left: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
              right: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
              insideHorizontal: {
                style: BorderStyle.SINGLE,
                size: 1,
                color: "CBD5E1",
              },
              insideVertical: {
                style: BorderStyle.SINGLE,
                size: 1,
                color: "CBD5E1",
              },
            },
            rows: [
              new TableRow({
                children: [
                  boldCell("Proyecto"),
                  dataCell(memoria.proyecto.nombre || "S/I"),
                ],
              }),
              new TableRow({
                children: [
                  boldCell("Propietario / Mandante"),
                  dataCell(memoria.proyecto.propietario || "S/I"),
                ],
              }),
              new TableRow({
                children: [
                  boldCell("Arquitecto"),
                  dataCell(memoria.proyecto.arquitecto || "S/I"),
                ],
              }),
              new TableRow({
                children: [
                  boldCell("Profesional Responsable"),
                  dataCell(
                    memoria.proyecto.profesionalResponsable ||
                      memoria.proyecto.proyectista ||
                      "S/I",
                  ),
                ],
              }),
              new TableRow({
                children: [
                  boldCell("Rol de Avalúo"),
                  dataCell(memoria.proyecto.rolAvaluo || "S/I"),
                ],
              }),
              new TableRow({
                children: [
                  boldCell("Permiso Edificación"),
                  dataCell(memoria.proyecto.permisoEdificacion || "S/I"),
                ],
              }),
              new TableRow({
                children: [
                  boldCell("Ubicación y Comuna"),
                  dataCell(
                    `${memoria.proyecto.ubicacion || "S/I"} - ${memoria.proyecto.comuna || "S/I"}`,
                  ),
                ],
              }),
              new TableRow({
                children: [
                  boldCell("Destino / Superficie"),
                  dataCell(
                    `${memoria.proyecto.destinoEdificacion || "S/I"} / ${memoria.proyecto.superficieM2 || 0} m2`,
                  ),
                ],
              }),
              new TableRow({
                children: [
                  boldCell("Fecha / Revisión"),
                  dataCell(
                    `${memoria.proyecto.fecha || "S/I"} - Rev. ${memoria.proyecto.revision || "S/I"}`,
                  ),
                ],
              }),
              new TableRow({
                children: [
                  boldCell("Normativa Aplicable"),
                  dataCell(memoria.normativaAplicable.join(" / ")),
                ],
              }),
            ],
          }),

          new Paragraph({ text: "", spacing: { after: 200 } }),

          // ── Descripción
          new Paragraph({
            children: [
              new TextRun({
                text: "DESCRIPCIÓN DEL PROYECTO",
                bold: true,
                size: 22,
                color: "1B365D",
              }),
            ],
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 200, after: 100 },
          }),
          new Paragraph({
            children: [
              new TextRun({ text: memoria.descripcionProyecto, size: 20 }),
            ],
            spacing: { after: 300 },
          }),

          // ── Tabla de resultados normativos
          new Paragraph({
            children: [
              new TextRun({
                text: "RESULTADOS NORMATIVOS",
                bold: true,
                size: 22,
                color: "1B365D",
              }),
            ],
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 200, after: 160 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
              bottom: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
              left: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
              right: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
              insideHorizontal: {
                style: BorderStyle.SINGLE,
                size: 1,
                color: "CBD5E1",
              },
              insideVertical: {
                style: BorderStyle.SINGLE,
                size: 1,
                color: "CBD5E1",
              },
            },
            rows: [
              // Header row
              new TableRow({
                tableHeader: true,
                children: [
                  "Parámetro",
                  "Valor",
                  "Unidad",
                  "Límite",
                  "Normativa",
                  "Estado",
                ].map(boldCell),
              }),
              // Data rows
              ...memoria.resultadosCalculo.map(
                (r: ResultadoCalculo, idx: number) =>
                  new TableRow({
                    children: [
                      dataCell(r.descripcion, idx % 2 === 0),
                      dataCell(String(r.valor), idx % 2 === 0),
                      dataCell(r.unidad, idx % 2 === 0),
                      dataCell(r.limiteNormativo, idx % 2 === 0),
                      dataCell(r.normativa, idx % 2 === 0),
                      cumpleCell(r.cumple, r.verificar === true),
                    ],
                  }),
              ),
            ],
          }),

          new Paragraph({ text: "", spacing: { after: 300 } }),

          // ── Conclusiones
          new Paragraph({
            children: [
              new TextRun({
                text: "CONCLUSIONES",
                bold: true,
                size: 22,
                color: "1B365D",
              }),
            ],
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 200, after: 100 },
          }),
          new Paragraph({
            children: [
              new TextRun({ text: memoria.conclusiones ?? "", size: 20 }),
            ],
            spacing: { after: 300 },
          }),

          // ── Firma
          new Paragraph({
            children: [new TextRun({ text: "_".repeat(40), size: 20 })],
            alignment: AlignmentType.LEFT,
            spacing: { before: 600, after: 60 },
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: (
                  memoria.proyecto.proyectista ??
                  memoria.proyecto.profesionalResponsable ??
                  "Proyectista"
                ).toUpperCase(),
                bold: true,
                size: 20,
              }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `Especialidad ${especialidadLabel[memoria.especialidad] ?? memoria.especialidad} — ObraPro Chile`,
                size: 18,
                color: "6B7280",
              }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `Fecha: ${memoria.proyecto.fecha}`,
                size: 18,
                color: "6B7280",
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${nombreArchivo}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Exportar Contrato RRHH ──────────────────────────────────────────────────

export async function exportarContratoDOCX(trabajador: {
  /** Nombre completo para el documento: `${nombres} ${apellidos}` del Trabajador (@/types/rrhh) */
  nombre: string;
  rut: string;
  cargo: string;
  sueldoBase: number;
  contrato: string;
  fechaIngreso?: string;
}) {
  const formatCLP = (val: number) => formatCLPCanonical(val);

  const doc = new Document({
    creator: "ObraPro Chile",
    title: `Contrato de Trabajo - ${trabajador.nombre}`,
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
          },
        },
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: "CONTRATO DE TRABAJO",
                bold: true,
                size: 28,
              }),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 400 },
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: "En Santiago de Chile, a ",
                size: 22,
              }),
              new TextRun({
                text: formatFechaConOpciones(new Date()),
                bold: true,
                size: 22,
              }),
              new TextRun({
                text: ", entre la empresa empleadora y don/doña ",
                size: 22,
              }),
              new TextRun({
                text: trabajador.nombre.toUpperCase(),
                bold: true,
                size: 22,
              }),
              new TextRun({
                text: ", RUT ",
                size: 22,
              }),
              new TextRun({
                text: trabajador.rut,
                bold: true,
                size: 22,
              }),
              new TextRun({
                text: ", se ha convenido el siguiente contrato de trabajo:",
                size: 22,
              }),
            ],
            spacing: { after: 300 },
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: "PRIMERO: ",
                bold: true,
                size: 22,
              }),
              new TextRun({
                text: `El trabajador se compromete a desempeñar el cargo de `,
                size: 22,
              }),
              new TextRun({
                text: trabajador.cargo.toUpperCase(),
                bold: true,
                size: 22,
              }),
              new TextRun({
                text: `.`,
                size: 22,
              }),
            ],
            spacing: { after: 200 },
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: "SEGUNDO: ",
                bold: true,
                size: 22,
              }),
              new TextRun({
                text: `El empleador pagará al trabajador un sueldo base mensual de `,
                size: 22,
              }),
              new TextRun({
                text: formatCLP(trabajador.sueldoBase),
                bold: true,
                size: 22,
              }),
              new TextRun({
                text: `.`,
                size: 22,
              }),
            ],
            spacing: { after: 200 },
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: "TERCERO: ",
                bold: true,
                size: 22,
              }),
              new TextRun({
                text: `El presente contrato es de tipo `,
                size: 22,
              }),
              new TextRun({
                text: trabajador.contrato.toUpperCase(),
                bold: true,
                size: 22,
              }),
              new TextRun({
                text: `.`,
                size: 22,
              }),
            ],
            spacing: { after: 400 },
          }),
          new Paragraph({
            children: [
              new TextRun({ text: "___________________________", size: 22 }),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { before: 800, after: 100 },
          }),
          new Paragraph({
            children: [new TextRun({ text: "Firma Trabajador", size: 22 })],
            alignment: AlignmentType.CENTER,
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Contrato_${trabajador.rut}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}
