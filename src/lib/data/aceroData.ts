export interface PerfilAcero {
  designacion: string;
  pesoLinealKgM: number;
  fuente: string;
}

/**
 * Catálogo de perfiles de acero estructural comunes en Chile.
 * Fuentes: 
 * - IPE/HEB: Norma EN 10025 (estándar universal).
 * - CINTAC: Valores referenciales comerciales. Si un perfil no está aquí, 
 *   se debe usar el cálculo geométrico (desarrollo × espesor × 7850 kg/m³).
 */
export const CATALOGO_PERFILES_ACERO: Record<string, PerfilAcero> = {
  // Perfiles IPE (EN 10025)
  "IPE 100": { designacion: "IPE 100", pesoLinealKgM: 8.10, fuente: "EN 10025" },
  "IPE 120": { designacion: "IPE 120", pesoLinealKgM: 10.40, fuente: "EN 10025" },
  "IPE 140": { designacion: "IPE 140", pesoLinealKgM: 12.90, fuente: "EN 10025" },
  "IPE 160": { designacion: "IPE 160", pesoLinealKgM: 15.80, fuente: "EN 10025" },
  "IPE 200": { designacion: "IPE 200", pesoLinealKgM: 22.40, fuente: "EN 10025" },
  "IPE 300": { designacion: "IPE 300", pesoLinealKgM: 42.20, fuente: "EN 10025" },
  
  // Perfiles HEB (EN 10025)
  "HEB 100": { designacion: "HEB 100", pesoLinealKgM: 20.40, fuente: "EN 10025" },
  "HEB 120": { designacion: "HEB 120", pesoLinealKgM: 26.70, fuente: "EN 10025" },
  "HEB 140": { designacion: "HEB 140", pesoLinealKgM: 33.70, fuente: "EN 10025" },
  "HEB 200": { designacion: "HEB 200", pesoLinealKgM: 61.30, fuente: "EN 10025" },

  // Perfiles tubulares / conformados (CINTAC referencial)
  "Perfil C 100x50x2": { designacion: "Perfil C 100x50x2", pesoLinealKgM: 3.14, fuente: "CINTAC Ref." },
  "Perfil C 150x50x3": { designacion: "Perfil C 150x50x3", pesoLinealKgM: 5.89, fuente: "CINTAC Ref." },
  "Cajon 100x100x3": { designacion: "Cajón 100x100x3", pesoLinealKgM: 9.42, fuente: "CINTAC Ref." },
};
