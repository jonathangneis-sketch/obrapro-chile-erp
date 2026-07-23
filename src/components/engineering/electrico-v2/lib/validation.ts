import { ElectricoState, PhaseId } from './store';

export function validatePhase(state: ElectricoState, phaseId: PhaseId): boolean {
  switch (phaseId) {
    case 0:
      // Portada
      return (
        state.portada.propietario.trim().length > 0 &&
        state.portada.profesional.trim().length > 0 &&
        state.portada.rutProfesional.trim().length > 0
      );
    case 1:
      // Parámetros
      return state.nombreTablero.trim().length > 0;
    case 2:
      // Iluminación
      return state.iluminacion.largo > 0 && state.iluminacion.ancho > 0;
    case 3:
      // Tablero
      return state.circuitos.length > 0;
    case 4:
      // Cálculo (Drilldown de circuitos)
      // En una implementación real verificaríamos que cada circuito es válido (todos tengan un disyuntor, ducto, etc)
      return state.circuitos.length > 0;
    case 5:
      // Alimentador
      return state.alimentador.potenciaTotalW > 0 && state.alimentador.longitudM > 0;
    case 6:
      // Verif ΔV
      // Se da por válida si llegamos hasta aquí, la validación real de negocio la muestra la UI
      return true;
    case 7:
      // IP & BPC
      return true;
    case 8:
      // Unifilar
      return state.circuitos.length > 0;
    case 9:
      return true;
    default:
      return false;
  }
}

// Una fase es accesible si todas las fases anteriores están completas
// (wizard secuencial). La fase 0 siempre es accesible.
export function canAccessPhase(
  phaseId: PhaseId,
  completedPhases: PhaseId[],
): boolean {
  if (phaseId <= 0) return true;
  for (let i = 0; i < phaseId; i++) {
    if (!completedPhases.includes(i as PhaseId)) return false;
  }
  return true;
}

// Retorna todas las fases que actualmente son válidas dadas el estado
export function getCompletedPhases(state: ElectricoState): PhaseId[] {
  const completed: PhaseId[] = [];
  for (let i = 0; i <= 9; i++) {
    if (validatePhase(state, i as PhaseId)) {
      completed.push(i as PhaseId);
    }
  }
  return completed;
}
