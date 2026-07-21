"use client";

import { create } from "zustand";
import type {
  WaterMethod,
  FuenteTipo,
  ArtefactoAP,
  TramoAP,
  TramoAlcantarillado,
  CamaraCI,
  RedAPResult,
  TramoAlcantarilladoResult,
  CamaCIResult,
} from "@/lib/domain/sanitary/types";
import {
  auditRedAP,
  auditTramosSewer,
  calculateCotasCI,
} from "@/lib/domain/sanitary/validators";

interface SanitaryStore {
  // ── Agua Potable input ──────────────────────────────────────────────────
  method: WaterMethod;
  fuente: FuenteTipo;
  presionInicialMca: number;
  artefactos: ArtefactoAP[];
  tramosAP: TramoAP[];

  // ── Alcantarillado input ────────────────────────────────────────────────
  tramosAlcantarillado: TramoAlcantarillado[];
  camarasCI: CamaraCI[];
  cotaInicialCI: number;
  directionCI: "downstream" | "upstream";
  saltoCI: number; // salto hidráulico dentro de cámara (m) — típico 0.02 a 0.04

  // ── Resultados (calculados por runAudit) ─────────────────────────────────
  redAPResult: RedAPResult | null;
  sewerResults: TramoAlcantarilladoResult[] | null;
  camaraResults: CamaCIResult[] | null;

  // ── Acciones ─────────────────────────────────────────────────────────────
  setMethod: (m: WaterMethod) => void;
  setFuente: (f: FuenteTipo) => void;
  setPresionInicial: (p: number) => void;

  setArtefactos: (arr: ArtefactoAP[]) => void;
  upsertArtefacto: (a: ArtefactoAP) => void;
  removeArtefacto: (id: string) => void;

  setTramosAP: (arr: TramoAP[]) => void;
  upsertTramoAP: (t: TramoAP) => void;
  removeTramoAP: (id: string) => void;

  setTramosAlcantarillado: (arr: TramoAlcantarillado[]) => void;
  upsertTramoAlcantarillado: (t: TramoAlcantarillado) => void;
  removeTramoAlcantarillado: (id: string) => void;

  setCamarasCI: (arr: CamaraCI[]) => void;
  upsertCamaraCI: (c: CamaraCI) => void;
  removeCamaraCI: (id: string) => void;

  setCotaInicialCI: (v: number) => void;
  setDirectionCI: (d: "downstream" | "upstream") => void;
  setSaltoCI: (v: number) => void;

  runAudit: () => void;
  reset: () => void;
}

export const useSanitaryState = create<SanitaryStore>((set, get) => ({
  method: "EQUIVALENT_LENGTH",
  fuente: "GRAVEDAD",
  presionInicialMca: 20,
  artefactos: [],
  tramosAP: [],
  tramosAlcantarillado: [],
  camarasCI: [],
  cotaInicialCI: 100.0,
  directionCI: "downstream",
  saltoCI: 0.02,
  redAPResult: null,
  sewerResults: null,
  camaraResults: null,

  // ── Configuración general ───────────────────────────────────────────────
  setMethod: (m) => set({ method: m }),
  setFuente: (f) => set({ fuente: f }),
  setPresionInicial: (p) => set({ presionInicialMca: p }),

  // ── Artefactos ──────────────────────────────────────────────────────────
  setArtefactos: (arr) => set({ artefactos: arr }),
  upsertArtefacto: (a) =>
    set((s) => ({
      artefactos: s.artefactos.some((x) => x.id === a.id)
        ? s.artefactos.map((x) => (x.id === a.id ? a : x))
        : [...s.artefactos, a],
    })),
  removeArtefacto: (id) =>
    set((s) => ({ artefactos: s.artefactos.filter((x) => x.id !== id) })),

  // ── Tramos AP ───────────────────────────────────────────────────────────
  setTramosAP: (arr) => set({ tramosAP: arr }),
  upsertTramoAP: (t) =>
    set((s) => ({
      tramosAP: s.tramosAP.some((x) => x.id === t.id)
        ? s.tramosAP.map((x) => (x.id === t.id ? t : x))
        : [...s.tramosAP, t],
    })),
  removeTramoAP: (id) =>
    set((s) => ({ tramosAP: s.tramosAP.filter((x) => x.id !== id) })),

  // ── Alcantarillado ──────────────────────────────────────────────────────
  setTramosAlcantarillado: (arr) => set({ tramosAlcantarillado: arr }),
  upsertTramoAlcantarillado: (t) =>
    set((s) => ({
      tramosAlcantarillado: s.tramosAlcantarillado.some((x) => x.id === t.id)
        ? s.tramosAlcantarillado.map((x) => (x.id === t.id ? t : x))
        : [...s.tramosAlcantarillado, t],
    })),
  removeTramoAlcantarillado: (id) =>
    set((s) => ({
      tramosAlcantarillado: s.tramosAlcantarillado.filter((x) => x.id !== id),
    })),

  // ── Cámaras CI ──────────────────────────────────────────────────────────
  setCamarasCI: (arr) => set({ camarasCI: arr }),
  upsertCamaraCI: (c) =>
    set((s) => ({
      camarasCI: s.camarasCI.some((x) => x.id === c.id)
        ? s.camarasCI.map((x) => (x.id === c.id ? c : x))
        : [...s.camarasCI, c],
    })),
  removeCamaraCI: (id) =>
    set((s) => ({ camarasCI: s.camarasCI.filter((x) => x.id !== id) })),

  setCotaInicialCI: (v) => set({ cotaInicialCI: v }),
  setDirectionCI: (d) => set({ directionCI: d }),
  setSaltoCI: (v) => set({ saltoCI: v }),

  // ── Auditoría integral ──────────────────────────────────────────────────
  runAudit: () => {
    const {
      method,
      fuente,
      presionInicialMca,
      artefactos,
      tramosAP,
      tramosAlcantarillado,
      camarasCI,
      cotaInicialCI,
      directionCI,
      saltoCI,
    } = get();

    const redAPResult = auditRedAP(
      artefactos,
      tramosAP,
      method,
      fuente,
      presionInicialMca,
    );
    const sewerResults = auditTramosSewer(tramosAlcantarillado);
    const camaraResults = calculateCotasCI(
      camarasCI,
      cotaInicialCI,
      saltoCI,
      directionCI,
    );

    set({ redAPResult, sewerResults, camaraResults });
  },

  reset: () =>
    set({
      method: "EQUIVALENT_LENGTH",
      fuente: "GRAVEDAD",
      presionInicialMca: 20,
      artefactos: [],
      tramosAP: [],
      tramosAlcantarillado: [],
      camarasCI: [],
      cotaInicialCI: 100.0,
      directionCI: "downstream",
      saltoCI: 0.02,
      redAPResult: null,
      sewerResults: null,
      camaraResults: null,
    }),
}));
