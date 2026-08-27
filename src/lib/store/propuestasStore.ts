import { create } from 'zustand';
import { PropuestaComercial } from '@/lib/domain/crm/models';

interface PropuestasState {
  propuestas: PropuestaComercial[];
  selectedPropuesta: PropuestaComercial | null;
  filtros: { estado: string; cliente: string };
  
  // Acciones
  setPropuestas: (propuestas: PropuestaComercial[]) => void;
  setSelectedPropuesta: (propuesta: PropuestaComercial | null) => void;
  setFiltros: (filtros: Partial<PropuestasState['filtros']>) => void;
  addPropuesta: (propuesta: PropuestaComercial) => void;
  updatePropuesta: (id: string, propuesta: Partial<PropuestaComercial>) => void;
}

export const usePropuestasStore = create<PropuestasState>((set) => ({
  propuestas: [],
  selectedPropuesta: null,
  filtros: { estado: 'TODOS', cliente: '' },
  
  setPropuestas: (propuestas) => set({ propuestas }),
  setSelectedPropuesta: (selectedPropuesta) => set({ selectedPropuesta }),
  setFiltros: (filtros) => set((state) => ({ filtros: { ...state.filtros, ...filtros } })),
  
  addPropuesta: (propuesta) => 
    set((state) => ({ propuestas: [propuesta, ...state.propuestas] })),
    
  updatePropuesta: (id, propuestaActualizada) =>
    set((state) => ({
      propuestas: state.propuestas.map(p => 
        p.id === id ? { ...p, ...propuestaActualizada } : p
      ),
      selectedPropuesta: state.selectedPropuesta?.id === id 
        ? { ...state.selectedPropuesta, ...propuestaActualizada }
        : state.selectedPropuesta
    }))
}));
