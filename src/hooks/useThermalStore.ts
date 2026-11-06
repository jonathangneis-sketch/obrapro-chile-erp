"use client";

/**
 * Zustand store — Calculador Térmico NCh 853 / Res. 1636 / PDA
 */

import { create } from "zustand";
import { v4 as uuid } from "uuid";
import type {
  ZonaTermicaLetra,
  TipoElemento,
  TipoSolucion,
  OrientacionFachada,
  ElementoTermico,
  CapaHomogenea,
  SeccionHeterogenea,
  ThermalNetworkResult,
} from "@/lib/domain/thermal/types";
import {
  auditThermalNetwork,
  getZonaFromComuna,
} from "@/lib/domain/thermal/validators";

// ── Elementos por defecto (vivienda tipo Santiago) ───────────────────────────

function makeId() {
  return uuid();
}

const ELEMENTOS_INICIALES: ElementoTermico[] = [
  {
    id: makeId(),
    nombre: "Muro Exterior — Hormigón + Lana de Roca + Yeso",
    tipo: "MURO",
    solucion: "HOMOGENEA",
    superficieM2: 40,
    orientacion: "NORTE",
    capas: [
      {
        id: makeId(),
        nombre: "Estuco Exterior",
        espesormM: 0.015,
        lambdaWmK: 0.7,
      },
      {
        id: makeId(),
        nombre: "Hormigón Armado",
        espesormM: 0.15,
        lambdaWmK: 1.63,
      },
      {
        id: makeId(),
        nombre: "Lana de Roca 50mm",
        espesormM: 0.05,
        lambdaWmK: 0.038,
      },
      {
        id: makeId(),
        nombre: "Placa Yeso Cartón",
        espesormM: 0.013,
        lambdaWmK: 0.17,
      },
    ],
  },
  {
    id: makeId(),
    nombre: "Techo — Losa HA + Lana de Vidrio + PYC",
    tipo: "TECHO",
    solucion: "HOMOGENEA",
    superficieM2: 60,
    capas: [
      {
        id: makeId(),
        nombre: "Hormigón Armado Losa",
        espesormM: 0.15,
        lambdaWmK: 1.63,
      },
      {
        id: makeId(),
        nombre: "Lana de Vidrio 80mm",
        espesormM: 0.08,
        lambdaWmK: 0.04,
      },
      {
        id: makeId(),
        nombre: "Placa Yeso Cartón",
        espesormM: 0.013,
        lambdaWmK: 0.17,
      },
    ],
  },
  {
    id: makeId(),
    nombre: "Piso Ventilado — Entramado Madera + EPS",
    tipo: "PISO",
    solucion: "HOMOGENEA",
    superficieM2: 60,
    capas: [
      {
        id: makeId(),
        nombre: "Madera Pino Radiata (piso)",
        espesormM: 0.022,
        lambdaWmK: 0.12,
      },
      { id: makeId(), nombre: "EPS 60mm", espesormM: 0.06, lambdaWmK: 0.038 },
    ],
  },
  {
    id: makeId(),
    nombre: "Ventana Norte — DVH 4/12/4",
    tipo: "VENTANA",
    solucion: "HOMOGENEA",
    superficieM2: 8,
    orientacion: "NORTE",
    uVentanaDirectaWm2K: 2.7,
  },
];

// ── Interfaz del store ────────────────────────────────────────────────────────

interface ThermalStore {
  // ── Inputs ─────────────────────────────────────────────────────────────────
  comuna: string;
  zonaTermica: ZonaTermicaLetra;
  /** true si la comuna elegida no está en el catálogo y la zona es manual. */
  zonaSinCatalogo: boolean;
  isPDA: boolean;
  elementos: ElementoTermico[];

  // ── Resultado ───────────────────────────────────────────────────────────────
  resultado: ThermalNetworkResult | null;

  // ── Acciones — configuración ─────────────────────────────────────────────
  setComuna: (c: string) => void;
  setZonaManual: (z: ZonaTermicaLetra) => void;
  setIsPDA: (v: boolean) => void;

  // ── Acciones — elementos ─────────────────────────────────────────────────
  addElemento: (tipo: TipoElemento, solucion: TipoSolucion) => void;
  removeElemento: (id: string) => void;
  updateElemento: (
    id: string,
    patch: Partial<Omit<ElementoTermico, "id">>,
  ) => void;

  // ── Acciones — capas (homogéneo) ─────────────────────────────────────────
  addCapa: (elementoId: string) => void;
  removeCapa: (elementoId: string, capaId: string) => void;
  updateCapa: (
    elementoId: string,
    capaId: string,
    patch: Partial<CapaHomogenea>,
  ) => void;
  moveCapa: (
    elementoId: string,
    capaId: string,
    direction: "UP" | "DOWN",
  ) => void;

  // ── Acciones — secciones (heterogéneo) ──────────────────────────────────
  addSeccion: (elementoId: string) => void;
  removeSeccion: (elementoId: string, seccionId: string) => void;
  updateSeccion: (
    elementoId: string,
    seccionId: string,
    patch: Partial<SeccionHeterogenea>,
  ) => void;

  // ── Calcular ─────────────────────────────────────────────────────────────
  calcular: () => void;
  reset: () => void;
}

// ── Función que recalcula el resultado ────────────────────────────────────────

function recalcular(
  elementos: ElementoTermico[],
  zona: ZonaTermicaLetra,
  isPDA: boolean,
  comuna: string,
): ThermalNetworkResult {
  return auditThermalNetwork(elementos, zona, isPDA, comuna);
}

// ── Store Zustand ─────────────────────────────────────────────────────────────

export const useThermalStore = create<ThermalStore>((set, get) => ({
  // ── Estado inicial ──────────────────────────────────────────────────────
  comuna: "Santiago",
  zonaTermica: "D",
  zonaSinCatalogo: false,
  isPDA: false,
  elementos: ELEMENTOS_INICIALES,
  resultado: null,

  // ── Configuración ────────────────────────────────────────────────────────
  setComuna: (c) => {
    const { zona, isPDA } = getZonaFromComuna(c);
    // Comuna fuera del catálogo: se conserva la zona elegida y se avisa;
    // no se asume ninguna zona por defecto.
    set({
      comuna: c,
      zonaTermica: zona ?? get().zonaTermica,
      zonaSinCatalogo: zona === null,
      isPDA,
    });
  },

  setZonaManual: (z) => set({ zonaTermica: z, zonaSinCatalogo: false }),

  setIsPDA: (v) => set({ isPDA: v }),

  // ── Elementos ────────────────────────────────────────────────────────────
  addElemento: (tipo, solucion) => {
    const nuevo: ElementoTermico = {
      id: makeId(),
      nombre: `Nuevo ${tipo.charAt(0) + tipo.slice(1).toLowerCase()}`,
      tipo,
      solucion,
      superficieM2: 10,
      orientacion: tipo === "MURO" || tipo === "VENTANA" ? "NORTE" : undefined,
      capas:
        solucion === "HOMOGENEA"
          ? [
              {
                id: makeId(),
                nombre: "Nueva capa",
                espesormM: 0.1,
                lambdaWmK: 1.0,
              },
            ]
          : undefined,
      secciones:
        solucion === "HETEROGENEA"
          ? [
              {
                id: makeId(),
                nombre: "Sección A",
                fraccion: 0.85,
                espesormM: 0.1,
                lambdaWmK: 0.04,
              },
              {
                id: makeId(),
                nombre: "Sección B",
                fraccion: 0.15,
                espesormM: 0.1,
                lambdaWmK: 0.12,
              },
            ]
          : undefined,
    };
    set((s) => ({ elementos: [...s.elementos, nuevo] }));
  },

  removeElemento: (id) =>
    set((s) => ({
      elementos: s.elementos.filter((e) => e.id !== id),
      resultado: null,
    })),

  updateElemento: (id, patch) =>
    set((s) => ({
      elementos: s.elementos.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      resultado: null,
    })),

  // ── Capas ─────────────────────────────────────────────────────────────────
  addCapa: (elementoId) =>
    set((s) => ({
      elementos: s.elementos.map((e) =>
        e.id !== elementoId
          ? e
          : {
              ...e,
              capas: [
                ...(e.capas ?? []),
                {
                  id: makeId(),
                  nombre: "Nueva capa",
                  espesormM: 0.05,
                  lambdaWmK: 1.0,
                },
              ],
            },
      ),
      resultado: null,
    })),

  removeCapa: (elementoId, capaId) =>
    set((s) => ({
      elementos: s.elementos.map((e) =>
        e.id !== elementoId
          ? e
          : {
              ...e,
              capas: (e.capas ?? []).filter((c) => c.id !== capaId),
            },
      ),
      resultado: null,
    })),

  updateCapa: (elementoId, capaId, patch) =>
    set((s) => ({
      elementos: s.elementos.map((e) =>
        e.id !== elementoId
          ? e
          : {
              ...e,
              capas: (e.capas ?? []).map((c) =>
                c.id === capaId ? { ...c, ...patch } : c,
              ),
            },
      ),
      resultado: null,
    })),

  moveCapa: (elementoId, capaId, direction) =>
    set((s) => ({
      elementos: s.elementos.map((e) => {
        if (e.id !== elementoId || !e.capas) return e;
        const idx = e.capas.findIndex((c) => c.id === capaId);
        if (idx < 0) return e;
        const newIdx = direction === "UP" ? idx - 1 : idx + 1;
        if (newIdx < 0 || newIdx >= e.capas.length) return e;
        const capas = [...e.capas];
        [capas[idx], capas[newIdx]] = [capas[newIdx], capas[idx]];
        return { ...e, capas };
      }),
      resultado: null,
    })),

  // ── Secciones ─────────────────────────────────────────────────────────────
  addSeccion: (elementoId) =>
    set((s) => ({
      elementos: s.elementos.map((e) =>
        e.id !== elementoId
          ? e
          : {
              ...e,
              secciones: [
                ...(e.secciones ?? []),
                {
                  id: makeId(),
                  nombre: "Nueva sección",
                  fraccion: 0.1,
                  espesormM: 0.1,
                  lambdaWmK: 1.0,
                },
              ],
            },
      ),
      resultado: null,
    })),

  removeSeccion: (elementoId, seccionId) =>
    set((s) => ({
      elementos: s.elementos.map((e) =>
        e.id !== elementoId
          ? e
          : {
              ...e,
              secciones: (e.secciones ?? []).filter((c) => c.id !== seccionId),
            },
      ),
      resultado: null,
    })),

  updateSeccion: (elementoId, seccionId, patch) =>
    set((s) => ({
      elementos: s.elementos.map((e) =>
        e.id !== elementoId
          ? e
          : {
              ...e,
              secciones: (e.secciones ?? []).map((c) =>
                c.id === seccionId ? { ...c, ...patch } : c,
              ),
            },
      ),
      resultado: null,
    })),

  // ── Calcular / Reset ──────────────────────────────────────────────────────
  calcular: () => {
    const { elementos, zonaTermica, isPDA, comuna } = get();
    const resultado = recalcular(elementos, zonaTermica, isPDA, comuna);
    set({ resultado });
  },

  reset: () =>
    set({
      elementos: ELEMENTOS_INICIALES,
      resultado: null,
      comuna: "Santiago",
      zonaTermica: "D",
      zonaSinCatalogo: false,
      isPDA: false,
    }),
}));
