/**
 * OBRAPRO CHILE — PDF de los certificados del Portal del Trabajador.
 *
 * SERVER-ONLY (react-pdf en Node, igual que `liquidacionPdfService`). Usa los
 * mismos documentos que el panel de RR.HH. (`CertificadosRrhhPdf`) y el membrete
 * de la empresa con su logo (`empresaDocumentoDesdeOrganizacion`), de modo que
 * el certificado que baja el trabajador es idéntico al que emitiría RR.HH.
 *
 * No guarda nada: cada descarga arma el PDF al momento con los datos de hoy.
 */

import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import { CertificadoAntiguedadPdf, CertificadoCotizacionesPdf } from "@/lib/pdf/documentos/CertificadosRrhhPdf";
import { empresaDocumentoDesdeOrganizacion } from "@/lib/pdf/marca/empresaDocumento";
import { fmtFechaDoc } from "@/lib/pdf/marca/tokens";
import { resumenCotizacionesTrabajador, type ResumenCotizacionesTrabajador } from "@/lib/domain/hr/cotizacionesPagadas";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import { CATEGORIA_PERSONAL_LABELS, type CategoriaPersonal } from "@/lib/domain/obra/tipos";
import { antiguedadTexto, numeroCertificado } from "@/lib/portal/documentos/certificados";
import { tipoContratoTexto } from "@/lib/portal/documentos/modelo";

type Registro = Record<string, unknown>;

export interface DatosTrabajadorCertificado {
  nombres?: string;
  apellidos?: string;
  rut?: string;
  cargoId?: string;
  tipoContrato?: string;
  fechaIngreso?: unknown;
}

const texto = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);

function nombreDe(t: DatosTrabajadorCertificado): string {
  return [texto(t.nombres), texto(t.apellidos)].filter(Boolean).join(" ") || "—";
}

/** El cargo se guarda como clave («CAPATAZ»); si no está en el catálogo se muestra tal cual. */
function cargoDe(cargoId: string | undefined): string {
  if (!cargoId) return "—";
  return CATEGORIA_PERSONAL_LABELS[cargoId as CategoriaPersonal] ?? cargoId;
}

export async function generarCertificadoAntiguedad(entrada: {
  organizacion: Registro | null;
  trabajador: DatosTrabajadorCertificado;
  ahora?: Date;
}): Promise<Buffer> {
  const { organizacion, trabajador: t, ahora = new Date() } = entrada;
  const elemento = React.createElement(CertificadoAntiguedadPdf, {
    empresa: empresaDocumentoDesdeOrganizacion(organizacion),
    numero: numeroCertificado(ahora),
    trabajador: {
      nombre: nombreDe(t),
      rut: texto(t.rut) ?? "—",
      cargo: cargoDe(t.cargoId),
      tipoContrato: tipoContratoTexto(t.tipoContrato) ?? "—",
      fechaIngreso: fmtFechaDoc(t.fechaIngreso),
      antiguedad: antiguedadTexto(t.fechaIngreso, ahora),
    },
  });
  return renderToBuffer(elemento as Parameters<typeof renderToBuffer>[0]);
}

/**
 * Certificado de cotizaciones. Suma solo las liquidaciones EMITIDAS del rango
 * (`resumenCotizacionesTrabajador`); si no hay ninguna devuelve `buffer: null`:
 * nunca se imprime un certificado en blanco como si acreditara algo.
 */
export async function generarCertificadoCotizaciones(entrada: {
  organizacion: Registro | null;
  trabajador: DatosTrabajadorCertificado;
  liquidaciones: LiquidacionSueldo[];
  desde: string;
  hasta: string;
  ahora?: Date;
}): Promise<{ buffer: Buffer | null; resumen: ResumenCotizacionesTrabajador }> {
  const { organizacion, trabajador: t, liquidaciones, desde, hasta, ahora = new Date() } = entrada;
  const resumen = resumenCotizacionesTrabajador(liquidaciones, desde, hasta);
  if (resumen.cantidadPeriodos === 0) return { buffer: null, resumen };

  const elemento = React.createElement(CertificadoCotizacionesPdf, {
    empresa: empresaDocumentoDesdeOrganizacion(organizacion),
    numero: numeroCertificado(ahora),
    trabajador: { nombre: nombreDe(t), rut: texto(t.rut) ?? "—", cargo: cargoDe(t.cargoId) },
    resumen,
    periodoDesde: desde,
    periodoHasta: hasta,
  });
  return { buffer: await renderToBuffer(elemento as Parameters<typeof renderToBuffer>[0]), resumen };
}
