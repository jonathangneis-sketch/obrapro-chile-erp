import { create } from "zustand";

// ── Tipos Base ─────────────────────────────────────────────────────────────
export type EstadoAsistencia = "presente" | "ausente" | "licencia";
/**
 * View-model de asistencia del parte diario. NO es la entidad Trabajador
 * de dominio (@/types/rrhh) — se deriva de ella en page.tsx
 * (nombre = `${nombres} ${apellidos}`, cargo = cargoId).
 */
export interface TrabajadorParteDiario {
  id: string;
  nombre: string;
  cargo: string;
  rut: string;
  estado: EstadoAsistencia;
}

export interface PartidaAvance {
  id: string;
  nombre: string;
  unidad: string;
  cantidadTotal: number;
  cantidadAcumulada: number;
  cantidadHoy: number;
  especialidad: string;
}

export type CondicionClima =
  | "despejado"
  | "parcialmente_nublado"
  | "nublado"
  | "lluvia_leve"
  | "lluvia_fuerte"
  | "viento_fuerte"
  | "tormenta"
  | "neblina";
export interface FotoReporte {
  id: string;
  nombre: string;
  preview: string;
  tamanio: number;
  file?: File;
}
export interface NovedadItem {
  id: string;
  texto: string;
  tipo: "info" | "alerta" | "incidente";
  hora: string;
}

// ── Store Zustand ─────────────────────────────────────────────────────────
interface ParteDiarioStore {
  trabajadores: TrabajadorParteDiario[];
  partidas: PartidaAvance[];

  // Hidratación desde Firestore
  hidratarTrabajadores: (trabajadores: TrabajadorParteDiario[]) => void;
  hidratarPartidas: (partidas: PartidaAvance[]) => void;
  setTrabajadores: (trabajadores: TrabajadorParteDiario[]) => void;
  setEstadoTrabajador: (id: string, estado: EstadoAsistencia) => void;
  marcarTodosPresente: () => void;

  setCantidadHoy: (id: string, cantidad: number) => void;

  climaSeleccionado: CondicionClima | null;
  setClima: (clima: CondicionClima | null) => void;

  fotos: FotoReporte[];
  agregarFoto: (foto: FotoReporte) => void;
  eliminarFoto: (id: string) => void;

  novedades: NovedadItem[];
  agregarNovedad: (novedad: NovedadItem) => void;
  eliminarNovedad: (id: string) => void;

  reset: () => void;
}

export const useParteDiarioStore = create<ParteDiarioStore>((set) => ({
  // Estado Inicial
  trabajadores: [],
  partidas: [],

  // Hidratación
  hidratarTrabajadores: (t) => set({ trabajadores: t }),
  hidratarPartidas: (p) => set({ partidas: p }),

  // Asistencia
  setTrabajadores: (t) => set({ trabajadores: t }),
  setEstadoTrabajador: (id, estado) =>
    set((state) => ({
      trabajadores: state.trabajadores.map((t) =>
        t.id === id ? { ...t, estado } : t,
      ),
    })),
  marcarTodosPresente: () =>
    set((state) => ({
      trabajadores: state.trabajadores.map((t) => ({
        ...t,
        estado: "presente",
      })),
    })),

  // Avance
  setCantidadHoy: (id, cantidad) =>
    set((state) => ({
      partidas: state.partidas.map((p) =>
        p.id === id ? { ...p, cantidadHoy: Math.max(0, cantidad) } : p,
      ),
    })),

  // Clima & Fotos
  climaSeleccionado: null,
  setClima: (clima) => set({ climaSeleccionado: clima }),
  fotos: [],
  agregarFoto: (foto) => set((state) => ({ fotos: [...state.fotos, foto] })),
  eliminarFoto: (id) =>
    set((state) => ({ fotos: state.fotos.filter((f) => f.id !== id) })),
  novedades: [],
  agregarNovedad: (novedad) =>
    set((state) => ({ novedades: [novedad, ...state.novedades] })),
  eliminarNovedad: (id) =>
    set((state) => ({ novedades: state.novedades.filter((n) => n.id !== id) })),

  // Utilidad
  reset: () =>
    set({
      trabajadores: [],
      partidas: [],
      climaSeleccionado: null,
      fotos: [],
      novedades: [],
    }),
}));
