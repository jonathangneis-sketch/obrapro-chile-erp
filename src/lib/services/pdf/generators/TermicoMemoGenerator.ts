/**
 * OBRAPRO CHILE — Generador de Memoria Técnica Térmica (OGUC Art. 4.1.10 / NCh 853).
 *
 * Fachada canónica migrada a @react-pdf/renderer.
 * Mantiene compatibilidad con las llamadas del API route, asistentes y vistas.
 */
import React from "react";
import type { BOMItemV1 } from "@/types/engineering";
import type { ThermalAuditResult } from "@/lib/engines/thermal";
import type { ThermalNetworkResult } from "@/lib/domain/thermal/types";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { renderToBuffer, pdf } from "@/lib/pdf/marca/componentes";
import {
  TermicoPdfDocument,
  type UnifiedThermalMemoPayload,
} from "./TermicoPdfDocument";

export type { UnifiedThermalMemoPayload };

export interface ThermalMemoPayload {
  projectId?: string;
  projectName: string;
  clientName: string;
  location: {
    lat: string;
    lng: string;
    address: string;
  };
  auditResult: ThermalAuditResult | null;
  bomData: BOMItemV1[];
  date: string;
  profesional?: string;
  resultado?: ThermalNetworkResult | null;
}

export interface TermicoMemoResult {
  document: React.ReactElement;
  getNumberOfPages: () => number;
  toBuffer: () => Promise<Buffer>;
  toBlob: () => Promise<Blob>;
  output: (type: string) => Promise<ArrayBuffer | Blob | Buffer>;
  save: (filename: string) => Promise<void>;
}

function bufferToArrayBuffer(buf: Buffer): ArrayBuffer {
  const ab = new ArrayBuffer(buf.byteLength);
  new Uint8Array(ab).set(buf);
  return ab;
}

export class TermicoMemoGenerator {
  private empresa: EmpresaDocumento = {
    nombre: "ObraPro Chile",
    rut: "Sin registro",
  };
  private lastBuffer: Buffer | null = null;
  private lastDocument: React.ReactElement | null = null;

  public conEmpresa(empresa: EmpresaDocumento | null | undefined): this {
    if (empresa) this.empresa = empresa;
    return this;
  }

  public generate(
    data: UnifiedThermalMemoPayload | ThermalMemoPayload,
  ): TermicoMemoResult {
    const element = React.createElement(TermicoPdfDocument, {
      data,
      empresa: this.empresa,
    });
    this.lastDocument = element;

    let numPages = 2;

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
    if (!this.lastDocument) {
      throw new Error("Debe llamar a generate() antes de outputBuffer()");
    }
    const { renderToBuffer: rtb } = await import("@/lib/pdf/marca/componentes");
    this.lastBuffer = await rtb(
      this.lastDocument as Parameters<typeof rtb>[0],
    );
    return this.lastBuffer;
  }
}
