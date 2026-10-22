/**
 * RIDAA Título VII y X — Alcantarillado domiciliario: capacidad de tuberías
 * (Anexos 6-A y 6-B), pendientes (Art. 88), ventilación (Art. 97, Anexo 7),
 * cámaras (Arts. 91-92) y elevación de aguas servidas (Art. 96).
 */
import {
  ANEXO_6A_DOS_PISOS,
  ANEXO_6A_MAS_DOS_PISOS,
  ANEXO_6B_PRINCIPALES,
  ANEXO_6B_SECUNDARIAS,
  ANEXO_7_VENTILACION,
  DIAMETROS_VENTILACION,
  type DiametroVentilacion,
  type TipoTuberiaHorizontal,
} from "./tablas";

// ── Pendientes (Art. 88) ──
export const PEND_MIN_NORMAL = 3; // % tuberías con materias fecales o grasosas
export const PEND_MAX = 15;
export const PEND_MIN_ESPECIAL = 1; // en losas u otros casos justificados
export const PEND_UD_MIN = 3; // unión domiciliaria
export const PEND_UD_MAX = 33;
export const DIAM_MIN_UD_MM = 100; // Art. 87

/**
 * Diámetro nominal RIDAA equivalente de un tubo comercial: el mayor diámetro de
 * la tabla que no excede al diámetro externo (110 PVC → 100; 160 → 150; 40 → 38).
 * Es la lectura conservadora; el interior real de un PVC sanitario es ≥ al
 * nominal equivalente.
 */
export function nominalRIDAA(dExternoMm: number, tabla: number[]): number | null {
  const candidatos = tabla.filter((n) => n <= dExternoMm).sort((a, b) => b - a);
  return candidatos[0] ?? null;
}

const nominalesPrincipales = Object.keys(ANEXO_6B_PRINCIPALES).map(Number);
const nominalesSecundarias = Object.keys(ANEXO_6B_SECUNDARIAS).map(Number);

export interface CapacidadHorizontal {
  /** UEH máximas; 0 = sin capacidad tabulada */
  capacidadUEH: number;
  nominalMm: number | null;
  /** columna de pendiente usada (1-4); se redondea hacia abajo (conservador) */
  pendienteTabla: number | null;
  tipo: TipoTuberiaHorizontal;
  /** celda con error de imprenta en el original: se aplicó el valor conservador */
  celdaDudosa: boolean;
  motivo?: string;
}

/**
 * Anexo 6-B — UEH máximas de una tubería horizontal.
 * Pendientes sobre 4 % usan la columna de 4 %; bajo 1 % no hay capacidad tabulada.
 */
export function capacidadHorizontalUEH(
  diametroMm: number,
  pendientePct: number,
  tipo: TipoTuberiaHorizontal = "PRINCIPAL",
): CapacidadHorizontal {
  const tabla = tipo === "PRINCIPAL" ? ANEXO_6B_PRINCIPALES : ANEXO_6B_SECUNDARIAS;
  const nominal = nominalRIDAA(diametroMm, tipo === "PRINCIPAL" ? nominalesPrincipales : nominalesSecundarias);
  if (nominal === null) {
    return { capacidadUEH: 0, nominalMm: null, pendienteTabla: null, tipo, celdaDudosa: false, motivo: `Ø${diametroMm} mm no figura en el Anexo 6-B (${tipo.toLowerCase()}s).` };
  }
  if (pendientePct < 1) {
    return { capacidadUEH: 0, nominalMm: nominal, pendienteTabla: null, tipo, celdaDudosa: false, motivo: "Pendiente < 1 %: bajo el rango del Anexo 6-B." };
  }
  const col = Math.min(4, Math.floor(pendientePct));
  const fila = tabla[nominal];
  let cap = fila[col - 1];
  let dudosa = false;
  if (tipo === "SECUNDARIA" && nominal === 50) {
    // fila impresa 6/21/23/26: se usa el menor valor de la fila
    cap = fila[0];
    dudosa = true;
  }
  return { capacidadUEH: cap, nominalMm: nominal, pendienteTabla: col, tipo, celdaDudosa: dudosa };
}

/** Menor diámetro nominal que soporta `ueh` a la pendiente dada (Anexo 6-B). */
export function diametroMinimoHorizontal(
  ueh: number,
  pendientePct: number,
  tipo: TipoTuberiaHorizontal = "PRINCIPAL",
): number | null {
  const tabla = tipo === "PRINCIPAL" ? ANEXO_6B_PRINCIPALES : ANEXO_6B_SECUNDARIAS;
  const noms = Object.keys(tabla).map(Number).sort((a, b) => a - b);
  for (const n of noms) {
    const c = capacidadHorizontalUEH(n, pendientePct, tipo);
    if (c.capacidadUEH >= ueh) return n;
  }
  return null;
}

export interface CapacidadDescarga {
  nominalMm: number | null;
  /** tope en toda la descarga */
  totalMax: number;
  /** tope por piso (sólo edificios de más de dos pisos) */
  porPisoMax: number | null;
}

/**
 * Anexo 6-A — capacidad de una descarga (bajada) vertical.
 * `pisos` = número de pisos que sirve la descarga (n en la fórmula por piso).
 */
export function capacidadDescarga(diametroMm: number, pisos: number): CapacidadDescarga {
  const tabla = pisos <= 2 ? Object.keys(ANEXO_6A_DOS_PISOS).map(Number) : Object.keys(ANEXO_6A_MAS_DOS_PISOS).map(Number);
  const nominal = nominalRIDAA(diametroMm, tabla);
  if (nominal === null) return { nominalMm: null, totalMax: 0, porPisoMax: null };
  if (pisos <= 2) return { nominalMm: nominal, totalMax: ANEXO_6A_DOS_PISOS[nominal], porPisoMax: null };
  const f = ANEXO_6A_MAS_DOS_PISOS[nominal];
  const porPiso = f.porPisoFijo !== undefined ? f.porPisoFijo : (f.a as number) / pisos + (f.b as number);
  return { nominalMm: nominal, totalMax: f.total, porPisoMax: porPiso };
}

export interface ResultadoDescarga {
  ok: boolean;
  errores: string[];
  capacidad: CapacidadDescarga;
}

export function verificarDescarga(params: {
  diametroMm: number;
  pisos: number;
  uehTotal: number;
  uehPorPisoMax?: number;
}): ResultadoDescarga {
  const cap = capacidadDescarga(params.diametroMm, params.pisos);
  const errores: string[] = [];
  if (cap.nominalMm === null) {
    errores.push(`Ø${params.diametroMm} mm no figura en el Anexo 6-A.`);
  } else {
    if (params.uehTotal > cap.totalMax) {
      errores.push(`Descarga Ø${cap.nominalMm}: ${params.uehTotal} UEH > ${cap.totalMax} UEH máx. (Anexo 6-A).`);
    }
    if (cap.porPisoMax !== null && params.uehPorPisoMax !== undefined && params.uehPorPisoMax > cap.porPisoMax) {
      errores.push(`Descarga Ø${cap.nominalMm}: ${params.uehPorPisoMax} UEH en un piso > ${cap.porPisoMax.toFixed(1)} UEH por piso (Anexo 6-A, n=${params.pisos}).`);
    }
  }
  return { ok: errores.length === 0, errores, capacidad: cap };
}

// ── Ventilación (Anexo 7) ──
export interface LargoVentilacion {
  /** m; null = no aplicable / sin dato */
  largoMaxM: number | null;
  ruta: string;
  dudosa: boolean;
}

/**
 * Longitud máxima de la tubería de ventilación para una descarga de Ø y UEH
 * dados. Toma la fila del Anexo 7 de UEH inmediatamente superior (conservador).
 * Fuera de tabla (o fila dudosa) devuelve null: corresponde "cálculo racional"
 * (Art. 97 h).
 */
export function largoMaxVentilacion(
  descargaMm: number,
  ueh: number,
  ventilacionMm: number,
): LargoVentilacion {
  const nomD = nominalRIDAA(descargaMm, [75, 100, 125, 150, 175, 200]);
  const nomV = nominalRIDAA(ventilacionMm, [...DIAMETROS_VENTILACION]) as DiametroVentilacion | null;
  if (nomD === null || nomV === null) {
    return { largoMaxM: null, ruta: "Diámetro fuera del Anexo 7", dudosa: false };
  }
  const filas = ANEXO_7_VENTILACION.filter((f) => f.descargaMm === nomD);
  const fila = filas.find((f) => f.ueh >= ueh);
  if (!fila) return { largoMaxM: null, ruta: `UEH ${ueh} excede la tabla para Ø${nomD}`, dudosa: false };
  if (fila.dudosa) return { largoMaxM: null, ruta: `Fila Ø${nomD}/${fila.ueh} UEH con datos ilegibles en el original`, dudosa: true };
  const largo = fila.largoMax[nomV];
  if (largo === undefined) return { largoMaxM: null, ruta: `Sin dato para ventilación Ø${nomV} en Ø${nomD}/${fila.ueh} UEH`, dudosa: false };
  return { largoMaxM: largo, ruta: `Anexo 7: descarga Ø${nomD}, ${fila.ueh} UEH, vent. Ø${nomV}`, dudosa: false };
}

export interface RamalVentilacion {
  tipo: "INODORO" | "PILETA" | "OTRO";
  /** recorrido en planta hasta cámara de inspección o empalme con ventilación, m */
  recorridoM: number;
  /** recibe descarga de otro artefacto (Art. 97 c) */
  recibeOtroArtefacto?: boolean;
  /** llega a una cámara de inspección (exime el caso c) */
  llegaACamara?: boolean;
}

/** Art. 97 b, c — ¿el ramal debe ventilarse? */
export function ramalRequiereVentilacion(r: RamalVentilacion): { requiere: boolean; motivo: string } {
  if (r.tipo === "INODORO") {
    if (r.recorridoM > 3) return { requiere: true, motivo: "Ramal de inodoro con más de 3 m en planta (Art. 97 b)." };
    if (r.recibeOtroArtefacto && !r.llegaACamara) {
      return { requiere: true, motivo: "Ramal de inodoro < 3 m que recibe otro artefacto y no llega a cámara (Art. 97 c)." };
    }
    return { requiere: false, motivo: "" };
  }
  const limite = r.tipo === "PILETA" ? 15 : 7;
  if (r.recorridoM > limite) {
    return { requiere: true, motivo: `Ramal con más de ${limite} m en planta (Art. 97 b).` };
  }
  return { requiere: false, motivo: "" };
}

export const VENT_PRINCIPAL_MIN_MM = 75;
export const VENT_SOBRE_TECHUMBRE_M = 0.6;
export const VENT_SOBRE_TERRAZA_M = 2.5;

/** Art. 97 k — la ventilación sobresale 60 cm de la techumbre, 2,5 m sobre terrazas del último piso. */
export function alturaVentilacionSobreTechoM(enTerraza: boolean): number {
  return enTerraza ? VENT_SOBRE_TERRAZA_M : VENT_SOBRE_TECHUMBRE_M;
}

/** Art. 98 — edificios de 9 a 14 pisos: tubería de descompresión. */
export function requiereDescompresion(pisos: number): boolean {
  return pisos > 8 && pisos <= 14;
}

// ── Cámaras (Arts. 91, 92) ──
/** Distancia máxima entre cámaras interiores: 30 m (Ø100), hasta 50 m (Ø ≥ 150). */
export function distanciaMaxCamarasM(diametroMm: number): number {
  return diametroMm >= 150 ? 50 : 30;
}
export const CAMARA_DOMICILIARIA_MAX_DIST_LO_M = 1;
export const CAMARA_ADICIONAL_VIA_PUBLICA_DESDE_M = 20;
export const ANGULO_MAX_CONFLUENCIA_GRADOS = 120;

// ── Elevación de aguas servidas (Art. 96) ──
export interface ChequeoElevacionServidas {
  ok: boolean;
  errores: string[];
}

export function verificarElevacionServidas(p: {
  nBombas: number;
  /** volumen útil del estanque de acumulación, m³ */
  volumenUtilM3: number;
  /** caudal diario de aguas servidas, m³/día */
  caudalDiarioM3: number;
  /** caudal de cada bomba, m³/h */
  caudalBombaM3h: number;
  diametroImpulsionInteriorMm: number;
  recibeInodoros: boolean;
  pasoSolidosMm?: number;
  pendienteFondoPct?: number;
  escotillaLadoM?: number;
}): ChequeoElevacionServidas {
  const e: string[] = [];
  if (p.nBombas < 2) e.push("Art. 96 b: mínimo dos bombas alternadas (una de reserva).");
  const retencionH = p.caudalDiarioM3 > 0 ? (p.volumenUtilM3 / p.caudalDiarioM3) * 24 : 0;
  if (retencionH > 12) e.push(`Art. 96 f: retención ${retencionH.toFixed(1)} h > 12 h.`);
  if (p.caudalBombaM3h < p.volumenUtilM3) {
    e.push(`Art. 96 f: la bomba (${p.caudalBombaM3h} m³/h) debe vaciar el estanque (${p.volumenUtilM3} m³) en 1 hora.`);
  }
  if (p.recibeInodoros) {
    if ((p.pasoSolidosMm ?? 0) < 50) e.push("Art. 96 h: con inodoros, equipos que bombeen sólidos ≥ 50 mm.");
    if (p.diametroImpulsionInteriorMm < 50) e.push("Art. 96 h: impulsión de diámetro interior ≥ 50 mm.");
  }
  if (p.pendienteFondoPct !== undefined && p.pendienteFondoPct < 3) e.push("Art. 96 i: fondo del estanque con pendiente ≥ 3 % hacia la succión.");
  if (p.escotillaLadoM !== undefined && p.escotillaLadoM < 0.8) e.push("Art. 96 k: escotilla de al menos 0,80 m libres por lado.");
  return { ok: e.length === 0, errores: e };
}
