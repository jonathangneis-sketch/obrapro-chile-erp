/**
 * OBRAPRO CHILE — Definiciones de tablas y formateo para Memoria Técnica Térmica PDF.
 * Conforme a OGUC Art. 4.1.10 y NCh 853.
 */
import type { ColumnaTabla } from "@/lib/pdf/marca/componentes";
import type {
  ElementoTermicoResult,
  VidriazaFachadaResult,
} from "@/lib/domain/thermal/types";
import type { ThermalAuditResult } from "@/lib/engines/thermal";

export const fNum = (v: unknown, dec = 2): string =>
  typeof v === "number" && Number.isFinite(v) ? v.toFixed(dec) : "-";

export const colsNormativaTermica: ColumnaTabla[] = [
  { titulo: "NORMA / REGLAMENTO", ancho: 2.2 },
  { titulo: "DISPOSICIÓN TÉCNICA APLICADA", ancho: 4.8 },
];

export const filasNormativaTermica: string[][] = [
  [
    "OGUC Art. 4.1.10 (DS N°15 V. y U.)",
    "Exigencias de acondicionamiento térmico para envolvente: techumbres, muros exteriores, pisos ventilados y superficie vidriada. Vigente desde 28-11-2025.",
  ],
  [
    "NCh 853:2021",
    "Acondicionamiento térmico — Cálculo de resistencias y transmitancias térmicas ponderadas (U = 1 / Rt).",
  ],
  [
    "NCh 1079:2019",
    "Zonificación climática y térmica para el diseño de edificaciones (zonas térmicas A a I).",
  ],
  [
    "NCh 3117 / NCh 3137",
    "Comportamiento térmico de edificios y transmisión de calor a través de elementos opacos y acristalamientos.",
  ],
];

export const colsElementosTermicos: ColumnaTabla[] = [
  { titulo: "COMPLEJO / ELEMENTO", ancho: 2.2 },
  { titulo: "TIPO", ancho: 1.0 },
  { titulo: "ESP. TOTAL", ancho: 0.9, mono: true, alinear: "right" },
  { titulo: "Rt (m²K/W)", ancho: 1.0, mono: true, alinear: "right" },
  { titulo: "U CALC", ancho: 0.9, mono: true, alinear: "right" },
  { titulo: "U LÍM OGUC", ancho: 1.0, mono: true, alinear: "right" },
  { titulo: "ESTADO", ancho: 1.0, alinear: "center" },
];

export const colsVidriados: ColumnaTabla[] = [
  { titulo: "FACHADA / ORIENTACIÓN", ancho: 2.0 },
  { titulo: "U VENTANA", ancho: 1.4, mono: true, alinear: "right" },
  { titulo: "ÁREA VIDRIO (m²)", ancho: 1.2, mono: true, alinear: "right" },
  { titulo: "% VIDRIADO", ancho: 1.1, mono: true, alinear: "right" },
  { titulo: "% MÁX OGUC", ancho: 1.1, mono: true, alinear: "right" },
  { titulo: "ESTADO", ancho: 1.0, alinear: "center" },
];

export const colsConclusionesTermicas: ColumnaTabla[] = [
  { titulo: "PARÁMETRO VERIFICADO", ancho: 2.4 },
  { titulo: "VALOR / RESULTADO", ancho: 1.6, mono: true },
  { titulo: "DISPOSICIÓN NORMATIVA", ancho: 2.0 },
];

export function construirFilasElementosDDD(
  elementos: ElementoTermicoResult[],
): string[][] {
  return elementos.map((r) => {
    const el = r.elemento;
    const estado = r.cumple ? "CUMPLE" : "SUPERA LÍM.";
    const uCalc = `${fNum(r.uCalculadoWm2K, 2)} W/m²K`;
    const uLim = `${fNum(r.uExigidoWm2K, 2)} W/m²K`;
    const rt = fNum(r.rtM2KW, 2);
    const espTotalM = (el.capas ?? []).reduce(
      (sum, c) => sum + (c.espesormM ?? 0),
      0,
    );
    const esp = espTotalM > 0 ? `${fNum(espTotalM * 100, 1)} cm` : "-";
    return [
      el.nombre || "Elemento",
      el.tipo.toUpperCase(),
      esp,
      rt,
      uCalc,
      uLim,
      estado,
    ];
  });
}

export function construirFilasElementosLegacy(
  audit: ThermalAuditResult,
): string[][] {
  return audit.complexResults.map((c) => [
    c.id,
    c.type.toUpperCase(),
    "-",
    fNum(c.rtTotal, 2),
    `${fNum(c.uEfectivo, 2)} W/m²K`,
    c.uMaxAllowed === null ? "Sin exigencia" : `${fNum(c.uMaxAllowed, 2)} W/m²K`,
    c.isValid ? "CUMPLE" : "SUPERA LÍM.",
  ]);
}

export function construirFilasVidriados(
  vidriaza: VidriazaFachadaResult[],
): string[][] {
  return vidriaza.map((v) => [
    v.orientacion.toUpperCase(),
    `${fNum(v.uVentanaPromedio, 2)} W/m²K`,
    fNum(v.superficieVentanasM2, 1),
    `${fNum(v.porcentajeReal, 1)}%`,
    `${fNum(v.porcentajeMaximoPct, 1)}%`,
    v.cumple ? "CUMPLE" : "SUPERA LÍM.",
  ]);
}
