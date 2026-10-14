/**
 * OBRAPRO CHILE — Render del informe de revisión de contrato (SOLO SERVIDOR).
 * No se archiva: se genera al pedirlo desde el estado actual de la revisión,
 * así refleja lo último que la persona editó (riesgos descartados, severidades,
 * estado del informe).
 */
import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import type { RevisionContrato } from "@/lib/domain/asistentes/contratos/tipos";
import { leerNombreObra, leerOrganizacionMembrete } from "@/lib/repositories/asistentes/contratosRepository";
import { RevisionContratoPdf } from "@/lib/pdf/documentos/RevisionContratoPdf";
import { empresaDocumentoDesdeOrganizacion } from "@/lib/pdf/marca/empresaDocumento";
import { obtenerRevision, type DepsContratos } from "./revisorContratosService";

export interface FuentesInforme {
  nombreObra(proyectoId: string): Promise<string | null>;
  organizacion(organizationId: string): Promise<Record<string, unknown> | null>;
}

const FUENTES_REALES: FuentesInforme = { nombreObra: leerNombreObra, organizacion: leerOrganizacionMembrete };

export async function generarInformeContrato(
  deps: DepsContratos & { fuentes?: FuentesInforme },
  p: { proyectoId: string; organizationId: string; revisionId: string },
): Promise<{ buffer: Buffer; revision: RevisionContrato }> {
  const revision = await obtenerRevision(deps, p.proyectoId, p.revisionId);
  if (revision.documentos.length === 0) {
    throw new ErrorAsistente("solicitud_invalida", "Agrega documentos a la revisión antes de generar el informe.");
  }
  const fuentes = deps.fuentes ?? FUENTES_REALES;
  // El membrete es accesorio: si no se puede leer, el informe sale con el nombre genérico en vez de fallar.
  const [obraNombre, org] = await Promise.all([
    fuentes.nombreObra(p.proyectoId).catch(() => null),
    fuentes.organizacion(p.organizationId).catch(() => null),
  ]);
  const elemento = React.createElement(RevisionContratoPdf, {
    empresa: empresaDocumentoDesdeOrganizacion(org),
    obraNombre,
    revision,
  });
  const buffer = await renderToBuffer(elemento as Parameters<typeof renderToBuffer>[0]);
  return { buffer, revision };
}
