/**
 * OBRAPRO CHILE — Servicio de renderizado para Memoria Explicativa Eléctrica (PDF).
 * Funciona en servidor (renderToBuffer) y cliente (toBlob).
 */
import React from "react";
import { renderToBuffer, pdf } from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import {
  type ElectricalMemoPayload,
  ElectricalMemoGenerator,
} from "./generators/ElectricalMemoGenerator";
import { MemoriaElectricaPdfDocument } from "./generators/MemoriaElectricaPdfDocument";

export async function generarMemoriaElectricaPdfBuffer(
  data: ElectricalMemoPayload,
  empresa?: EmpresaDocumento,
): Promise<Buffer> {
  const el = React.createElement(MemoriaElectricaPdfDocument, { data, empresa });
  return await renderToBuffer(el as Parameters<typeof renderToBuffer>[0]);
}

export async function generarMemoriaElectricaPdfBlob(
  data: ElectricalMemoPayload,
  empresa?: EmpresaDocumento,
): Promise<Blob> {
  const gen = new ElectricalMemoGenerator();
  if (empresa) gen.conEmpresa(empresa);
  return (await gen.generate(data).output("blob")) as Blob;
}

