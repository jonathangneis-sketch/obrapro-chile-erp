/**
 * APU FINANCIAL DATA - NCh 1156 & NCh 353
 * Centralizes the hierarchy structure and calculation factors for construction budgets.
 */

// 1. ESTRUCTURA NCh 1156: Jerarquía de Capítulos
export const CAPITULOS_NCH1156 = [
  { id: "0", nombre: "Obras Previas" },
  { id: "1", nombre: "Obra Gruesa" },
  { id: "2", nombre: "Terminaciones" },
  { id: "3", nombre: "Instalaciones" },
  { id: "4", nombre: "Obras Complementarias" },
];

export function getCapituloNombre(codigo: string): string {
  const capId = codigo.split(".")[0];
  const cap = CAPITULOS_NCH1156.find(c => c.id === capId);
  return cap ? `${cap.id}. ${cap.nombre}` : "Desconocido";
}

// 2. FACTORES NCh 353: Mermas, Esponjamiento, Leyes Sociales
export const FACTORES_NCH353 = {
  mermaMin: 0.05, // 5%
  mermaMax: 0.10, // 10%
  esponjamientoTierra: 1.20, // 20% aumento volumen por excavación
  leyesSocialesMinimo: 0.20, // 20% mínimo para mano de obra
};

export const UNIDADES_MEDIDA = [
  "Gl", "m", "m2", "m3", "kg", "ton", "un", "litro", "hora", "dia", "mes"
];
