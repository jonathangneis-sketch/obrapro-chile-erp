import { PDFPayloadV1 } from "@/types/engineering";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { empresaDocumentosActual } from "@/lib/pdf/marca/empresaActual";
import { estamparIdentidadJsPdf } from "@/lib/pdf/marca/jspdfMarca";

/**
 * Versión del motor normativo impresa en el pie de cada PDF generado.
 *
 * ⚠ Corrección (oct-2026): aquí decía "NCh433:2026", pero el motor
 * implementa NCh433.Of1996 Mod.2009 (DS61/2011) y su propio encabezado
 * advierte que NO implementa la revisión :2026 — que además aún no está
 * oficializada por decreto supremo MINVU. Imprimir ":2026" en el pie de una
 * memoria firmada es una afirmación normativa falsa que un revisor técnico
 * puede detectar en la primera hoja, y es exactamente el tipo de contradicción
 * que no puede quedar en un documento entregado a un mandante.
 *
 * Se imprime lo que el motor SÍ hace. Cuando la :2026 se oficialice y el
 * motor la implemente, se cambia acá —y en el motor— no antes.
 */
export const ENGINE_VERSION =
  "ObraPro Chile — Motores: RIC N°4 · DS66 · RIDAA NCh2485 · OGUC NCh853 · NCh433.Of1996 Mod.2009 (DS61/2011)";

export abstract class BasePdfGenerator<TPayload = unknown> {
  protected doc: jsPDF;
  /** Empresa que emite la memoria (membrete y logo). Ver `conEmpresa`. */
  protected empresa?: EmpresaDocumento;
  private identidadEstampada = false;

  constructor() {
    this.doc = new jsPDF();
    // Muchas pantallas llaman `generate()` y luego `doc.save()` directo, sin
    // pasar por `save()`/`output()` de esta clase: el pie nunca se aplicaba.
    // Se envuelve `generate` para que TODO documento salga con la identidad,
    // sea cual sea la forma en que se guarde.
    const generar = this.generate.bind(this);
    this.generate = (data: TPayload) => {
      const doc = generar(data);
      this.applyDisclaimerFooter();
      return doc;
    };
  }

  /**
   * Empresa cuyo logo y nombre aparecen en el documento. En el navegador no
   * hace falta llamarlo: se toma la empresa de la sesión
   * (`empresaDocumentosActual`). Las rutas de servidor SÍ deben llamarlo.
   */
  public conEmpresa(empresa: EmpresaDocumento | undefined): this {
    this.empresa = empresa;
    return this;
  }

  protected applyHeader(payload: PDFPayloadV1): void {
    this.doc.setFont("courier", "bold");
    this.doc.setFontSize(16);
    this.doc.text(payload.title.toUpperCase(), 14, 20);

    if (payload.subtitle) {
      this.doc.setFont("courier", "normal");
      this.doc.setFontSize(10);
      this.doc.text(payload.subtitle.toUpperCase(), 14, 28);
    }

    this.doc.setFont("courier", "italic");
    this.doc.setFontSize(9);
    this.doc.text(`FECHA: ${payload.date}`, 14, payload.subtitle ? 36 : 28);
  }

  protected renderSections(payload: PDFPayloadV1, startY: number): void {
    let currentY = startY;

    payload.sections.forEach((section) => {
      this.doc.setFont("courier", "bold");
      this.doc.setFontSize(12);
      this.doc.text(section.heading.toUpperCase(), 14, currentY);
      currentY += 6;

      if (section.type === "text") {
        this.doc.setFont("courier", "normal");
        this.doc.setFontSize(9);
        const lines = this.doc.splitTextToSize(String(section.content), 180);
        this.doc.text(lines, 14, currentY);
        currentY += lines.length * 5 + 10;
      } else if (section.type === "table" && Array.isArray(section.content)) {
        const firstItem = section.content[0];
        if (
          section.content.length > 0 &&
          typeof firstItem === "object" &&
          firstItem !== null
        ) {
          const keys = Object.keys(firstItem as Record<string, unknown>);
          const data = (section.content as Record<string, unknown>[]).map(
            (row) => keys.map((k) => String(row[k])),
          );

          autoTable(this.doc, {
            startY: currentY,
            head: [keys.map((k) => k.toUpperCase())],
            body: data,
            theme: "grid",
            styles: {
              font: "courier",
              fontSize: 8,
              cellPadding: 3,
              lineColor: [0, 0, 0],
              lineWidth: 0.5,
              textColor: [0, 0, 0],
            },
            headStyles: {
              fillColor: [0, 0, 0],
              textColor: 255,
              fontStyle: "bold",
              halign: "center",
            },
            alternateRowStyles: { fillColor: [249, 250, 251] }, // gray-50
          });
          currentY =
            (this.doc as unknown as { lastAutoTable: { finalY: number } })
              .lastAutoTable.finalY + 15;
        } else {
          this.doc.setFont("courier", "italic");
          this.doc.setFontSize(9);
          this.doc.text("SIN DATOS REGISTRADOS.", 14, currentY);
          currentY += 10;
        }
      }

      if (currentY > 270) {
        this.doc.addPage();
        currentY = 20;
      }
    });
  }

  /**
   * Identidad ObraPro en TODAS las páginas (barra naranja, logo de la empresa,
   * pie con la marca, versión del motor, descargo profesional y numeración).
   * Se aplica una sola vez, justo antes de guardar o exportar.
   *
   * Rediseñado 2026-10-08 (0.20.0): antes el pie era texto Courier sin logo
   * de la empresa ni marca ObraPro.
   */
  protected applyDisclaimerFooter(): void {
    if (this.identidadEstampada) return;
    this.identidadEstampada = true;
    const disclaimer =
      "Herramienta de apoyo profesional: los resultados deben ser revisados y validados por el profesional responsable " +
      "(ingeniero o arquitecto) habilitado para suscribir el proyecto ante los organismos competentes. ObraPro SpA no asume " +
      "responsabilidad por el uso de estos cálculos sin revisión profesional independiente. " +
      ENGINE_VERSION;
    estamparIdentidadJsPdf(this.doc, {
      empresa: this.empresa ?? empresaDocumentosActual(),
      descargo: disclaimer,
      // Las portadas de las memorias tienen una caja de 20..186 mm: el logo va
      // arriba a la derecha dentro de ella, sobre el título.
      logoPortada: { x: 180, y: 34, maxW: 44, maxH: 11 },
    });
  }

  public abstract generate(data: TPayload): jsPDF;

  public save(filename: string): void {
    this.applyDisclaimerFooter();
    this.doc.save(filename);
  }

  /** Para exportar como blob/base64 con el disclaimer ya aplicado. */
  public output(type: "blob"): Blob;
  public output(type: "datauristring"): string;
  public output(type: "blob" | "datauristring"): Blob | string {
    this.applyDisclaimerFooter();
    if (type === "blob") return this.doc.output("blob");
    return this.doc.output("datauristring");
  }

  /**
   * Retorna un Buffer de Node.js — compatible con API Routes (runtime=nodejs).
   * jsPDF v2.x funciona en Node 18+ sin DOM; usar SÓLO desde rutas server-side.
   * Aplica disclaimer footer antes de serializar (idempotente con output()).
   */
  public outputBuffer(): Buffer {
    this.applyDisclaimerFooter();
    return Buffer.from(this.doc.output("arraybuffer"));
  }
}
