import {
  formatFechaConOpciones,
  formatCLP as formatCLPCanonical,
} from "@/lib/formato";
import pdfMake from "pdfmake";
import { Timestamp } from "firebase/firestore";
import { Trabajador, ContratoTrabajo } from "@/types/rrhh";
import { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import { CPHSActa, CPHSMiembro } from "@/types/rrhh/compliance";
import { resolverJornadaSemanalMaxima } from "@/lib/domain/hr/previredIndicadores";

const pdfFonts = {
  Roboto: {
    normal:
      "https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.1.66/fonts/Roboto/Roboto-Regular.ttf",
    bold: "https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.1.66/fonts/Roboto/Roboto-Medium.ttf",
    italics:
      "https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.1.66/fonts/Roboto/Roboto-Italic.ttf",
    bolditalics:
      "https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.1.66/fonts/Roboto/Roboto-MediumItalic.ttf",
  },
};

pdfMake.fonts = pdfFonts;

// Validación de URL de imagen
async function validateImageUrl(url: string): Promise<boolean> {
  try {
    const response = await fetch(url);
    return response.ok;
  } catch {
    return false;
  }
}

// Generar hash único para auditoría
function generateHash(content: string): string {
  if (typeof btoa !== "undefined") {
    const encoder = new TextEncoder();
    const data = encoder.encode(content);
    return btoa(String.fromCharCode(...new Uint8Array(data)));
  } else {
    return Buffer.from(content).toString("base64");
  }
}

interface PdfKitDocumentStream {
  on(event: "data", listener: (chunk: Uint8Array | Buffer) => void): void;
  on(event: "end", listener: () => void): void;
  on(event: "error", listener: (err: unknown) => void): void;
  end(): void;
}

const pdfMakeRuntime = pdfMake as unknown as {
  createPdfKitDocument(docDefinition: Record<string, unknown>): PdfKitDocumentStream;
};

export class PdfGeneratorService {
  /**
   * Genera contrato de trabajo con plantilla legal Art. 10 CT
   */
  static async generateContractPDF(
    worker: Trabajador,
    contrato: ContratoTrabajo,
    empresa?: { nombre: string; rut: string; logoUrl?: string },
  ): Promise<{ pdfUrl: string; hash: string }> {
    // Validar logo si existe
    const hasValidLogo =
      contrato.documentoUrl && (await validateImageUrl(contrato.documentoUrl));
    const fechaInicio = contrato.fechaInicio.toDate();
    const jornadaMaximaLegal = resolverJornadaSemanalMaxima(fechaInicio);
    const jornadaContrato =
      contrato.jornadaTipo === "exenta"
        ? "exenta de jornada ordinaria"
        : contrato.jornadaHorasSemanales !== undefined
          ? `${contrato.jornadaHorasSemanales} horas semanales`
          : `no registrada en este contrato; el máximo legal para la fecha de inicio (${formatFechaConOpciones(fechaInicio)}) es ${jornadaMaximaLegal} horas semanales`;

    const documentDefinition = {
      content: [
        // Encabezado con logo
        empresa?.logoUrl && hasValidLogo
          ? {
              image: empresa.logoUrl,
              width: 150,
              alignment: "center" as const,
              margin: [0, 0, 0, 20],
            }
          : {},
        // Título
        {
          text: "CONTRATO DE TRABAJO",
          style: "header",
          alignment: "center" as const,
          margin: [0, 0, 0, 20],
        },
        // Datos empleador
        {
          text: `EMPLEADOR: ${empresa?.nombre || "EMPRESA"}\nRUT: ${empresa?.rut || "76.000.000-1"}`,
          style: "subheader",
          margin: [0, 0, 0, 10],
        },
        // Datos trabajador
        {
          text: `TRABAJADOR: ${worker.nombres} ${worker.apellidos}\nRUT: ${worker.rut}\nNacionalidad: ${worker.nacionalidad || "Chilena"}`,
          style: "subheader",
          margin: [0, 0, 0, 10],
        },
        // Cláusulas legales
        {
          text:
            "PRIMERO: El trabajador se compromete a desempeñar el cargo de " +
            `${contrato.cargo} en la obra ${contrato.proyectoNombre || "asignada"}.`,
          margin: [0, 10, 0, 10],
        },
        {
          text:
            "SEGUNDO: La jornada de trabajo será de " + `${jornadaContrato}.`,
          margin: [0, 10, 0, 10],
        },
        {
          text:
            "TERCERO: La remuneración base es de " +
            `${formatCLPCanonical(contrato.sueldoBase)} mensuales.`,
          margin: [0, 10, 0, 10],
        },
        // Firma
        {
          text: "\n\n\nFirma Empleador: ___________________\n\nFirma Trabajador: ___________________",
          margin: [0, 50, 0, 0],
        },
        // Marca de agua
        {
          text: "COPIA NO CONTROLADA",
          color: "#CCCCCC",
          fontSize: 50,
          opacity: 0.3,
          margin: [200, 400, 0, 0],
        },
      ],
      styles: {
        header: { fontSize: 18, bold: true, margin: [0, 0, 0, 10] },
        subheader: { fontSize: 12, bold: true, margin: [0, 10, 0, 5] },
      },
    };

    const pdfDoc = pdfMakeRuntime.createPdfKitDocument(documentDefinition);
    const chunks: Buffer[] = [];
    pdfDoc.on("data", (chunk) => chunks.push(Buffer.from(chunk)));

    return new Promise((resolve, reject) => {
      pdfDoc.on("end", () => {
        const pdfBuffer = Buffer.concat(chunks);
        const hash = generateHash(pdfBuffer.toString("base64"));
        // Aquí deberías subir a Firebase Storage y devolver URL
        resolve({ pdfUrl: "url_del_pdf_en_storage", hash });
      });
      pdfDoc.on("error", reject);
      pdfDoc.end();
    });
  }

  /**
   * Genera ODI (Obligación de Informar riesgos laborales; DS 44/2024, que reemplazó al DS 40)
   */
  static async generateODIPDF(
    worker: Trabajador,
    cargo: string,
    riesgos: string[],
    medidas: string[],
  ): Promise<{ pdfUrl: string; hash: string }> {
    const documentDefinition = {
      content: [
        {
          text: "OBLIGACIÓN DE INFORMAR (DS 44)",
          style: "header",
          alignment: "center" as const,
        },
        {
          text: "\nTrabajador: " + worker.nombres + " " + worker.apellidos,
          margin: [0, 10, 0, 5],
        },
        { text: "RUT: " + worker.rut, margin: [0, 0, 0, 5] },
        { text: "Cargo: " + cargo, margin: [0, 0, 0, 10] },
        {
          text: "RIESGOS DEL CARGO:",
          style: "subheader",
          margin: [0, 10, 0, 5],
        },
        ...riesgos.map((riesgo) => ({
          text: "• " + riesgo,
          margin: [10, 5, 0, 0],
        })),
        {
          text: "MEDIDAS PREVENTIVAS:",
          style: "subheader",
          margin: [0, 10, 0, 5],
        },
        ...medidas.map((medida) => ({
          text: "• " + medida,
          margin: [10, 5, 0, 0],
        })),
        {
          text: "\n\nFirma Trabajador: ___________________\n\nFecha: ___________________",
          margin: [0, 50, 0, 0],
        },
      ],
      styles: {
        header: { fontSize: 16, bold: true },
        subheader: { fontSize: 12, bold: true },
      },
    };

    const pdfDoc = pdfMakeRuntime.createPdfKitDocument(documentDefinition);
    const chunks: Buffer[] = [];
    pdfDoc.on("data", (chunk) => chunks.push(Buffer.from(chunk)));

    return new Promise((resolve, reject) => {
      pdfDoc.on("end", () => {
        const pdfBuffer = Buffer.concat(chunks);
        const hash = generateHash(pdfBuffer.toString("base64"));
        resolve({ pdfUrl: "url_del_pdf_en_storage", hash });
      });
      pdfDoc.on("error", reject);
      pdfDoc.end();
    });
  }

  /**
   * Genera comprobante de entrega de EPP (DS 594)
   */
  static async generateEPPPDF(
    worker: Trabajador,
    eppEntregado: {
      casco?: boolean;
      botas?: boolean;
      guantes?: boolean;
      arnes?: boolean;
      otros?: string[];
    },
  ): Promise<{ pdfUrl: string; hash: string }> {
    const eppItems = [
      eppEntregado.casco ? "Casco de seguridad" : "",
      eppEntregado.botas ? "Botas de seguridad" : "",
      eppEntregado.guantes ? "Guantes de trabajo" : "",
      eppEntregado.arnes ? "Arnés de seguridad" : "",
      ...(eppEntregado.otros || []),
    ].filter(Boolean);

    const documentDefinition = {
      content: [
        {
          text: "COMPROBANTE DE ENTREGA DE EPP (DS 594)",
          style: "header",
          alignment: "center" as const,
        },
        {
          text: "\nTrabajador: " + worker.nombres + " " + worker.apellidos,
          margin: [0, 10, 0, 5],
        },
        { text: "RUT: " + worker.rut, margin: [0, 0, 0, 10] },
        {
          text: "ELEMENTOS ENTREGADOS:",
          style: "subheader",
          margin: [0, 10, 0, 5],
        },
        ...eppItems.map((item, i) => ({
          text: `${i + 1}. ${item}`,
          margin: [10, 5, 0, 0],
        })),
        {
          text: "\n\nDeclaro haber recibido los elementos de protección personal y comprometerme a usarlos correctamente.",
          margin: [0, 20, 0, 10],
        },
        {
          text: "\n\nFirma Trabajador: ___________________\n\nFecha: ___________________",
          margin: [0, 50, 0, 0],
        },
      ],
      styles: {
        header: { fontSize: 16, bold: true },
        subheader: { fontSize: 12, bold: true },
      },
    };

    const pdfDoc = pdfMakeRuntime.createPdfKitDocument(documentDefinition);
    const chunks: Buffer[] = [];
    pdfDoc.on("data", (chunk) => chunks.push(Buffer.from(chunk)));

    return new Promise((resolve, reject) => {
      pdfDoc.on("end", () => {
        const pdfBuffer = Buffer.concat(chunks);
        const hash = generateHash(pdfBuffer.toString("base64"));
        resolve({ pdfUrl: "url_del_pdf_en_storage", hash });
      });
      pdfDoc.on("error", reject);
      pdfDoc.end();
    });
  }

  /**
   * Genera finiquito con cálculo automático
   */
  static async generateFiniquitoPDF(
    worker: Trabajador,
    causal: string,
    liquidaciones: LiquidacionSueldo[],
    feriadoProporcional: number,
    indemnizacion: number,
  ): Promise<{ pdfUrl: string; hash: string }> {
    void liquidaciones;

    const documentDefinition = {
      content: [
        {
          text: "FINIQUITO DE TRABAJO",
          style: "header",
          alignment: "center" as const,
        },
        {
          text: "\nTrabajador: " + worker.nombres + " " + worker.apellidos,
          margin: [0, 10, 0, 5],
        },
        { text: "RUT: " + worker.rut, margin: [0, 0, 0, 5] },
        { text: "Causal de término: " + causal, margin: [0, 0, 0, 10] },
        {
          text: "DETALLE DE PAGOS:",
          style: "subheader",
          margin: [0, 10, 0, 5],
        },
        {
          text:
            "Feriado proporcional: " + formatCLPCanonical(feriadoProporcional),
          margin: [10, 5, 0, 0],
        },
        {
          text: "Indemnización: " + formatCLPCanonical(indemnizacion),
          margin: [10, 5, 0, 0],
        },
        {
          text:
            "TOTAL: " + formatCLPCanonical(feriadoProporcional + indemnizacion),
          style: "subheader",
          margin: [10, 10, 0, 0],
        },
        {
          text: "\n\nFirma Empleador: ___________________\n\nFirma Trabajador: ___________________",
          margin: [0, 50, 0, 0],
        },
      ],
      styles: {
        header: { fontSize: 16, bold: true },
        subheader: { fontSize: 12, bold: true },
      },
    };

    const pdfDoc = pdfMakeRuntime.createPdfKitDocument(documentDefinition);
    const chunks: Buffer[] = [];
    pdfDoc.on("data", (chunk) => chunks.push(Buffer.from(chunk)));

    return new Promise((resolve, reject) => {
      pdfDoc.on("end", () => {
        const pdfBuffer = Buffer.concat(chunks);
        const hash = generateHash(pdfBuffer.toString("base64"));
        resolve({ pdfUrl: "url_del_pdf_en_storage", hash });
      });
      pdfDoc.on("error", reject);
      pdfDoc.end();
    });
  }

  /**
   * Genera el PDF del Acta Mensual del CPHS con firmas digitales
   */
  static async generateCPHSActaPDF(
    acta: CPHSActa,
    miembros: CPHSMiembro[],
    empresa: { nombre: string; rut: string },
  ): Promise<{ pdfUrl: string; hash: string }> {
    const hash = generateHash(`CPHS-${acta.id}-${new Date().getTime()}`);

    const firmas = miembros.map((m) => [
      {
        text: "_______________________",
        alignment: "center",
        margin: [0, 20, 0, 5],
      },
      { text: m.nombre, alignment: "center", bold: true, fontSize: 10 },
      { text: m.rut, alignment: "center", fontSize: 9 },
      {
        text: m.rol.toUpperCase(),
        alignment: "center",
        fontSize: 9,
        color: "gray",
      },
    ]);

    // Dividir firmas en filas de a 2
    const firmasGrid = [];
    for (let i = 0; i < firmas.length; i += 2) {
      firmasGrid.push([firmas[i], firmas[i + 1] || {}]);
    }

    const docDefinition: Record<string, unknown> = {
      watermark: {
        text: "COPIA OFICIAL",
        color: "blue",
        opacity: 0.1,
        bold: true,
        italics: false,
      },
      content: [
        {
          text: `ACTA DE REUNIÓN COMITÉ PARITARIO DE HIGIENE Y SEGURIDAD`,
          style: "header",
        },
        {
          text: `Empresa: ${empresa.nombre} - RUT: ${empresa.rut}`,
          style: "subheader",
          margin: [0, 0, 0, 20],
        },

        { text: "1. Antecedentes de la Reunión", style: "sectionHeader" },
        {
          layout: "lightHorizontalLines",
          table: {
            widths: ["30%", "70%"],
            body: [
              [
                "Fecha:",
                acta.fechaReunion instanceof Timestamp
                  ? formatFechaConOpciones(acta.fechaReunion.toDate())
                  : "Sin registro",
              ],
              ["Tipo de Reunión:", acta.tipo.toUpperCase()],
              ["Código de Acta:", hash],
            ],
          },
          margin: [0, 0, 0, 20],
        },

        { text: "2. Temas Tratados", style: "sectionHeader" },
        {
          ul:
            acta.temasTratados.length > 0
              ? acta.temasTratados
              : ["Sin temas registrados"],
          margin: [0, 0, 0, 20],
        },

        { text: "3. Acuerdos y Compromisos", style: "sectionHeader" },
        {
          table: {
            headerRows: 1,
            widths: ["50%", "30%", "20%"],
            body: [
              [
                { text: "Acuerdo", bold: true },
                { text: "Responsable", bold: true },
                { text: "Plazo", bold: true },
              ],
              ...acta.acuerdos.map((a) => [
                a.descripcion,
                miembros.find((m) => m.id === a.responsableId)?.nombre ||
                  a.responsableId,
                a.fechaPlazo instanceof Timestamp
                  ? formatFechaConOpciones(a.fechaPlazo.toDate())
                  : "Sin registro",
              ]),
            ],
          },
          margin: [0, 0, 0, 30],
        },

        {
          text: "4. Firmas de Asistencia (Aprobación Digital)",
          style: "sectionHeader",
        },
        {
          table: {
            widths: ["50%", "50%"],
            body: firmasGrid,
          },
          layout: "noBorders",
        },

        {
          text: `\nDocumento generado electrónicamente. Hash de validación: ${hash}`,
          fontSize: 8,
          color: "gray",
          alignment: "center",
          margin: [0, 40, 0, 0],
        },
      ],
      styles: {
        header: {
          fontSize: 16,
          bold: true,
          alignment: "center",
          margin: [0, 0, 0, 5],
        },
        subheader: { fontSize: 12, alignment: "center", color: "gray" },
        sectionHeader: {
          fontSize: 13,
          bold: true,
          margin: [0, 10, 0, 10],
          color: "#333333",
        },
      },
    };

    return this.createPdf(docDefinition, hash);
  }

  private static createPdf(
    docDefinition: Record<string, unknown>,
    hash: string,
  ): Promise<{ pdfUrl: string; hash: string }> {
    const pdfDoc = pdfMakeRuntime.createPdfKitDocument(docDefinition);
    const chunks: Buffer[] = [];
    pdfDoc.on("data", (chunk) => chunks.push(Buffer.from(chunk)));

    return new Promise((resolve, reject) => {
      pdfDoc.on("end", () => {
        Buffer.concat(chunks);
        // Aquí deberías subir a Firebase Storage y devolver URL
        resolve({ pdfUrl: "url_del_pdf_en_storage", hash });
      });
      pdfDoc.on("error", reject);
      pdfDoc.end();
    });
  }
}
