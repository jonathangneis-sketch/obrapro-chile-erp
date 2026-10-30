/**
 * RIDAA — DS MOP N°50/2002 (modificado) y sus Anexos de la SISS.
 * Tablas transcritas de los anexos oficiales (verificadas contra la imagen del
 * PDF, no sólo contra el texto OCR). Una sola fuente para los motores de agua
 * potable y alcantarillado.
 *
 * Donde el documento oficial trae una cifra dudosa (error de imprenta), la
 * celda se marca `dudosa` en vez de adivinarla.
 */

// ─────────────────────────── Anexo N°3 — gasto instalado ───────────────────
export interface GastoInstaladoRIDAA {
  id: string;
  nombre: string;
  /** L/min agua fría; null = "especificaciones del fabricante" */
  fria: number | null;
  /** L/min agua caliente; null = el artefacto no consume agua caliente */
  caliente: number | null;
  fabricante?: boolean;
}

export const ANEXO_3_GASTO_INSTALADO: GastoInstaladoRIDAA[] = [
  { id: "inodoro", nombre: "Inodoro corriente", fria: 10, caliente: null },
  { id: "inodoro_va", nombre: "Inodoro con válvula automática", fria: null, caliente: null, fabricante: true },
  { id: "bano_lluvia", nombre: "Baño lluvia", fria: 10, caliente: 10 },
  { id: "bano_tina", nombre: "Baño tina", fria: 15, caliente: 15 },
  { id: "lavatorio", nombre: "Lavatorio", fria: 8, caliente: 8 },
  { id: "bidet", nombre: "Bidet", fria: 6, caliente: 6 },
  { id: "urinario", nombre: "Urinario corriente", fria: 6, caliente: null },
  { id: "urinario_va", nombre: "Urinario con válvula automática", fria: null, caliente: null, fabricante: true },
  { id: "lavaplatos", nombre: "Lavaplatos", fria: 12, caliente: 12 },
  { id: "lavadero", nombre: "Lavadero", fria: 15, caliente: 15 },
  { id: "lavacopas", nombre: "Lavacopas", fria: 12, caliente: 12 },
  { id: "bebedero", nombre: "Bebedero", fria: 5, caliente: null },
  { id: "salivera", nombre: "Salivera dentista", fria: 5, caliente: null },
  { id: "riego_13", nombre: "Llave de riego 13 mm", fria: 20, caliente: null },
  { id: "riego_19", nombre: "Llave de riego 19 mm", fria: 50, caliente: null },
  { id: "urinario_perforado_m", nombre: "Urinario con cañería perforada (por m)", fria: 10, caliente: null },
  { id: "ducha_perforada_m", nombre: "Ducha con cañería perforada (por m)", fria: 40, caliente: null },
];

/** Alias de los ids históricos del proyecto → id del Anexo 3 / Anexo 5. */
export const ALIAS_ARTEFACTO: Record<string, string> = {
  wc: "inodoro",
  lavamanos: "lavatorio",
  ducha: "bano_lluvia",
  tina: "bano_tina",
  lavadora: "lavadero",
};

export function idRIDAA(id: string): string {
  return ALIAS_ARTEFACTO[id] ?? id;
}

export function gastoInstalado(
  id: string,
  red: "fria" | "caliente" = "fria",
): number | null {
  const a = ANEXO_3_GASTO_INSTALADO.find((x) => x.id === idRIDAA(id));
  if (!a) return null;
  return red === "fria" ? a.fria : a.caliente;
}

// ─────────────────────────── Anexo N°4 — consumos máximos diarios ──────────
export interface ConsumoDiarioRIDAA {
  recinto: string;
  min: number;
  max?: number;
  unidad: string;
}

/** Valores REFERENCIALES (Art. 52 c.b.; la SISS puede modificarlos). */
export const ANEXO_4_CONSUMOS: ConsumoDiarioRIDAA[] = [
  { recinto: "Casa habitación", min: 150, max: 450, unidad: "L/hab/día" },
  { recinto: "Edificio de departamentos con arranque único (incl. lavado, riego, calefacción)", min: 450, unidad: "L/hab/día" },
  { recinto: "Edificio de departamentos con arranque independiente o remarcador (sólo uso doméstico)", min: 200, max: 300, unidad: "L/hab/día" },
  { recinto: "Establecimiento educacional externado", min: 50, unidad: "L/alumno/día" },
  { recinto: "Establecimiento educacional medio pupilo", min: 100, unidad: "L/alumno/día" },
  { recinto: "Establecimiento educacional internado", min: 200, unidad: "L/alumno/día" },
  { recinto: "Establecimiento hospitalario", min: 1300, max: 2000, unidad: "L/cama/día" },
  { recinto: "Local industrial", min: 150, unidad: "L/operario/turno" },
  { recinto: "Local comercial y oficinas", min: 150, unidad: "L/empleado/día (mín. 10 L/m²/día)" },
  { recinto: "Bares, restaurantes, fuentes de soda", min: 40, unidad: "L/m²/día" },
  { recinto: "Salas de espectáculos (sin aire acondicionado)", min: 25, unidad: "L/butaca/día" },
  { recinto: "Jardines y prados", min: 10, unidad: "L/m²/día" },
  { recinto: "Dispensarios, policlínicas y similares", min: 100, unidad: "L/m²/día" },
  { recinto: "Regimientos y cuarteles", min: 200, unidad: "L/hombre/día" },
  { recinto: "Hoteles y residenciales", min: 200, unidad: "L/cama/día" },
];

// ─────────────────────────── Medidores (Art. 52 c.b.) ──────────────────────
export interface MedidorRIDAA {
  diametroMm: number;
  /** C: consumo máximo diario, m³/día */
  cM3Dia: number;
  /** QMP máximo que admite, L/min */
  qmpMaxLmin: number;
}

/** Sólo hasta 38 mm; sobre eso rige la ficha del fabricante. */
export const TABLA_MEDIDORES: MedidorRIDAA[] = [
  { diametroMm: 13, cM3Dia: 3, qmpMaxLmin: 50 },
  { diametroMm: 19, cM3Dia: 5, qmpMaxLmin: 80 },
  { diametroMm: 25, cM3Dia: 7, qmpMaxLmin: 117 },
  { diametroMm: 38, cM3Dia: 20, qmpMaxLmin: 333 },
];

// ─────────────────────────── Anexo N°5 — UEH por artefacto ─────────────────
export type ClaseRIDAA = 1 | 2 | 3;

export interface UEHArtefactoRIDAA {
  id: string;
  nombre: string;
  /** clases a las que aplica la fila */
  clases: ClaseRIDAA[];
  diametroDescargaMm: number;
  ueh: number;
}

export const ANEXO_5_UEH: UEHArtefactoRIDAA[] = [
  { id: "inodoro", nombre: "Inodoro", clases: [1], diametroDescargaMm: 100, ueh: 3 },
  { id: "inodoro", nombre: "Inodoro", clases: [2], diametroDescargaMm: 100, ueh: 5 },
  { id: "inodoro", nombre: "Inodoro", clases: [3], diametroDescargaMm: 100, ueh: 6 },
  { id: "lavatorio", nombre: "Lavatorio", clases: [1], diametroDescargaMm: 38, ueh: 1 },
  { id: "lavatorio", nombre: "Lavatorio", clases: [2, 3], diametroDescargaMm: 38, ueh: 2 },
  { id: "bano_tina", nombre: "Baño tina", clases: [1], diametroDescargaMm: 50, ueh: 3 },
  { id: "bano_tina", nombre: "Baño tina", clases: [2, 3], diametroDescargaMm: 50, ueh: 4 },
  { id: "bano_lluvia", nombre: "Baño lluvia", clases: [1], diametroDescargaMm: 50, ueh: 2 },
  { id: "bano_lluvia_multiple_m", nombre: "Baño lluvia múltiple (por m)", clases: [2, 3], diametroDescargaMm: 50, ueh: 6 },
  { id: "bidet", nombre: "Bidet", clases: [1], diametroDescargaMm: 50, ueh: 1 },
  { id: "bidet", nombre: "Bidet", clases: [2, 3], diametroDescargaMm: 50, ueh: 2 },
  { id: "urinario", nombre: "Urinario", clases: [2, 3], diametroDescargaMm: 38, ueh: 1 },
  { id: "urinario_pedestal", nombre: "Urinario pedestal", clases: [2, 3], diametroDescargaMm: 75, ueh: 3 },
  { id: "urinario_perforado_m", nombre: "Urinario con tubería perforada (por m)", clases: [2, 3], diametroDescargaMm: 75, ueh: 5 },
  { id: "lavaplatos", nombre: "Lavaplatos con o sin lavavajillas", clases: [1, 2], diametroDescargaMm: 50, ueh: 3 },
  { id: "lavaplatos_restaurante", nombre: "Lavaplatos de restaurante", clases: [3], diametroDescargaMm: 75, ueh: 8 },
  { id: "lavacopas", nombre: "Lavacopas", clases: [1], diametroDescargaMm: 50, ueh: 3 },
  { id: "lavacopas", nombre: "Lavacopas", clases: [2, 3], diametroDescargaMm: 75, ueh: 6 },
  { id: "lavadero", nombre: "Lavadero con o sin lavadora", clases: [1], diametroDescargaMm: 50, ueh: 3 },
  { id: "lavadero", nombre: "Lavadero con máquinas lavadoras", clases: [2, 3], diametroDescargaMm: 75, ueh: 6 },
  { id: "pileta_botagua", nombre: "Pileta con botagua", clases: [1, 2, 3], diametroDescargaMm: 50, ueh: 3 },
];

export interface UEHResuelta {
  ueh: number;
  diametroDescargaMm: number;
  /** true si la clase pedida no figura para el artefacto y se usó la clase 1 */
  asumidaClase1: boolean;
}

/**
 * UEH y diámetro mínimo de descarga de un artefacto según su clase (Anexo 5).
 * Clase 1: viviendas, departamentos, privados de hoteles/oficinas.
 * Clase 2: servicios comunes de oficinas, fábricas, residenciales.
 * Clase 3: escuelas, hoteles, edificios públicos, teatros, aeropuertos,
 *          estadios, terminales, restaurantes.
 */
export function uehArtefacto(id: string, clase: ClaseRIDAA = 1): UEHResuelta | null {
  const rid = idRIDAA(id);
  const filas = ANEXO_5_UEH.filter((f) => f.id === rid);
  if (filas.length === 0) return null;
  const exacta = filas.find((f) => f.clases.includes(clase));
  if (exacta) {
    return { ueh: exacta.ueh, diametroDescargaMm: exacta.diametroDescargaMm, asumidaClase1: false };
  }
  const c1 = filas.find((f) => f.clases.includes(1)) ?? filas[0];
  return { ueh: c1.ueh, diametroDescargaMm: c1.diametroDescargaMm, asumidaClase1: true };
}

// ─────────────────────────── Anexo N°6-A — descargas verticales ────────────
export const ANEXO_6A_DOS_PISOS: Record<number, number> = {
  50: 18, 75: 48, 100: 240, 125: 540, 150: 960, 200: 2240, 250: 3000, 300: 4200,
};

/** Edificios de más de dos pisos: UEH por piso = a/n + b (n = nº de pisos) y tope total. */
export const ANEXO_6A_MAS_DOS_PISOS: Record<
  number,
  { porPisoFijo?: number; a?: number; b?: number; total: number }
> = {
  50: { porPisoFijo: 6, total: 24 },
  75: { a: 16, b: 8, total: 80 },
  100: { a: 120, b: 60, total: 600 },
  125: { a: 270, b: 135, total: 1500 },
  150: { a: 480, b: 240, total: 2800 },
  200: { a: 900, b: 450, total: 5400 },
  250: { a: 1350, b: 675, total: 8000 },
  300: { a: 2100, b: 1050, total: 14000 },
};

// ─────────────────────────── Anexo N°6-B — tuberías horizontales ───────────
export type TipoTuberiaHorizontal = "PRINCIPAL" | "SECUNDARIA";
export const PENDIENTES_TABLA = [1, 2, 3, 4] as const;

/** UEH máximas por [diámetro nominal][pendiente 1%,2%,3%,4%]. */
export const ANEXO_6B_PRINCIPALES: Record<number, [number, number, number, number]> = {
  75: [90, 125, 150, 180],
  100: [450, 630, 780, 900],
  125: [850, 1200, 1430, 1700],
  150: [1350, 1900, 2300, 2700],
  175: [2100, 2900, 3500, 4150],
  200: [2800, 3900, 4750, 5600],
  250: [4900, 6800, 8300, 9800],
  300: [8000, 11200, 13600, 16800],
};

/**
 * Ojo: la fila Ø50 de la tabla oficial dice 6 / 21 / 23 / 26, claramente fuera
 * de la progresión (1 → 2 → 3 → 3 en 32 mm y 36 → 42 en 75 mm); parece un error
 * de imprenta de la SISS. Se transcribe tal cual y se marca para que el motor
 * use el valor conservador (6) en toda la fila.
 */
export const ANEXO_6B_SECUNDARIAS: Record<number, [number, number, number, number]> = {
  32: [1, 2, 3, 3],
  38: [3, 5, 6, 7],
  50: [6, 21, 23, 26],
  75: [36, 42, 47, 50],
  100: [180, 216, 230, 250],
  125: [400, 480, 520, 560],
  150: [600, 790, 870, 940],
  175: [1130, 1350, 1470, 1580],
  200: [1600, 1920, 2080, 2240],
  250: [2700, 3240, 3520, 3780],
  300: [4200, 5000, 5500, 6000],
};
export const ANEXO_6B_FILAS_DUDOSAS = { secundaria50: true } as const;

// ─────────────────────────── Anexo N°7 — ventilación ───────────────────────
export const DIAMETROS_VENTILACION = [75, 100, 125, 150, 200, 250] as const;
export type DiametroVentilacion = (typeof DIAMETROS_VENTILACION)[number];

export interface FilaVentilacion {
  descargaMm: number;
  ueh: number;
  /** longitud máxima (m) por diámetro de ventilación; undefined = celda sin dato */
  largoMax: Partial<Record<DiametroVentilacion, number>>;
  /** fila cuyos valores impresos son incoherentes (no monótonos) en el original */
  dudosa?: boolean;
}

export const ANEXO_7_VENTILACION: FilaVentilacion[] = [
  { descargaMm: 75, ueh: 12, largoMax: { 75: 63 } },
  { descargaMm: 75, ueh: 18, largoMax: { 75: 63 } },
  { descargaMm: 75, ueh: 24, largoMax: { 75: 63 } },
  { descargaMm: 75, ueh: 36, largoMax: { 75: 63 } },
  { descargaMm: 75, ueh: 48, largoMax: { 75: 63 } },
  { descargaMm: 75, ueh: 72, largoMax: { 75: 63 } },

  { descargaMm: 100, ueh: 24, largoMax: { 75: 60, 100: 90 } },
  { descargaMm: 100, ueh: 48, largoMax: { 75: 35, 100: 90 } },
  { descargaMm: 100, ueh: 96, largoMax: { 75: 25, 100: 90 } },
  { descargaMm: 100, ueh: 144, largoMax: { 75: 21, 100: 90 } },
  { descargaMm: 100, ueh: 192, largoMax: { 75: 19, 100: 84 } },
  { descargaMm: 100, ueh: 264, largoMax: { 75: 17, 100: 74 } },
  { descargaMm: 100, ueh: 384, largoMax: { 75: 14, 100: 62 } },

  { descargaMm: 125, ueh: 72, largoMax: { 75: 20, 100: 75, 125: 117, 150: 132 } },
  { descargaMm: 125, ueh: 144, largoMax: { 75: 14, 100: 54, 125: 117, 150: 132 } },
  { descargaMm: 125, ueh: 288, largoMax: { 75: 10, 100: 37, 125: 117, 150: 132 } },
  { descargaMm: 125, ueh: 432, largoMax: { 75: 7, 100: 28, 125: 96, 150: 132 } },
  { descargaMm: 125, ueh: 720, largoMax: { 75: 5, 100: 21, 125: 68, 150: 132 } },
  { descargaMm: 125, ueh: 1020, largoMax: { 75: 4, 100: 17, 125: 54, 150: 132 } },

  { descargaMm: 150, ueh: 144, largoMax: { 75: 8, 100: 32, 125: 102, 150: 153, 200: 188 } },
  { descargaMm: 150, ueh: 288, largoMax: { 75: 4.5, 100: 21, 125: 66, 150: 153, 200: 188 } },
  { descargaMm: 150, ueh: 576, largoMax: { 75: 3, 100: 13, 125: 45, 150: 128, 200: 188 } },
  { descargaMm: 150, ueh: 864, largoMax: { 75: 2, 100: 10, 125: 37, 150: 96, 200: 188 } },
  { descargaMm: 150, ueh: 1296, largoMax: { 75: 1.3, 100: 7.5, 125: 27, 150: 72, 200: 188 } },
  { descargaMm: 150, ueh: 2070, largoMax: { 75: 1.4, 100: 6.2, 125: 22, 150: 56, 200: 188 } },

  { descargaMm: 175, ueh: 232, largoMax: { 75: 4, 100: 22, 125: 72.5, 150: 136, 200: 206 } },
  { descargaMm: 175, ueh: 464, largoMax: { 75: 2.25, 100: 15, 125: 46, 150: 115, 200: 206 } },
  { descargaMm: 175, ueh: 768, largoMax: { 75: 1.5, 100: 9.8, 125: 31.5, 150: 92, 200: 206 } },
  { descargaMm: 175, ueh: 1232, largoMax: { 75: 1, 100: 7.4, 125: 24.5, 150: 66, 200: 173 } },
  // Las dos filas siguientes salen no monótonas en el original impreso
  // (p. ej. 1 → 5,5 en la columna de 75 mm): se excluyen del cálculo.
  { descargaMm: 175, ueh: 1898, largoMax: {}, dudosa: true },
  { descargaMm: 175, ueh: 3115, largoMax: {}, dudosa: true },

  { descargaMm: 200, ueh: 320, largoMax: { 75: 12, 100: 43, 125: 120, 150: 225, 200: 270 } },
  { descargaMm: 200, ueh: 640, largoMax: { 75: 9, 100: 26, 125: 78, 150: 225, 200: 270 } },
  { descargaMm: 200, ueh: 960, largoMax: { 75: 6.6, 100: 18, 125: 57, 150: 225, 200: 270 } },
  { descargaMm: 200, ueh: 1600, largoMax: { 75: 4.8, 100: 12, 125: 36, 150: 157, 200: 270 } },
  { descargaMm: 200, ueh: 2500, largoMax: { 75: 3.6, 100: 8.4, 125: 27, 150: 110, 200: 270 } },
  { descargaMm: 200, ueh: 4160, largoMax: { 75: 2.1, 100: 6.6, 125: 18, 150: 75, 200: 250 } },
  { descargaMm: 200, ueh: 5400, largoMax: { 75: 1.5, 100: 5, 125: 15, 150: 63, 200: 210 } },
];

// ─────────────────────────── Anexo N°10-B — aguas lluvias ──────────────────
export type ZonaLluvia = "I" | "II";
/**
 * Anexo N°10-B — factor por tipo de superficie con que se entra al gráfico de
 * tuberías de aguas lluvias (superficie total × factor = superficie equivalente
 * en m²). Zona I: Arica–Maule; Zona II: Maule al sur.
 *
 * OJO: el factor de techos y pavimentos en Zona II es 1,30 y es CORRECTO (está
 * así en el anexo oficial: «TECHOS O PATIOS EMBALDOSADOS O DE CONCRETO 0,9 /
 * 1,30»). No es un coeficiente de escurrimiento ≤ 1: no lo «corrijas».
 * Ejemplo impreso en el anexo: 1.000 m² de jardín + 200 m² de techo →
 * Zona I: 1000·0,2 + 200·0,9 = 380 m²; Zona II: 1000·0,3 + 200·1,30 = 560 m².
 */
export const FACTOR_SUPERFICIE_ANEXO_10B: Record<string, Record<ZonaLluvia, number>> = {
  techos_pavimento: { I: 0.9, II: 1.3 },
  terreno_natural: { I: 0.3, II: 0.45 },
  jardines_arboledas: { I: 0.2, II: 0.3 },
};
