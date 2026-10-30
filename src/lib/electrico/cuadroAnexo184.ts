/**
 * Cuadro de cargas en el formato del Anexo 18.4 de RIC N°18 — figuras
 * 18.4.1 (alumbrado), 18.4.2 (fuerza), 18.4.3 (calefacción/climatización) y
 * 18.4.4 (resumen). RIC N°18 remite a esas figuras para presentar los cuadros
 * de carga del proyecto.
 *
 * Función pura: ordena por figura lo que el motor del cuadro de cargas ya
 * dimensionó; no recalcula. Los circuitos se numeran 1..n en el orden del
 * tablero (la misma numeración del unilineal). Curva y poder de ruptura de
 * las protecciones no están en el cuadro de cargas: no se rellenan.
 * La figura 18.4.5 (alimentadores) sale del cálculo del alimentador.
 */

import type { RICType, TableroAuditResult } from "@/lib/engines/electric";

export type FiguraAnexo184 = "18.4.1" | "18.4.2" | "18.4.3";

export interface FilaAnexo184 {
  figura: FiguraAnexo184;
  tablero: string;
  numero: number;
  nombre: string;
  centrosPortalampara: number;
  centrosEnchufe: number;
  centrosOtros: number;
  centrosTotal: number;
  potenciaW: number;
  fases: 1 | 3;
  tensionV: 220 | 380;
  /** «2×40 A 30 mA», o null si el circuito no quedó bajo diferencial. */
  diferencial: string | null;
  disyuntor: string;
  seccionMm2: number;
  conductorTipo: string;
  ductoMm: number | null;
  motorHp?: number;
  motorIn?: number;
  partida?: "Directa" | "Indirecta";
}

export interface ResumenAnexo184 {
  figura: FiguraAnexo184;
  titulo: string;
  circuitos: number;
  potenciaInstaladaW: number;
}

export interface CuadroAnexo184 {
  alumbrado: FilaAnexo184[];
  fuerza: FilaAnexo184[];
  climatizacion: FilaAnexo184[];
  /** Figura 18.4.4 — resumen por tipo de carga y totales del tablero. */
  resumen: {
    porFigura: ResumenAnexo184[];
    potenciaInstaladaW: number;
    potenciaDemandadaW: number;
    corrienteTotalA: number;
  };
}

/** Figura del Anexo 18.4 en que se presenta cada tipo de circuito del motor. */
export function figuraDeTipo(tipo: RICType): FiguraAnexo184 {
  if (tipo === "CLIMATIZACION") return "18.4.3";
  if (tipo === "FUERZA" || tipo === "INDUSTRIAL" || tipo === "IRVE")
    return "18.4.2";
  return "18.4.1"; // ALUMBRADO, ENCHUFES, EMERGENCIA
}

export const TITULO_FIGURA: Record<FiguraAnexo184, string> = {
  "18.4.1": "Cuadro de cargas de alumbrado",
  "18.4.2": "Cuadro de cargas de fuerza",
  "18.4.3": "Cuadro de cargas de calefacción y climatización",
};

const positivo = (n: number | undefined) =>
  typeof n === "number" && Number.isFinite(n) && n > 0 ? n : 0;

export function cuadroCargasAnexo184(
  audit: Pick<
    TableroAuditResult,
    | "computedTablero"
    | "potenciaTotalWatts"
    | "potenciaDemandadaWatts"
    | "corrienteTotalAmp"
  >,
  tablero = "T.D.A.",
): CuadroAnexo184 {
  const t = audit.computedTablero;
  const filas: FilaAnexo184[] = t.circuits.map((c, i) => {
    const dif = t.diferenciales.find((d) => d.circuitIds.includes(c.id));
    const fases: 1 | 3 = c.phases === 3 ? 3 : 1;
    const port = positivo(c.centrosPort);
    const ench = positivo(c.centrosEnch);
    const otros = positivo(c.centrosOtros);
    const ducto = /^pvc_(\d+)$/.exec(c.canalizacionId);
    return {
      figura: figuraDeTipo(c.type),
      tablero,
      numero: i + 1,
      nombre: c.name || `Circuito ${i + 1}`,
      centrosPortalampara: port,
      centrosEnchufe: ench,
      centrosOtros: otros,
      centrosTotal: port + ench + otros,
      potenciaW: c.powerWatts,
      fases,
      tensionV: fases === 3 ? 380 : 220,
      diferencial: dif
        ? `${fases === 3 ? 4 : 2}×${dif.capacidadAmp} A ${dif.sensibilidadMa} mA`
        : null,
      disyuntor: `${fases}×${c.disyuntorAmp} A`,
      seccionMm2: c.sectionMm2,
      conductorTipo: c.conductorTipo,
      ductoMm: ducto ? Number(ducto[1]) : null,
      ...(positivo(c.motorHp) ? { motorHp: c.motorHp } : {}),
      ...(positivo(c.motorIn) ? { motorIn: c.motorIn } : {}),
      ...(c.partida ? { partida: c.partida } : {}),
    };
  });
  const de = (f: FiguraAnexo184) => filas.filter((x) => x.figura === f);
  const porFigura = (["18.4.1", "18.4.2", "18.4.3"] as const).map((f) => ({
    figura: f,
    titulo: TITULO_FIGURA[f],
    circuitos: de(f).length,
    potenciaInstaladaW: de(f).reduce((s, x) => s + x.potenciaW, 0),
  }));
  return {
    alumbrado: de("18.4.1"),
    fuerza: de("18.4.2"),
    climatizacion: de("18.4.3"),
    resumen: {
      porFigura,
      potenciaInstaladaW: audit.potenciaTotalWatts,
      potenciaDemandadaW: audit.potenciaDemandadaWatts,
      corrienteTotalA: audit.corrienteTotalAmp,
    },
  };
}
