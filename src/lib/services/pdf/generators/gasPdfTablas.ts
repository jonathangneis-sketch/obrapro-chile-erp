/**
 * OBRAPRO CHILE — Definiciones de tablas y formateo para Memoria Técnica de Gas PDF.
 */
import type { ColumnaTabla } from "@/lib/pdf/marca/componentes";
import { LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII } from "@/lib/engines/gas";
import type { GasNetworkResult } from "@/lib/domain/gas/types";
import type { GasAuditResult } from "@/lib/engines/gas";

export const fNum = (v: unknown, dec = 2): string =>
  typeof v === "number" && Number.isFinite(v) ? v.toFixed(dec) : "-";

export function estadoTramoPdf(valido: boolean): string {
  if (!valido) return "SUPERA REF.";
  return LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII ? "CUMPLE" : "VERIFICAR";
}

export const excedeAlgo = (warnings: string[]) =>
  warnings.some((w) => !w.startsWith("VERIFICAR_"));

export const colsQMS: ColumnaTabla[] = [
  { titulo: "ARTEFACTO", ancho: 2.2 },
  { titulo: "POTENCIA (kW)", ancho: 1.2, mono: true, alinear: "right" },
  { titulo: "Q UNIT (m³/h)", ancho: 1.2, mono: true, alinear: "right" },
  { titulo: "F. SIMULT.", ancho: 1.0, mono: true, alinear: "right" },
  { titulo: "Q CONTRIB (m³/h)", ancho: 1.4, mono: true, alinear: "right" },
];

export const colsRedGas: ColumnaTabla[] = [
  { titulo: "TRAMO", ancho: 1.5 },
  { titulo: "L FÍS (m)", ancho: 0.8, mono: true, alinear: "right" },
  { titulo: "Leq (m)", ancho: 0.8, mono: true, alinear: "right" },
  { titulo: "Lef (m)", ancho: 0.8, mono: true, alinear: "right" },
  { titulo: "DIAM INT", ancho: 0.9, mono: true, alinear: "right" },
  { titulo: "Q (m³/h)", ancho: 1.0, mono: true, alinear: "right" },
  { titulo: "V (m/s)", ancho: 0.8, mono: true, alinear: "right" },
  { titulo: "dP (Pa)", ancho: 0.9, mono: true, alinear: "right" },
  { titulo: "dP ACUM", ancho: 0.9, mono: true, alinear: "right" },
  { titulo: "ESTADO", ancho: 1.0, alinear: "center" },
];

export const colsGLP: ColumnaTabla[] = [
  { titulo: "PARÁMETRO", ancho: 2.4 },
  { titulo: "VALOR", ancho: 1.4, mono: true },
  { titulo: "REFERENCIA NORMATIVA", ancho: 2.2 },
];

export const colsConclGas: ColumnaTabla[] = [
  { titulo: "ÍTEM VERIFICADO", ancho: 2.4 },
  { titulo: "VALOR / RESULTADO", ancho: 1.6, mono: true },
  { titulo: "NORMA DE REFERENCIA", ancho: 2.0 },
];

export function construirFilasRedGas(nr: GasNetworkResult): string[][] {
  const clean = nr.tramoResults.filter(
    (r) =>
      r.tramo.longitudFisicaM > 0 &&
      r.tramo.caudalM3h > 0 &&
      r.tramo.diametroInteriorMm > 0,
  );

  return clean.map((r) => [
    r.tramo.desde && r.tramo.hasta
      ? `${r.tramo.nombre} (${r.tramo.desde}-${r.tramo.hasta})${r.enRecorridoCritico && nr.modoAcumulacion === "recorrido" ? " *" : ""}`
      : r.tramo.nombre,
    fNum(r.tramo.longitudFisicaM, 1),
    fNum(r.leqFittingsM, 2),
    fNum(r.longitudEfectivaM, 2),
    `${fNum(r.tramo.diametroInteriorMm, 1)} mm`,
    fNum(r.tramo.caudalM3h, 4),
    fNum(r.velocidadMs, 2),
    fNum(r.deltaPMbar * 100, 2),
    fNum(r.deltaPAcumMbar * 100, 2),
    estadoTramoPdf(!excedeAlgo(r.warnings)),
  ]);
}

export function construirFilasLegacy(audit: GasAuditResult): string[][] {
  return audit.sections.map((s) => [
    s.id,
    fNum(s.totalLengthMeters, 1),
    fNum(s.equivalentLengthMeters, 1),
    fNum(s.pressureDropMbar, 4),
    estadoTramoPdf(s.isValid),
  ]);
}
