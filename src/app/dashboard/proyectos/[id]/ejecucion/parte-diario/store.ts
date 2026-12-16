import { create } from "zustand";
import {
  OPERATIVO_VACIO,
  type DatosOperativosRdo,
} from "@/lib/domain/obra/parteDiario";

// ── Tipos Base ─────────────────────────────────────────────────────────────
export type EstadoAsistencia =
  "sin_registro" | "presente" | "ausente" | "licencia";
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
  path?: string;
  ancho?: number | null;
  alto?: number | null;
  tomadaEn?: string;
  ruta?: string;
  leyenda?: string;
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
  hidratarParte: (parte: {
    trabajadores: TrabajadorParteDiario[];
    partidas: PartidaAvance[];
    clima: CondicionClima | null;
    fotos: FotoReporte[];
    novedades: NovedadItem[];
    operativo?: DatosOperativosRdo;
  }) => void;
  operativo: DatosOperativosRdo;
  hidratarOperativo: (datos?: DatosOperativosRdo) => void;
  actualizarOperativo: (campo: keyof DatosOperativosRdo, valor: string) => void;
  setTrabajadores: (trabajadores: TrabajadorParteDiario[]) => void;
  setEstadoTrabajador: (id: string, estado: EstadoAsistencia) => void;
  marcarTodosPresente: () => void;

  setCantidadHoy: (id: string, cantidad: number) => void;

  climaSeleccionado: CondicionClima | null;
  setClima: (clima: CondicionClima | null) => void;

  fotos: FotoReporte[];
  agregarFoto: (foto: FotoReporte) => void;
  eliminarFoto: (id: string) => void;
  /**
   * Marca una foto como ya subida a Storage: guarda su ruta y suelta el
   * archivo. Así el siguiente «Guardar borrador» la referencia en vez de
   * subirla otra vez (Storage no permite sobrescribir).
   */
  marcarFotoSubida: (
    id: string,
    subida: {
      ruta: string;
      bytes?: number;
      ancho?: number | null;
      alto?: number | null;
      tomadaEn?: string;
      leyenda?: string;
    },
  ) => void;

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
  hidratarParte: (parte) =>
    set({
      trabajadores: parte.trabajadores,
      partidas: parte.partidas,
      climaSeleccionado: parte.clima,
      fotos: parte.fotos,
      novedades: parte.novedades,
      operativo: parte.operativo ?? OPERATIVO_VACIO,
    }),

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
        estado: "sin_registro",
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
  marcarFotoSubida: (id, subida) =>
    set((state) => ({
      fotos: state.fotos.map((f) =>
        f.id === id
          ? {
              ...f,
              file: undefined,
              ruta: subida.ruta,
              tamanio: subida.bytes ?? f.tamanio,
              ancho: subida.ancho ?? f.ancho,
              alto: subida.alto ?? f.alto,
              tomadaEn: subida.tomadaEn ?? f.tomadaEn,
              leyenda: subida.leyenda ?? f.leyenda,
            }
          : f,
      ),
    })),
  novedades: [],
  operativo: OPERATIVO_VACIO,
  hidratarOperativo: (datos) => set({ operativo: datos ?? OPERATIVO_VACIO }),
  actualizarOperativo: (campo, valor) =>
    set((state) => ({ operativo: { ...state.operativo, [campo]: valor } })),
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
      operativo: OPERATIVO_VACIO,
    }),
}));
