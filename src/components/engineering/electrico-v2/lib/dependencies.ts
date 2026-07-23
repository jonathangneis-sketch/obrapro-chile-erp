import { PhaseId } from './store';

// Grafo de dependencias como objeto
// Indica qué fases deben estar completas (validas) para desbloquear la llave (fase destino)
export const PHASE_DEPENDENCIES: Record<PhaseId, PhaseId[]> = {
  0: [],           // Portada no tiene dependencias
  1: [0],          // Parámetros requiere Portada
  2: [1],          // Iluminación requiere Parámetros
  3: [1],          // Tablero requiere Parámetros
  4: [3],          // Cálculo por circuito requiere Tablero
  5: [3],          // Alimentador requiere Tablero
  6: [4, 5],       // Verif ΔV requiere Cálculo por circuito y Alimentador
  7: [4],          // IP & BPC requiere Cálculo por circuito
  8: [3, 4, 5, 6, 7], // Unifilar requiere Tablero, Cálculo, Alimentador, ΔV, y BPC
  9: [0, 1, 2, 3, 4, 5, 6, 7, 8], // Exportar requiere todas las anteriores
};

export function canAccessPhase(targetPhase: PhaseId, completedPhases: PhaseId[]): boolean {
  const requirements = PHASE_DEPENDENCIES[targetPhase];
  return requirements.every(req => completedPhases.includes(req));
}
