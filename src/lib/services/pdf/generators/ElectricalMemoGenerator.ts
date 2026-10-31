/**
 * OBRAPRO CHILE — Generador de Memoria Explicativa Eléctrica (RIC N°18).
 *
 * Fachada unificada que genera la memoria con @react-pdf/renderer
 * (`MemoriaElectricaPdfDocument.tsx`) manteniendo la interfaz de llamada
 * sincrónica para hooks y componentes (`useElectricalPdf.ts`, `MemoriaElectrica.tsx`).
 */
import React, { type ReactElement } from "react";
import type {
  TableroAuditResult,
  AlimentadorResult,
  BPCResult,
  IPResult,
  BPCConductor,
} from "@/lib/engines/electric";
import type { BOMItemV1 } from "@/types/engineering";
import type { HallazgoRIC } from "@/lib/electrico/pliegos/verificador";
import type { ProteccionDeclarada } from "@/lib/electrico/protecciones";
import type { DesignacionTableros } from "@/lib/electrico/cuadroAnexo184";
import type { EstimacionIcc } from "@/lib/electrico/iccTablero";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { empresaDocumentosActual } from "@/lib/pdf/marca/empresaActual";
import { renderToBuffer, pdf } from "@/lib/pdf/marca/componentes";
import { MemoriaElectricaPdfDocument } from "./MemoriaElectricaPdfDocument";

// ── Payloads de cálculos complementarios ─────────────────────────────────────

export interface ConductorPdfData {
  nombre: string;
  tipo: string;
  potenciaW: number;
  longitudM: number;
  fases: 1 | 3;
  seccionMm2: number;
  disyuntorAmp: number;
  izCorregidaA: number;
  voltageDropPct: number;
  cumple: boolean;
  warnings: string[];
}

export interface CaidaPdfData {
  seccionMm2: number;
  corrienteA: number;
  longitudM: number;
  fases: 1 | 3;
  voltaje: 220 | 380;
  vDrop: number;
  pct: number;
  cumpleTerminal: boolean;
  cumpleTotal: boolean;
}

export interface IlumPdfData {
  tipoRecinto: string;
  area: number;
  n: number;
  luxReal: number;
  luxMin: number;
  norma: string;
  cumple: boolean;
}

export interface AlimentadorPdfData extends AlimentadorResult {
  tipoEdificio: string;
  potenciaTotalW: number;
  fases: 1 | 3;
}

export interface BPCPdfData extends BPCResult {
  anchoBandejaMm: number;
  altoBandejaMm: number;
  conductores: BPCConductor[];
}

export interface ElectricalMemoPayload {
  projectId?: string;
  projectName: string;
  clientName: string;
  location: { lat: string; lng: string; address: string };
  propietario?: {
    nombre: string;
    rut: string;
    telefono: string;
    email: string;
    tipo: string;
  };
  profesional?: { nombre: string; rut: string; titulo: string; reg: string };
  emplazamiento?: { calle: string; comuna: string; region: string };
  auditResult: TableroAuditResult | null;
  bomData: BOMItemV1[];
  date: string;
  dom?: {
    rolAvaluo?: string;
    arquitecto?: string;
    comuna?: string;
    destinoEdificacion?: string;
    superficieM2?: number;
    permisoEdificacion?: string;
    profesionalResponsable?: string;
  };
  unilinealDataUri?: string;
  /** Largo del alimentador declarado (m). Sin él, el cuadro de alimentadores dice «por declarar». */
  alimentadorLargoM?: number;
  /** Interruptor general declarado (marca, modelo, Icu). */
  proteccionGeneral?: ProteccionDeclarada;
  /** Protección declarada por id de circuito del `auditResult`. */
  protecciones?: Record<string, ProteccionDeclarada | undefined>;
  /** Icc estimada en el tablero a partir de la Icc declarada del empalme. */
  icc?: EstimacionIcc;
  /** Condiciones con que se calculó el alimentador (RIC N°04). */
  alimentadorCondiciones?: {
    temperaturaAmbC: number;
    numCondDucto: number;
    /** false = no se declararon y se usaron los valores de partida. */
    declaradas: boolean;
  };
  conductorData?: ConductorPdfData;
  caidaData?: CaidaPdfData;
  ilumData?: IlumPdfData;
  alimentadorData?: AlimentadorPdfData;
  /** Designación de los tableros para los cuadros del Anexo 18.4. */
  tablerosAnexo184?: DesignacionTableros;
  bpcData?: BPCPdfData;
  ipData?: IPResult;
  empresaData?: {
    razonSocial: string;
    rut?: string;
    logo?: string;
  };
  sptData?: {
    tipo: string;
    /** Solo si se midió o declaró; si falta, la memoria no la imprime. */
    resistividad?: number;
    resistenciaEsperada: number;
  };
  hallazgosRIC?: HallazgoRIC[];
}

export interface ElectricalMemoResult {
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

export class ElectricalMemoGenerator {
  private empresa?: EmpresaDocumento;

  public conEmpresa(empresa: EmpresaDocumento | undefined): this {
    this.empresa = empresa;
    return this;
  }

  public generate(data: ElectricalMemoPayload): ElectricalMemoResult {
    const empresa: EmpresaDocumento | undefined =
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

    const element = React.createElement(MemoriaElectricaPdfDocument, {
      data,
      empresa,
    });

    let numPages = 8;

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
}
