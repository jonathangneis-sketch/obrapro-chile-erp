import "server-only";
import React from "react";
import { createHash } from "node:crypto";
import { renderToBuffer } from "@react-pdf/renderer";
import {
  ParteDiarioPdf,
  type ParteDiarioPdfSnapshot,
} from "@/lib/pdf/documentos/ParteDiarioPdf";
import { ParteDiarioPeriodoPdf } from "@/lib/pdf/documentos/ParteDiarioPeriodoPdf";
import {
  empresaDocumentoDesdeOrganizacion,
  type EmpresaDocumento,
} from "@/lib/pdf/marca/empresaDocumento";
import { adminStorage } from "@/lib/firebaseAdmin";
import {
  OPERATIVO_VACIO,
  type DatosOperativosRdo,
} from "@/lib/domain/obra/parteDiario";
import { normalizarIdPdf } from "@/lib/domain/obra/pdfDeterminista";

function normalizar(valor: unknown): unknown {
  if (
    valor &&
    typeof valor === "object" &&
    "toDate" in valor &&
    typeof valor.toDate === "function"
  ) {
    return (valor.toDate() as Date).toISOString();
  }
  if (Array.isArray(valor)) return valor.map(normalizar);
  if (valor && typeof valor === "object") {
    return Object.fromEntries(
      Object.entries(valor as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, normalizar(v)]),
    );
  }
  return valor;
}

export function sha256ParteDiario(valor: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(normalizar(valor)))
    .digest("hex");
}

export function sha256BufferParteDiario(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

export function crearSnapshotPdf(
  parte: Record<string, unknown>,
  borrador = false,
): ParteDiarioPdfSnapshot {
  const clima = (
    parte.clima && typeof parte.clima === "object" ? parte.clima : {}
  ) as Record<string, unknown>;
  const proyecto = (
    parte.proyecto && typeof parte.proyecto === "object" ? parte.proyecto : {}
  ) as Record<string, unknown>;
  return {
    numero: Number(parte.numero ?? 0),
    fecha: String(parte.fecha ?? ""),
    proyecto: {
      nombre: String(proyecto.nombre ?? ""),
      direccion:
        typeof proyecto.direccion === "string" ? proyecto.direccion : undefined,
      mandante:
        typeof proyecto.mandante === "string" ? proyecto.mandante : undefined,
      contrato:
        typeof proyecto.contrato === "string" ? proyecto.contrato : undefined,
      fechaInicio:
        typeof proyecto.fechaInicio === "string"
          ? proyecto.fechaInicio
          : undefined,
      fechaTermino:
        typeof proyecto.fechaTermino === "string"
          ? proyecto.fechaTermino
          : undefined,
    },
    asistencia: Array.isArray(parte.asistencia)
      ? (parte.asistencia as ParteDiarioPdfSnapshot["asistencia"])
      : [],
    avance: Array.isArray(parte.avance)
      ? (parte.avance as ParteDiarioPdfSnapshot["avance"])
      : [],
    operativo:
      parte.operativo && typeof parte.operativo === "object"
        ? (parte.operativo as DatosOperativosRdo)
        : OPERATIVO_VACIO,
    clima: {
      condicion: typeof clima.condicion === "string" ? clima.condicion : null,
      novedades: Array.isArray(clima.novedades)
        ? (clima.novedades as ParteDiarioPdfSnapshot["clima"]["novedades"])
        : [],
      fotos: [],
    },
    observaciones:
      typeof parte.observaciones === "string" ? parte.observaciones : undefined,
    horasPerdidas:
      typeof (parte.paralizacion as Record<string, unknown> | undefined)
        ?.horasPerdidas === "number"
        ? (parte.paralizacion as { horasPerdidas: number }).horasPerdidas
        : undefined,
    cerradoPor:
      parte.cerradoPor && typeof parte.cerradoPor === "object"
        ? ({
            ...(parte.cerradoPor as Record<string, unknown>),
            cerradoEn: (() => {
              const fechaCierre = (parte.cerradoPor as Record<string, unknown>)
                .cerradoEn;
              if (
                fechaCierre &&
                typeof fechaCierre === "object" &&
                "toDate" in fechaCierre &&
                typeof fechaCierre.toDate === "function"
              )
                return (fechaCierre.toDate() as Date).toISOString();
              return String(fechaCierre ?? "");
            })(),
          } as ParteDiarioPdfSnapshot["cerradoPor"])
        : undefined,
    contenidoSha256:
      typeof parte.contenidoSha256 === "string"
        ? parte.contenidoSha256
        : undefined,
    creadoPor: {
      nombre: String(parte.creadoPorNombre ?? ""),
      rut:
        typeof parte.creadoPorRut === "string" ? parte.creadoPorRut : undefined,
      cargo:
        typeof parte.creadoPorCargo === "string"
          ? parte.creadoPorCargo
          : undefined,
    },
    borrador,
    anotaciones: Array.isArray(parte.anotaciones)
      ? (parte.anotaciones as ParteDiarioPdfSnapshot["anotaciones"])
      : [],
  };
}

export async function prepararSnapshotPdf(
  parte: Record<string, unknown>,
  borrador = false,
): Promise<ParteDiarioPdfSnapshot> {
  const snapshot = crearSnapshotPdf(parte, borrador);
  const clima = (
    parte.clima && typeof parte.clima === "object" ? parte.clima : {}
  ) as Record<string, unknown>;
  const fotos = Array.isArray(clima.fotos)
    ? (clima.fotos as Array<Record<string, unknown>>)
    : [];
  const fotosUrls = Array.isArray(clima.fotosUrls)
    ? clima.fotosUrls.filter((u): u is string => typeof u === "string")
    : [];
  const fotosRenderizadas = await Promise.all(
    fotos.map(async (foto) => {
      if (typeof foto.ruta !== "string") return null;
      const [bytes] = await adminStorage().file(foto.ruta).download();
      return {
        src: `data:image/jpeg;base64,${bytes.toString("base64")}`,
        nombre: String(foto.leyenda ?? "Foto"),
        tomadaEn: typeof foto.tomadaEn === "string" ? foto.tomadaEn : undefined,
      };
    }),
  );
  snapshot.clima.fotos = fotosRenderizadas.filter(
    (foto): foto is NonNullable<typeof foto> => foto !== null,
  );
  if (!snapshot.clima.fotos.length) {
    snapshot.clima.fotos = fotosUrls.flatMap((src) =>
      /^data:image\/(png|jpe?g);base64,/i.test(src)
        ? [{ src, nombre: "Foto legada" }]
        : [],
    );
  }
  return snapshot;
}

function datosEmpresa(organizacion: Record<string, unknown>): EmpresaDocumento {
  return "razonSocial" in organizacion || "representanteLegal" in organizacion
    ? empresaDocumentoDesdeOrganizacion(organizacion)
    : (organizacion as unknown as EmpresaDocumento);
}

export async function renderParteDiarioPdf(
  parte: Record<string, unknown>,
  organizacion: Record<string, unknown>,
  borrador = false,
): Promise<Buffer> {
  const snapshot = await prepararSnapshotPdf(parte, borrador);
  const empresa =
    "razonSocial" in organizacion || "representanteLegal" in organizacion
      ? empresaDocumentoDesdeOrganizacion(organizacion)
      : (organizacion as unknown as EmpresaDocumento);
  const buffer = await renderToBuffer(
    React.createElement(ParteDiarioPdf, {
      parte: snapshot,
      empresa,
    }) as Parameters<typeof renderToBuffer>[0],
  );
  return normalizarIdPdf(buffer);
}

export async function renderPeriodoParteDiarioPdf(
  partes: Record<string, unknown>[],
  organizacion: Record<string, unknown>,
  desde: string,
  hasta: string,
): Promise<Buffer> {
  const snapshots = await Promise.all(
    partes.map((parte) =>
      prepararSnapshotPdf(parte, parte.estado !== "cerrado"),
    ),
  );
  return renderToBuffer(
    React.createElement(ParteDiarioPeriodoPdf, {
      partes: snapshots,
      empresa: datosEmpresa(organizacion),
      desde,
      hasta,
    }) as Parameters<typeof renderToBuffer>[0],
  );
}
