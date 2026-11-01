/**
 * OBRAPRO CHILE — Generador de Memoria Técnica de Gas (SEC DS N°66/2007).
 *
 * Fachada canónica migrada a @react-pdf/renderer.
 * Mantiene compatibilidad con las llamadas del API route, asistentes y tests.
 */
import React from "react";
import { renderToBuffer, pdf } from "@/lib/pdf/marca/componentes";
import type { BOMItemV1 } from "@/types/engineering";
import type { GasAuditResult } from "@/lib/engines/gas";
import type { GasNetworkResult } from "@/lib/domain/gas/types";
import type { ResumenEquipoGLP } from "@/lib/gas/ds66";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { GasPdfDocument } from "./GasPdfDocument";

export interface GasMemoPayload {
  projectId?: string;
  projectName: string;
  clientName: string;
  location: { lat: string; lng: string; address: string };
  date: string;
  /**
   * Profesional que elabora la memoria. Si no viene, se firma con el nombre
   * del sistema o "Por declarar".
   */
  profesional?: string;
  bomData: BOMItemV1[];
  isometricDataUri?: string;
  /** Legacy — usado por MemoriaGas.tsx hasta migración completa */
  auditResult?: GasAuditResult | null;
  /** Nuevo — resultado DDD con QMS y camino crítico correcto */
  networkResult?: GasNetworkResult | null;
  /** Equipo de cilindros GLP dimensionado según DS 66 arts. 62–66 (método normativo). */
  equipoGLP?: ResumenEquipoGLP | null;
}

export interface GasMemoResult {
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

export class GasMemoGenerator {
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

  public generate(data: GasMemoPayload): GasMemoResult {
    const element = React.createElement(GasPdfDocument, {
      data,
      empresa: this.empresa,
    });
    this.lastDocument = element;

    // Estimación inicial sincrónica para getNumberOfPages()
    let numPages = data.equipoGLP ? 4 : 3;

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
    const { renderToBuffer } = await import("@/lib/pdf/marca/componentes");
    this.lastBuffer = await renderToBuffer(
      this.lastDocument as Parameters<typeof renderToBuffer>[0],
    );
    return this.lastBuffer;
  }
}
