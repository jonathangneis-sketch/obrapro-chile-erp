/**
 * OBRAPRO CHILE — Definiciones de tablas y formateo para Memoria Sanitaria PDF.
 */
import type { ColumnaTabla } from "@/lib/pdf/marca/componentes";
import type { BOMItemV1 } from "@/types/engineering";
import type { ChequeoRIDAA, CuadroTramosAgua } from "@/lib/sanitario/ridaa";
import type {
  RedAPResult,
  TramoAlcantarilladoResult,
  CamaCIResult,
} from "@/lib/domain/sanitary/types";

export const fNum = (v: unknown, dec = 2): string =>
  typeof v === "number" && Number.isFinite(v) ? v.toFixed(dec) : "-";

export function labelExcepcion(ex?: string): string {
  switch (ex) {
    case "UN_ARTEFACTO":
      return "1 artefacto -> QMP = QI";
    case "DOS_ARTEFACTOS":
      return "2 artefactos -> QMP = Suma QI";
    case "FORMULA":
      return "Fórmula NCh 2485";
    case "TOP2":
      return "Top 2 QI (mayor que fórmula)";
    default:
      return ex || "NCh 2485";
  }
}

export const colsQMP: ColumnaTabla[] = [
  { titulo: "PARÁMETRO", ancho: 2.2 },
  { titulo: "VALOR", ancho: 1.2, mono: true },
  { titulo: "UNIDAD", ancho: 0.8, alinear: "center", mono: true },
  { titulo: "REFERENCIA NORMATIVA", ancho: 2.3 },
];

export const colsAP: ColumnaTabla[] = [
  { titulo: "TRAMO", ancho: 1.4 },
  { titulo: "L (m)", ancho: 0.8, mono: true, alinear: "right" },
  { titulo: "Leq (m)", ancho: 0.8, mono: true, alinear: "right" },
  { titulo: "Diam int", ancho: 0.9, mono: true, alinear: "right" },
  { titulo: "MAT.", ancho: 0.8 },
  { titulo: "QMP (L/m)", ancho: 0.9, mono: true, alinear: "right" },
  { titulo: "V (m/s)", ancho: 0.8, mono: true, alinear: "right" },
  { titulo: "hf (mca)", ancho: 0.8, mono: true, alinear: "right" },
  { titulo: "P fin", ancho: 0.9, mono: true, alinear: "right" },
  { titulo: "ESTADO", ancho: 1.0, alinear: "center" },
];

export const colsCuadro: ColumnaTabla[] = [
  { titulo: "TRAMO", ancho: 1.4 },
  { titulo: "L TOT (m)", ancho: 0.9, mono: true, alinear: "right" },
  { titulo: "Q DIS (L/m)", ancho: 1.1, mono: true, alinear: "right" },
  { titulo: "DIAM INT", ancho: 1.0, mono: true, alinear: "right" },
  { titulo: "V (m/s)", ancho: 0.9, mono: true, alinear: "right" },
  { titulo: "V MAX", ancho: 0.8, mono: true, alinear: "right" },
  { titulo: "j (m/m)", ancho: 0.9, mono: true, alinear: "right" },
  { titulo: "Perd acum", ancho: 1.0, mono: true, alinear: "right" },
  { titulo: "P (mca)", ancho: 1.0, mono: true, alinear: "right" },
  { titulo: "ESTADO", ancho: 1.1, alinear: "center" },
];

export const colsSewer: ColumnaTabla[] = [
  { titulo: "TRAMO", ancho: 1.2 },
  { titulo: "L (m)", ancho: 0.8, mono: true, alinear: "right" },
  { titulo: "PEND (%)", ancho: 0.9, mono: true, alinear: "right" },
  { titulo: "DIAM", ancho: 0.8, mono: true, alinear: "right" },
  { titulo: "UEH ACUM", ancho: 1.0, mono: true, alinear: "right" },
  { titulo: "CAP UEH", ancho: 0.9, mono: true, alinear: "right" },
  { titulo: "V (m/s)", ancho: 0.9, mono: true, alinear: "right" },
  { titulo: "ESTADO", ancho: 1.1, alinear: "center" },
];

export const colsCamaras: ColumnaTabla[] = [
  { titulo: "CÁMARA", ancho: 1.2 },
  { titulo: "COTA TERR (m)", ancho: 1.1, mono: true, alinear: "right" },
  { titulo: "CRE (m)", ancho: 1.0, mono: true, alinear: "right" },
  { titulo: "CRS (m)", ancho: 1.0, mono: true, alinear: "right" },
  { titulo: "H (mm)", ancho: 0.9, mono: true, alinear: "right" },
  { titulo: "PEND (%)", ancho: 0.9, mono: true, alinear: "right" },
  { titulo: "L (m)", ancho: 0.8, mono: true, alinear: "right" },
  { titulo: "ESTADO", ancho: 1.1, alinear: "center" },
];

export const colsVerif: ColumnaTabla[] = [
  { titulo: "ESTADO", ancho: 1.2, alinear: "center" },
  { titulo: "VERIFICACIÓN", ancho: 2.2 },
  { titulo: "DETALLE", ancho: 3.2 },
  { titulo: "REFERENCIA", ancho: 1.5 },
];

export const colsConcl: ColumnaTabla[] = [
  { titulo: "SISTEMA EVALUADO", ancho: 2.4 },
  { titulo: "ESTADO NORMATIVO", ancho: 1.4, alinear: "center" },
  { titulo: "OBSERVACIÓN / DICTAMEN", ancho: 3.2 },
];

export function construirFilasAP(ap?: RedAPResult | null): string[][] {
  return (ap?.tramoResults ?? []).map((t) => {
    const tramo = typeof t.tramo === "object" && t.tramo ? t.tramo : ({} as Record<string, unknown>);
    const nombre = String(tramo.nombre ?? (typeof t.tramo === "string" ? t.tramo : "Tramo"));
    const long = tramo.longitudM ?? (t as Record<string, unknown>).longitudM;
    const diam = tramo.diametroInteriorMm ?? (t as Record<string, unknown>).diametroInteriorMm;
    const mat = String(tramo.material ?? (t as Record<string, unknown>).material ?? "-");
    const qmp = tramo.qmpLmin ?? (t as Record<string, unknown>).qmpLmin;
    return [
      nombre,
      fNum(long, 1),
      fNum(t.headLoss?.longitudEfectiva, 1),
      diam !== undefined ? `${fNum(diam, 1)} mm` : "-",
      mat,
      fNum(qmp, 2),
      fNum(t.headLoss?.velocidadMs, 2),
      fNum(t.headLoss?.hfTotal, 2),
      fNum(t.presionFinalMca, 2),
      t.isValid ? "CUMPLE" : "NO CUMPLE",
    ];
  });
}

export function construirFilasCuadro(cuadro?: CuadroTramosAgua | null): string[][] {
  return (cuadro?.filas ?? []).map((f) => [
    `${f.id} (${f.desde}-${f.hasta})`,
    fNum(f.longitudTotalM, 2),
    fNum(f.gastoDisenoLmin, 2),
    `${fNum(f.diametroInteriorMm, 1)} mm`,
    fNum(f.velocidadMs, 2),
    fNum(f.velocidadMaxMs, 1),
    fNum(f.perdidaUnitaria, 3),
    fNum(f.perdidaAcumuladaMca, 2),
    fNum(f.presionMca, 2),
    f.estadoVelocidad === "CUMPLE" ? "CUMPLE" : "NO CUMPLE",
  ]);
}

export function construirFilasSewer(sewer?: TramoAlcantarilladoResult[] | null): string[][] {
  return (sewer ?? []).map((s) => [
    s.tramo?.nombre ?? "Tramo",
    fNum(s.tramo?.longitudM, 1),
    `${fNum(s.tramo?.pendientePercent, 1)}%`,
    `${s.tramo?.diametroMm ?? "-"} mm`,
    String(s.tramo?.uehAcumuladas ?? "-"),
    String(s.capacidadUEH ?? "-"),
    fNum(s.velocidadEstimadaMs, 2),
    s.isValid ? "CUMPLE" : "NO CUMPLE",
  ]);
}

export function construirFilasCamaras(ci?: CamaCIResult[] | null): string[][] {
  return (ci ?? []).map((c) => [
    c.camara?.nombre ?? "Cámara",
    fNum(c.camara?.cotaTerreno, 3),
    fNum(c.cotaRadierEntrada, 3),
    fNum(c.cotaRadierSalida, 3),
    String(c.alturaMm ?? "-"),
    `${fNum(c.camara?.pendientePercent, 1)}%`,
    fNum(c.camara?.longitudM, 1),
    c.isValid ? "CUMPLE" : "NO CUMPLE",
  ]);
}

export function construirFilasVerif(chequeos: ChequeoRIDAA[]): string[][] {
  const ordenEstado = { NO_CUMPLE: 0, ADVERTENCIA: 1, CUMPLE: 2, INFO: 3 } as const;
  return [...chequeos]
    .sort((a, b) => (ordenEstado[a.estado] ?? 9) - (ordenEstado[b.estado] ?? 9))
    .map((c) => [
      c.estado === "NO_CUMPLE"
        ? "NO CUMPLE"
        : c.estado === "ADVERTENCIA"
          ? "VERIFICAR"
          : c.estado === "CUMPLE"
            ? "CUMPLE"
            : "DATO",
      c.titulo.replace(/≤/g, "<=").replace(/≥/g, ">="),
      c.detalle.replace(/≤/g, "<=").replace(/≥/g, ">="),
      c.referencia.replace(/≤/g, "<=").replace(/≥/g, ">="),
    ]);
}

