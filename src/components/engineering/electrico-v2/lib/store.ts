import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { RICCircuitInput, TipoEdificio, RICType, AlimentadorInput, BPCInput, BPCConductor } from '@/lib/engines/electric';

export type PhaseId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface CircuitRow extends RICCircuitInput {
  _lid: string;
}

export interface CaidaInput {
  seccionMm2: number;
  corrienteA: number;
  longitudM: number;
  fases: 1 | 3;
  voltaje: 220 | 380;
}

export interface IluminacionInput {
  tipoRecinto: string;
  largo: number;
  ancho: number;
  alturaUtil: number;
  flujoPorArtefactoLm: number;
  factorUtilizacion: number;
  factorMantenimiento: number;
}

export interface PortadaInput {
  propietario: string;
  profesional: string;
  rutProfesional: string;
  tipoInstalacion: string;
}

export interface ElectricoState {
  currentPhase: PhaseId;
  portada: PortadaInput;
  nombreTablero: string;
  fasesTablero: 1 | 3;
  circuitos: CircuitRow[];
  caida: CaidaInput;
  iluminacion: IluminacionInput;
  alimentador: AlimentadorInput;
  bpc: BPCInput;
  ipDust: number;
  ipWater: number;

  // Actions
  setCurrentPhase: (phase: PhaseId) => void;
  updatePortada: (data: Partial<PortadaInput>) => void;
  updateTablero: (nombre: string, fases: 1 | 3) => void;
  setCircuitos: (circuitos: CircuitRow[] | ((prev: CircuitRow[]) => CircuitRow[])) => void;
  updateIluminacion: (data: Partial<IluminacionInput>) => void;
  updateAlimentador: (data: Partial<AlimentadorInput>) => void;
  updateCaida: (data: Partial<CaidaInput>) => void;
  updateBpc: (data: Partial<BPCInput>) => void;
  updateIp: (dust: number, water: number) => void;
}

export const useElectricoStore = create<ElectricoState>()(
  persist(
    (set) => ({
      currentPhase: 0,
      portada: {
        propietario: '',
        profesional: '',
        rutProfesional: '',
        tipoInstalacion: 'Ampliación',
      },
      nombreTablero: 'Tablero Distribución Principal',
      fasesTablero: 1,
      circuitos: [],
      caida: {
        seccionMm2: 2.5,
        corrienteA: 10,
        longitudM: 20,
        fases: 1,
        voltaje: 220,
      },
      alimentador: {
        tipoEdificio: 'VIVIENDA' as TipoEdificio,
        potenciaTotalW: 0,
        longitudM: 20,
        fases: 1,
        temperaturaAmbC: 25,
        numCondDucto: 2,
      },
      bpc: {
        anchoBandejaMm: 150,
        altoBandejaMm: 50,
        conductores: [] as BPCConductor[],
      },
      ipDust: 4,
      ipWater: 4,
      iluminacion: {
        tipoRecinto: 'Oficinas / Salas trabajo',
        largo: 8,
        ancho: 6,
        alturaUtil: 2.2,
        flujoPorArtefactoLm: 3200,
        factorUtilizacion: 0.65,
        factorMantenimiento: 0.8,
      },

      setCurrentPhase: (phase) => set({ currentPhase: phase }),
      updatePortada: (data) => set((s) => ({ portada: { ...s.portada, ...data } })),
      updateTablero: (nombre, fases) => set({ nombreTablero: nombre, fasesTablero: fases }),
      setCircuitos: (updater) =>
        set((s) => ({
          circuitos: typeof updater === 'function' ? updater(s.circuitos) : updater,
        })),
      updateIluminacion: (data) => set((s) => ({ iluminacion: { ...s.iluminacion, ...data } })),
      updateAlimentador: (data) => set((s) => ({ alimentador: { ...s.alimentador, ...data } })),
      updateCaida: (data) => set((s) => ({ caida: { ...s.caida, ...data } })),
      updateBpc: (data) => set((s) => ({ bpc: { ...s.bpc, ...data } })),
      updateIp: (dust, water) => set({ ipDust: dust, ipWater: water }),
    }),
    {
      name: 'electrico-wizard-storage',
      version: 1,
    }
  )
);
