/**
 * APU FINANCIAL DATA - NCh 1156 & NCh 353
 * Centralizes the hierarchy structure and calculation factors for construction budgets.
 */

// 1. ESTRUCTURA de capítulos con subcapítulos (convención ObraPro).
// OJO: la NCh 1156 (Of.1999) solo ordena y designa partidas en las especificaciones;
// la jerarquía de abajo no está verificada contra ella ni contra MINVU/MOP.
export interface SubcapituloNCh {
  id: string; // Ej: "1.3"
  nombre: string; // Ej: "Hormigones Estructurales"
}

export interface CapituloNCh {
  id: string;
  nombre: string;
  subcapitulos: SubcapituloNCh[];
}

export const CAPITULOS_NCH1156: CapituloNCh[] = [
  {
    id: "0",
    nombre: "Obras Previas",
    subcapitulos: [
      { id: "0.1", nombre: "Instalación de Faenas" },
      { id: "0.2", nombre: "Movimiento de Tierras" },
      { id: "0.3", nombre: "Demoliciones y Retiros" },
    ],
  },
  {
    id: "1",
    nombre: "Obra Gruesa",
    subcapitulos: [
      { id: "1.1", nombre: "Emplantillado y Fundaciones" },
      { id: "1.2", nombre: "Enfierraduras" },
      { id: "1.3", nombre: "Hormigones Estructurales" },
      { id: "1.4", nombre: "Albañilería" },
      { id: "1.5", nombre: "Estructura Liviana (Metalcon/Steel Frame)" },
      { id: "1.6", nombre: "Techumbre y Cubierta" },
      { id: "1.7", nombre: "Socalzados y Obras Especiales" },
    ],
  },
  {
    id: "2",
    nombre: "Terminaciones",
    subcapitulos: [
      { id: "2.1", nombre: "Tabiquería Interior" },
      { id: "2.2", nombre: "Revestimientos de Piso" },
      { id: "2.3", nombre: "Revestimientos de Muro y Pinturas" },
      { id: "2.4", nombre: "Cielos" },
      { id: "2.5", nombre: "Carpintería y Metalería" },
      { id: "2.6", nombre: "Artefactos y Accesorios" },
    ],
  },
  {
    id: "3",
    nombre: "Instalaciones",
    subcapitulos: [
      { id: "3.1", nombre: "Instalaciones Eléctricas" },
      { id: "3.2", nombre: "Instalaciones Sanitarias AP/AC" },
      { id: "3.3", nombre: "Instalaciones Alcantarillado" },
      { id: "3.4", nombre: "Instalaciones Gas" },
      { id: "3.5", nombre: "Climatización y Ventilación" },
      { id: "3.6", nombre: "Telecomunicaciones y Redes" },
    ],
  },
  {
    id: "4",
    nombre: "Obras Complementarias",
    subcapitulos: [
      { id: "4.1", nombre: "Pavimentos Exteriores" },
      { id: "4.2", nombre: "Jardín y Paisajismo" },
      { id: "4.3", nombre: "Cercos y Muros Perimetrales" },
      { id: "4.4", nombre: "Estacionamientos y Vialidad Menor" },
    ],
  },
];

/** Capítulo NCh 1156 de las instalaciones y subcapítulo de las eléctricas. */
export const CAPITULO_INSTALACIONES = "3";
export const SUBCAPITULO_INSTALACIONES_ELECTRICAS = "3.1";

/** Nombre de un capítulo NCh 1156 por su id ("3" → "Instalaciones"), o undefined. */
export function nombreCapituloNCh(capId: string): string | undefined {
  return CAPITULOS_NCH1156.find((c) => c.id === capId)?.nombre;
}

/**
 * Siguiente código correlativo directamente bajo `prefijo` ("3" → "3.N",
 * "3.1" → "3.1.N"). Usa el mayor número existente + 1, no la cantidad de
 * partidas: si se borró "1.2" y quedan "1.1" y "1.3", el siguiente es "1.4"
 * y no "1.3" (que pisaría una partida). Ignora sub-niveles y códigos no
 * numéricos (p. ej. "3.A1F2" de integraciones antiguas).
 */
export function siguienteCodigoEnPrefijo(
  prefijo: string,
  codigos: readonly string[],
): string {
  const base = `${prefijo}.`;
  let max = 0;
  for (const c of codigos) {
    if (!c.startsWith(base)) continue;
    const resto = c.slice(base.length);
    if (!/^\d+$/.test(resto)) continue;
    max = Math.max(max, Number(resto));
  }
  return `${prefijo}.${max + 1}`;
}

export function getCapituloNombre(codigo: string): string {
  const capId = codigo.split(".")[0];
  const cap = CAPITULOS_NCH1156.find((c) => c.id === capId);
  return cap ? `${cap.id}. ${cap.nombre}` : "Desconocido";
}

/** Retorna el nombre del subcapítulo para un código de 2 niveles. */
export function getSubcapituloNombre(codigo: string): string {
  const parts = codigo.split(".");
  if (parts.length < 2) return "";
  const capId = parts[0];
  const subId = `${parts[0]}.${parts[1]}`;
  const cap = CAPITULOS_NCH1156.find((c) => c.id === capId);
  const sub = cap?.subcapitulos.find((s) => s.id === subId);
  return sub ? sub.nombre : "";
}

// 2. FACTORES NCh 353: Mermas, Esponjamiento
//    Leyes Sociales → ver LEYES_SOCIALES en apuEngine.ts (fuente única)
export const FACTORES_NCH353 = {
  mermaMin: 0.05, // 5%  — NCh 353 Art. 3 mínimo
  mermaMax: 0.1, // 10% — NCh 353 Art. 3 máximo referencial
  esponjamientoTierra: 1.2, // 20% aumento volumen por excavación — NCh 353 Art. 4
  // leyesSocialesMinimo ELIMINADO: el valor correcto (0.65) está en apuEngine.ts.
  //    El 0.20 era académico y generaba presupuestos subvalorados.
};

export const UNIDADES_MEDIDA = [
  "Gl",
  "m",
  "m2",
  "m3",
  "kg",
  "ton",
  "un",
  "litro",
  "hora",
  "dia",
  "mes",
];
