/**
 * RIC N°17 — Operación y mantenimiento (Res. Ex. SEC N°33.877/2020).
 * Requisitos de seguridad para intervenir y verificar instalaciones de consumo
 * (BT y MT). Se codifican los disparadores de exigibilidad (5.2, 5.3), el
 * contenido del programa de seguridad eléctrica (6.1–6.2) y las 5 reglas de
 * oro (6.3.2).
 */

import { crearHallazgo as hz } from "./hallazgoBase";
import type { HallazgoRIC } from "./verificador";

export type UsoInstalacionRIC17 = "INDUSTRIAL" | "COMERCIAL" | "EDUCACIONAL" | "ASISTENCIAL" | "LOCAL_REUNION" | "VIVIENDA" | "OTRO";

/** 5.3 — potencia instalada mayor a 300 kW (estricta). */
export const POTENCIA_PROGRAMA_SEGURIDAD_KW = 300;
/** 5.2 — potencia instalada igual o mayor a 5 MW en MT/AT exige NFPA 70E. */
export const POTENCIA_NFPA70E_KW = 5000;

/** 5.3 — ¿Se exige programa de seguridad eléctrica con profesionales competentes? */
export function exigeProgramaSeguridadElectrica(p: { potenciaKw: number; empalmeMT: boolean; uso: UsoInstalacionRIC17 }): boolean {
  const usoAplicable = p.uso === "INDUSTRIAL" || p.uso === "COMERCIAL" || p.uso === "EDUCACIONAL" || p.uso === "ASISTENCIAL" || p.uso === "LOCAL_REUNION";
  return usoAplicable && (p.potenciaKw > POTENCIA_PROGRAMA_SEGURIDAD_KW || p.empalmeMT);
}

/** 5.2 — ¿Se exigen los requisitos de la NFPA 70E (2018)? */
export function exigeNFPA70E(p: { atmosferaExplosiva?: boolean; mineria?: boolean; potenciaKw: number; tensionMediaOAlta: boolean }): boolean {
  return !!p.atmosferaExplosiva || !!p.mineria || (p.tensionMediaOAlta && p.potenciaKw >= POTENCIA_NFPA70E_KW);
}

export interface DatosMantenimiento {
  uso: UsoInstalacionRIC17;
  potenciaKw: number;
  empalmeMT: boolean;
  atmosferaExplosiva?: boolean;
  mineria?: boolean;
  /** Programa de seguridad eléctrica documentado (5.3 · 5.5). */
  programa?: {
    mantenimiento?: boolean; // 6.1.1
    evaluacionRiesgos?: boolean; // 6.1.2 · 6.2
    inspeccion?: boolean; // 6.1.3
    procedimientos?: boolean; // 6.1.4 · 6.3 (PTS)
    capacitacion?: boolean; // 6.1.5
    emergencia?: boolean; // 6.1.6
    auditorias?: boolean; // 6.1.7
    profesionalesCompetentes?: boolean; // 5.3
  };
  /** 5.4 — la empresa de mantenimiento cuenta con instalador autorizado de la clase y categoría. */
  empresaMantenimientoConInstalador?: boolean;
  /** 6.3.2 — procedimiento de trabajo seguro que incorpora las 5 reglas de oro. */
  ptsCincoReglasOro?: boolean;
  /** 6.4.3 — puestas a tierra temporales conformes a ASTM F855-19a. */
  tierrasTemporalesASTM?: boolean;
}

export function verificarMantenimientoRIC17(d: DatosMantenimiento): HallazgoRIC[] {
  const P = "RIC N°17";
  const out: HallazgoRIC[] = [];
  const exige = exigeProgramaSeguridadElectrica({ potenciaKw: d.potenciaKw, empalmeMT: d.empalmeMT, uso: d.uso });
  const pr = d.programa;
  const c = (v: boolean | undefined, ok: string, no: string) => (v === undefined ? "No declarado." : v ? ok : no);

  out.push(hz("N17-5.3", P, "5.3", "advertencia",
    "Programa de seguridad eléctrica con profesionales competentes (> 300 kW o empalme MT; industrial, comercial, educacional, asistencial o local de reunión)",
    exige ? pr?.profesionalesCompetentes : null,
    exige ? c(pr?.profesionalesCompetentes, "Programa a cargo de profesionales competentes.", "Se exige programa de seguridad eléctrica a cargo de profesionales competentes.") : "No se activa el disparador de 5.3."));

  if (exige) {
    const items: Array<[string, string, string, boolean | undefined]> = [
      ["N17-6.1.1", "6.1.1", "Mantenimiento según criterios técnicos del fabricante, operación y medio ambiente", pr?.mantenimiento],
      ["N17-6.1.2", "6.1.2 · 6.2", "Evaluación y tratamiento preventivo de riesgos eléctricos con procedimiento de identificación de peligros", pr?.evaluacionRiesgos],
      ["N17-6.1.3", "6.1.3", "Inspección con rutinas y frecuencia programada, registro de mantenimientos y análisis de causa raíz", pr?.inspeccion],
      ["N17-6.1.4", "6.1.4 · 6.3", "Planificación de procedimientos de trabajo seguro", pr?.procedimientos],
      ["N17-6.1.5", "6.1.5", "Capacitación de seguridad y técnica según calificación", pr?.capacitacion],
      ["N17-6.1.6", "6.1.6", "Procedimientos de emergencia (seguridad eléctrica y operacionales)", pr?.emergencia],
      ["N17-6.1.7", "6.1.7", "Auditorías de seguridad eléctrica para controlar la eficacia del programa", pr?.auditorias],
    ];
    for (const [id, num, ex, v] of items) out.push(hz(id, P, num, "advertencia", ex, v, c(v, "Incluido en el programa.", "Falta en el programa de seguridad eléctrica.")));
  }

  out.push(hz("N17-5.4", P, "5.4", "advertencia", "Empresa de mantenimiento con al menos un instalador autorizado de la clase y categoría correspondiente", d.empresaMantenimientoConInstalador,
    c(d.empresaMantenimientoConInstalador, "Cuenta con instalador autorizado.", "La empresa de mantenimiento debe contar con instalador autorizado.")));

  const nfpa = exigeNFPA70E({ atmosferaExplosiva: d.atmosferaExplosiva, mineria: d.mineria, potenciaKw: d.potenciaKw, tensionMediaOAlta: d.empalmeMT });
  if (nfpa) {
    out.push(hz("N17-5.2-NFPA", P, "5.2 · 3.2", "informativa", "Seguridad en operación y mantención conforme a NFPA 70E (2018)", null,
      "Atmósfera explosiva, minería, o instalación MT/AT ≥ 5 MW: deben cumplirse las exigencias de la NFPA 70E, no codificadas aquí."));
  }

  out.push(hz("N17-6.3.2", P, "6.3.2", "advertencia", "PTS con las 5 reglas de oro: abrir, bloquear (candado/etiqueta), detectar ausencia de tensión, poner a tierra, delimitar la zona", d.ptsCincoReglasOro,
    c(d.ptsCincoReglasOro, "Incorporadas.", "El procedimiento de trabajo seguro no incorpora las 5 reglas de oro.")));
  out.push(hz("N17-6.4.3", P, "6.4.3", "advertencia", "Puestas a tierra de protección temporal conformes a ASTM F855-19a (sin alteraciones de fábrica, 6.4.4)", d.tierrasTemporalesASTM,
    c(d.tierrasTemporalesASTM, "Conformes.", "No conformes a ASTM F855-19a.")));
  return out;
}
