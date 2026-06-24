/**
 * APU FINANCIAL DATA - NCh 1156 & NCh 353
 * Centralizes the hierarchy structure and calculation factors for construction budgets.
 */

// 1. ESTRUCTURA NCh 1156: Jerarquía de Capítulos con Subcapítulos
// Fuente: NCh 1156 Of.2022 + estructura MINVU/MOP estándar para presupuestos públicos
export interface SubcapituloNCh {
  id: string;     // Ej: "1.3"
  nombre: string; // Ej: "Hormigones Estructurales"
}

export interface CapituloNCh {
  id: string;
  nombre: string;
  subcapitulos: SubcapituloNCh[];
}

export const CAPITULOS_NCH1156: CapituloNCh[] = [
  {
    id: "0", nombre: "Obras Previas",
    subcapitulos: [
      { id: "0.1", nombre: "Instalación de Faenas" },
      { id: "0.2", nombre: "Movimiento de Tierras" },
      { id: "0.3", nombre: "Demoliciones y Retiros" },
    ],
  },
  {
    id: "1", nombre: "Obra Gruesa",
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
    id: "2", nombre: "Ter