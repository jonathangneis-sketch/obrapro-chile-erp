/**
 * OBRAPRO CHILE — Generador de Memoria Explicativa Sanitaria (RIDAA DS N°50).
 *
 * Fachada unificada que genera el documento con @react-pdf/renderer
 * (`SanitarioPdfDocument.tsx`) manteniendo la API para componentes, rutas y servicios.
 */
import React, { type ReactElement } from "react";
import type { BOMItemV1 } from "@/types/engineering";
import type { ChequeoRIDAA, CuadroTramosAgua } from "@/lib/sanitario/ridaa";
import type {
  RedAPResult,
  TramoAlcantarilladoResult,
  CamaCIResult,
  WaterMethod,
} from "@/lib/domain/sanitary/types";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { empresaDocumentosActual } from "@/lib/pdf/marca/empresaActual";
import { renderToBuffer, pdf } from "@/lib/pdf/marca/componentes";
import { SanitarioPdfDocument } from "./SanitarioPdfDocument";

export interface SanitarioMemoPayload {
  projectId?: string;
  projectName: string;
  clientName: string;
  location: { lat: string; lng: string; address: string };
  date: string;
  bomData: BOMItemV1[];
  method?: WaterMethod;
  redAPResult?: RedAPResult | null;
  sewerResults?: TramoAlcantarilladoResult[] | null;
  camaraResults?: CamaCIResult[] | null;
  chequeosRIDAA?: ChequeoRIDAA[] | null;
  cuadroTramos?: CuadroTramosAgua | null;
  empresaData?: {
    razonSocial: string;
    rut?: string;
    logo?: string;
  };
}

export interface SanitarioMemoResult {
  document: ReactElement;
  getNumberOfPages: () => number;
  toBuffer: () => Promise<Buffer>;
  toBlob: () => Promise<Blob>;
  output: (type: string) => Promise<ArrayBuffer | Blob | Buffer>;
  save: (filename: string) => Promise<void>;
}

function bufferToArrayBuffer(buf: Buffer): ArrayBuffer {
  const u8 = new Uint8Array(buf.byteLength);
  u8.set(buf);
  return u8.buffer;
}

export class SanitarioMemoGenerator {
  private empresa?: EmpresaDocumento;
  private lastBuffer?: Buffer;

  public conEmpresa(empresa: EmpresaDocumento | undefined): this {
    this.empresa = empresa;
    return this;
  }

  public generate(data: SanitarioMemoPayload): SanitarioMemoResult {
    const empresa: EmpresaDocumento =
      this.empresa ??
      (data.empresaData
        ? {
            nombre: data.empresaData.razonSocial,
            rut: data.empresaData.rut ?? "Sin registro",
            logo: data.empresaData.logo,
          }
        : typeof window !== "undefined"
          ? (empresaDocumentosActual() ?? { nombre: "ObraPro Chile", rut: "Sin registro" })
          : { nombre: "ObraPro Chile", rut: "Sin registro" });

    const element = React.createElement(SanitarioPdfDocument, {
      data,
      empresa,
    });

    let numPages = 4;

    const obtenerBuffer = async (): Promise<Buffer> => {
      let buf: Buffer;
      if (typeof window !== "undefined") {
        const b = await pdf(element as Parameters<typeof pdf>[0]).toBlob();
        buf = Buffer.from(await b.arrayBuffer());
      } else {
        buf = await renderToBuffer(element as Parameters<typeof renderToBuffer>[0]);
      }
      const count = [...buf.toString("latin1").matchAll(/\/Type\s*\/Page\b/g)].length;
      if (count > 0) numPages = count;
      this.lastBuffer = buf;
      return buf;
    };

    const obtenerBlob = async (): Promise<Blob> => {
      const buf = await obtenerBuffer();
      return new Blob([bufferToArrayBuffer(buf)], { type: "application/pdf" });
    };

    return {
      document: element,
      getNumberOfPages: () => numPages,
      toBuffer: obtenerBuffer,
      toBlob: obtenerBlob,
      output: async (type: string): Promise<ArrayBuffer | Blob | Buffer> => {
        const buf = await obtenerBuffer();
        if (type === "blob") {
          return new Blob([bufferToArrayBuffer(buf)], { type: "application/pdf" });
        }
        if (type === "arraybuffer") {
          return bufferToArrayBuffer(buf);
        }
        return buf;
      },
      save: async (filename: string) => {
        if (typeof window !== "undefined") {
          const { descargarPdf } = await import("@/lib/pdf/descargarPdf");
          await descargarPdf(element, filename);
        }
      },
    };
  }

  public async outputBuffer(): Promise<Buffer> {
    if (this.lastBuffer) return this.lastBuffer;
    throw new Error("Debe llamar a generate() antes de outputBuffer()");
  }
}
