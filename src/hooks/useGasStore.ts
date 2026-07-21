"use client";

/**
 * Zustand store — Calculador de Gas DS N°66
 * Módulos: red de tuberías + batería GLP + QMS
 */

import { create } from "zustand";
import type {
  ArtefactoGas,
  GasTramoDomainInput,
  GasNetworkResult,
  TipoInstalacionGLP,
  MetodoFittings,
} from "@/lib/domain/gas/types";
import type { GasType } from "@/lib/engines/gas";
import {
  auditGasNetwork,
  getTempDiseno,
  renouardBPInverseDiameter,
  kwToM3h,
} from "@/lib/domain/gas/validators";
import { ARTEFACTOS_DEFAULT_GAS } from "@/lib/data/gasData";

// ── Estado inicial ────────────────────────────────────────────────────────────

const ARTEFACTOS_INICIALES: ArtefactoGas[] = Object.entries(
  ARTEFACTOS_DEFAULT_GAS,
)
  .slice(0, 3)
  .map(([nombre, potenciaKw], i) => ({ id: `a${i + 1}`, nombre, potenciaKw }));

const TRAMO_INICIAL: GasTramoDomainInput = {
  id: "t1",
  nombre: "Tramo principal medidor → cocina",
  longitudFisicaM: 8,
  diametroInteriorMm: 13.84, // Cobre L 1/2"
  material: "Cobre Tipo L",
  caudalM3h: kwToM3h(10, "GLP"),
  fittings: {
    codos90: 2,
    codos45: 0,
    teesFlujoDirecto: 0,
    teesFlujoDerivado: 0,
    llavesPaso: 1,
  },
  artefacto: "Cocina 4 Platos",
};

// ── Interfaz del store ────────────────────────────────────────────────────────

interface GasStore {
  // ── Inputs ─────────────────────────────────────────────────────────────────
  gasType: GasType;
  comuna: string;
  temperaturaManual: number | null; // null = usar tabla por comuna
  metodoFittings: MetodoFittings;
  tipoInstalacionGLP: TipoInstalacionGLP;
  artefactos: ArtefactoGas[];
  tramos: GasTramoDomainInput[];

  // ── Resultado ───────────────────────────────────────────────────────────────
  resultado: GasNetworkResult | null;

  // ── Acciones — configuración ─────────────────────────────────────────────
  setGasType: (t: GasType) => void;
  setComuna: (c: string) => void;
  setTemperaturaManual: (t: number | null) => void;
  setMetodoFittings: (m: MetodoFittings) => void;
  setTipoInstalacionGLP: (t: TipoInstalacionGLP) => void;

  // ── Acciones — artefactos ─────────────────────────────────────────────────
  addArtefacto: (a: ArtefactoGas) => void;
  updateArtefacto: (id: string, patch: Partial<ArtefactoGas>) => void;
  removeArtefacto: (id: string) => void;

  // ── Acciones — tramos ─────────────────────────────────────────────────────
  addTramo: (t?: Partial<GasTramoDomainInput>) => void;
  updateTramo: (id: string, patch: Partial<GasTramoDomainInput>) => void;
  removeTramo: (id: string) => void;

  // ── Herramienta: diámetro inverso ────────────────────────────────────────
  calcDiametroMinimo: (
    Leq: number,
    caudalM3h: number,
    material?: GasTramoDomainInput["material"],
  ) => ReturnType<typeof renouardBPInverseDiameter>;

  // ── Auditoría ────────────────────────────────────────────────────────────
  runAudit: () => void;
  reset: () => void;

  // ── Computed helper ──────────────────────────────────────────────────────
  getTemperaturaEfectiva: () => number;
}

let _seq = 1;
const gid = () => `g${_seq++}`;

// ── Store ─────────────────────────────────────────────────────────────────────

export const useGasStore = create<GasStore>((set, get) => ({
  gasType: "GLP",
  comuna: "Santiago",
  temperaturaManual: null,
  metodoFittings: "TABLA_IX",
  tipoInstalacionGLP: "CILINDROS_45KG",
  artefactos: ARTEFACTOS_INICIALES,
  tramos: [TRAMO_INICIAL],
  resultado: null,

  // ── Configuración ─────────────────────────────────────────────────────────
  setGasType: (t) => set({ gasType: t }),
  setComuna: (c) => set({ comuna: c }),
  setTemperaturaManual: (t) => set({ temperaturaManual: t }),
  setMetodoFittings: (m) => set({ metodoFittings: m }),
  setTipoInstalacionGLP: (t) => set({ tipoInstalacionGLP: t }),

  // ── Artefactos ────────────────────────────────────────────────────────────
  addArtefacto: (a) => set((s) => ({ artefactos: [...s.artefactos, a] })),
  updateArtefacto: (id, patch) =>
    set((s) => ({
      artefactos: s.artefactos.map((a) =>
        a.id === id ? { ...a, ...patch } : a,
      ),
    })),
  removeArtefacto: (id) =>
    set((s) => ({ artefactos: s.artefactos.filter((a) => a.id !== id) })),

  // ── Tramos ────────────────────────────────────────────────────────────────
  addTramo: (partial) => {
    const lid = gid();
    set((s) => ({
      tramos: [
        ...s.tramos,
        {
          id: lid,
          nombre: `Tramo ${s.tramos.length + 1}`,
          longitudFisicaM: 5,
          diametroInteriorMm: 13.84,
          material: "Cobre Tipo L" as const,
          caudalM3h: 1.0,
          fittings: {
            codos90: 1,
            codos45: 0,
            teesFlujoDirecto: 0,
            teesFlujoDerivado: 0,
            llavesPaso: 1,
          },
          ...partial,
        },
      ],
    }));
  },
  updateTramo: (id, patch) =>
    set((s) => ({
      tramos: s.tramos.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    })),
  removeTramo: (id) =>
    set((s) => ({ tramos: s.tramos.filter((t) => t.id !== id) })),

  // ── Cálculo de diámetro mínimo (herramienta independiente) ──────────────
  calcDiametroMinimo: (Leq, caudalM3h, material = "Cobre Tipo L") => {
    const s = get();
    const props = { GN: 0.6, GLP: 1.52, GC: 0.8 }[s.gasType];
    const maxDeltaP = { GN: 1.176, GLP: 1.5, GC: 1.5 }[s.gasType];
    return renouardBPInverseDiameter(
      props,
      Leq,
      caudalM3h,
      maxDeltaP,
      material,
    );
  },

  // ── Auditoría integral ────────────────────────────────────────────────────
  runAudit: () => {
    const s = get();
    const temp = s.temperaturaManual ?? getTempDiseno(s.comuna);
    const resultado = auditGasNetwork(
      s.tramos,
      s.gasType,
      temp,
      s.metodoFittings,
      s.artefactos,
      s.tipoInstalacionGLP,
    );
    set({ resultado: { ...resultado, comuna: s.comuna } });
  },

  getTemperaturaEfectiva: () => {
    const s = get();
    return s.temperaturaManual ?? getTempDiseno(s.comuna);
  },

  // ── Reset ─────────────────────────────────────────────────────────────────
  reset: () =>
    set({
      gasType: "GLP",
      comuna: "Santiago",
      temperaturaManual: null,
      metodoFittings: "TABLA_IX",
      tipoInstalacionGLP: "CILINDROS_45KG",
      artefactos: ARTEFACTOS_INICIALES,
      tramos: [TRAMO_INICIAL],
      resultado: null,
    }),
}));
