"use client";

/**
 * Zustand store — Calculador Eléctrico (6 módulos)
 * Normativa: RIC N°2 · RIC N°3 · RIC N°4 · NCh Elec. 4/2003 · DS 594 MINSAL
 *
 * Arquitectura: DDD pura.
 *   - Inputs y resultados en Zustand (separados del componente)
 *   - Cálculo delegado a @/lib/domain/electric/validators (funciones puras)
 *   - La página llama runAudit() para obtener los 7 resultados de una vez
 */

import { create } from "zustand";
import type {
  TabActiva,
  CircuitRow,
  ConductorDomainInput,
  CaidaDomainInput,
  CaidaResult,
  IluminacionDomainInput,
  IlumResult,
  TableroAuditResult,
  AlimentadorResult,
  BPCResult,
  IPResult,
} from "@/lib/domain/electric/types";
import type {
  AlimentadorInput,
  BPCInput,
  BPCConductor,
  TipoEdificio,
  RICType,
} from "@/lib/engines/electric";
import {
  validateTablero,
  validateConductorSimple,
  validateCaida,
  validateAlimentador,
  validateIP,
  validateBPC,
  validateIluminacion,
  RECINTOS_LUX,
} from "@/lib/domain/electric/validators";

// ── ID generator ─────────────────────────────────────────────────────────────

let _seq = 1;
const gid = () => `e${_seq++}`;

// ── Estado inicial ────────────────────────────────────────────────────────────

const CIRCUITOS_INICIALES: CircuitRow[] = [
  {
    _lid: gid(),
    id: "c1",
    name: "Alumbrado General",
    powerWatts: 800,
    lengthMeters: 15,
    cantidadCentros: 8,
    type: "ALUMBRADO",
    location: "INTERIOR",
    phases: 1,
  },
  {
    _lid: gid(),
    id: "c2",
    name: "Enchufes Sala",
    powerWatts: 1500,
    lengthMeters: 20,
    cantidadCentros: 4,
    type: "ENCHUFES",
    location: "INTERIOR",
    phases: 1,
  },
  {
    _lid: gid(),
    id: "c3",
    name: "Fuerza Cocina",
    powerWatts: 4000,
    lengthMeters: 8,
    cantidadCentros: 1,
    type: "FUERZA",
    location: "INTERIOR",
    phases: 1,
  },
];

const CONDUCTOR_DEFAULT: ConductorDomainInput = {
  nombre: "Circuito muestra",
  tipo: "ENCHUFES" as RICType,
  potenciaW: 2000,
  longitudM: 25,
  fases: 1,
  ubicacion: "INTERIOR",
};

const CAIDA_DEFAULT: CaidaDomainInput = {
  seccionMm2: 2.5,
  corrienteA: 10,
  longitudM: 20,
  fases: 1,
  voltaje: 220,
};

const ILUM_DEFAULT: IluminacionDomainInput = {
  tipoRecinto: RECINTOS_LUX[0].tipo,
  largo: 8,
  ancho: 6,
  alturaUtil: 2.2,
  flujoPorArtefactoLm: 3200,
  factorUtilizacion: 0.65,
  factorMantenimiento: 0.8,
};

const ALIMENTADOR_DEFAULT: AlimentadorInput = {
  tipoEdificio: "VIVIENDA" as TipoEdificio,
  potenciaTotalW: 8000,
  longitudM: 20,
  fases: 1,
  temperaturaAmbC: 25,
  numCondDucto: 2,
};

const BPC_DEFAULT: BPCInput = {
  anchoBandejaMm: 150,
  altoBandejaMm: 50,
  conductores: [
    { seccionMm2: 6, cantidad: 3, descripcion: "Alimentador 3F+N" },
    { seccionMm2: 2.5, cantidad: 6, descripcion: "Circuitos terminales" },
  ] as BPCConductor[],
};

// ── Interfaz del store ────────────────────────────────────────────────────────

interface ElectricalStore {
  // ── Inputs (6 módulos) ──────────────────────────────────────────────────────
  tabActivo: TabActiva;
  nombreTablero: string;
  fasesTablero: 1 | 3;
  circuitos: CircuitRow[];
  conductor: ConductorDomainInput;
  caida: CaidaDomainInput;
  iluminacion: IluminacionDomainInput;
  alimentador: AlimentadorInput;
  bpc: BPCInput;
  ipDust: number;
  ipWater: number;

  // ── Resultados ──────────────────────────────────────────────────────────────
  tableroResult: TableroAuditResult | null;
  conductorResult: TableroAuditResult | null;
  caidaResult: CaidaResult | null;
  alimentadorResult: AlimentadorResult | null;
  bpcResult: BPCResult | null;
  ipResult: IPResult | null;
  ilumResult: IlumResult | null;

  // ── Acciones — navegación ───────────────────────────────────────────────────
  setTab: (t: TabActiva) => void;

  // ── Acciones — tablero ──────────────────────────────────────────────────────
  setNombreTablero: (name: string) => void;
  setFasesTablero: (f: 1 | 3) => void;
  addCircuito: () => void;
  updateCircuito: (
    lid: string,
    patch: Partial<Omit<CircuitRow, "_lid">>,
  ) => void;
  removeCircuito: (lid: string) => void;

  // ── Acciones — módulos ──────────────────────────────────────────────────────
  setConductor: (patch: Partial<ConductorDomainInput>) => void;
  setCaida: (patch: Partial<CaidaDomainInput>) => void;
  setIluminacion: (patch: Partial<IluminacionDomainInput>) => void;
  setAlimentador: (patch: Partial<AlimentadorInput>) => void;
  setBPC: (patch: Partial<BPCInput>) => void;
  setIPDust: (v: number) => void;
  setIPWater: (v: number) => void;

  // ── Auditoría integral ──────────────────────────────────────────────────────
  runAudit: () => void;
  reset: () => void;
}

// ── Store ─────────────────────────────────────────────────────────────────────

export const useElectricalStore = create<ElectricalStore>((set, get) => ({
  // ── Estado inicial ──────────────────────────────────────────────────────────
  tabActivo: "tablero",
  nombreTablero: "Tablero Distribución Principal",
  fasesTablero: 1,
  circuitos: CIRCUITOS_INICIALES,
  conductor: CONDUCTOR_DEFAULT,
  caida: CAIDA_DEFAULT,
  iluminacion: ILUM_DEFAULT,
  alimentador: ALIMENTADOR_DEFAULT,
  bpc: BPC_DEFAULT,
  ipDust: 4,
  ipWater: 4,

  tableroResult: null,
  conductorResult: null,
  caidaResult: null,
  alimentadorResult: null,
  bpcResult: null,
  ipResult: null,
  ilumResult: null,

  // ── Navegación ──────────────────────────────────────────────────────────────
  setTab: (t) => set({ tabActivo: t }),

  // ── Tablero ─────────────────────────────────────────────────────────────────
  setNombreTablero: (name) => set({ nombreTablero: name }),
  setFasesTablero: (f) => set({ fasesTablero: f }),

  addCircuito: () =>
    set((s) => {
      const lid = gid();
      const idx = s.circuitos.length + 1;
      return {
        circuitos: [
          ...s.circuitos,
          {
            _lid: lid,
            id: `c${idx}`,
            name: `Circuito ${idx}`,
            powerWatts: 1000,
            lengthMeters: 15,
            cantidadCentros: 4,
            type: "ENCHUFES" as RICType,
            location: "INTERIOR" as const,
            phases: 1 as const,
          },
        ],
      };
    }),

  updateCircuito: (lid, patch) =>
    set((s) => ({
      circuitos: s.circuitos.map((c) =>
        c._lid === lid ? { ...c, ...patch } : c,
      ),
    })),

  removeCircuito: (lid) =>
    set((s) => ({ circuitos: s.circuitos.filter((c) => c._lid !== lid) })),

  // ── Módulos ─────────────────────────────────────────────────────────────────
  setConductor: (patch) =>
    set((s) => ({ conductor: { ...s.conductor, ...patch } })),
  setCaida: (patch) => set((s) => ({ caida: { ...s.caida, ...patch } })),
  setIluminacion: (patch) =>
    set((s) => ({ iluminacion: { ...s.iluminacion, ...patch } })),
  setAlimentador: (patch) =>
    set((s) => ({ alimentador: { ...s.alimentador, ...patch } })),
  setBPC: (patch) => set((s) => ({ bpc: { ...s.bpc, ...patch } })),
  setIPDust: (v) => set({ ipDust: v }),
  setIPWater: (v) => set({ ipWater: v }),

  // ── Auditoría integral — 7 módulos de una vez ────────────────────────────────
  runAudit: () => {
    const s = get();
    set({
      tableroResult: validateTablero(
        s.circuitos,
        s.nombreTablero,
        s.fasesTablero,
      ),
      conductorResult: validateConductorSimple(s.conductor),
      caidaResult: validateCaida(s.caida),
      alimentadorResult: validateAlimentador(s.alimentador),
      bpcResult: validateBPC(s.bpc),
      ipResult: validateIP(s.ipDust, s.ipWater),
      ilumResult: validateIluminacion(s.iluminacion),
    });
  },

  // ── Reset ────────────────────────────────────────────────────────────────────
  reset: () =>
    set({
      tabActivo: "tablero",
      nombreTablero: "Tablero Distribución Principal",
      fasesTablero: 1,
      circuitos: CIRCUITOS_INICIALES,
      conductor: CONDUCTOR_DEFAULT,
      caida: CAIDA_DEFAULT,
      iluminacion: ILUM_DEFAULT,
      alimentador: ALIMENTADOR_DEFAULT,
      bpc: BPC_DEFAULT,
      ipDust: 4,
      ipWater: 4,
      tableroResult: null,
      conductorResult: null,
      caidaResult: null,
      alimentadorResult: null,
      bpcResult: null,
      ipResult: null,
      ilumResult: null,
    }),
}));
