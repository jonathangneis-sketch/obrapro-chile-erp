"use client";

/**
 * usePlanillaElectricaStore — estado de edición de la Planilla Eléctrica SEC
 * activa (Fase 1: Fundamentos).
 *
 * Responsabilidades: mantener la planilla en edición y sus mutaciones
 * puras en memoria (agregar/editar/quitar tableros, circuitos,
 * alimentadores, tierra, cargas especiales). La persistencia real vive en
 * `PlanillaElectricaRepository` — este store la invoca en `cargar`,
 * `crearNueva` y `guardar`, pero nunca llama a Firestore directo.
 *
 * Fuera de este store (no es su responsabilidad todavía — Fase 2+):
 *   - Correr el motor de cálculo sobre tableros/circuitos/alimentadores
 *     (auditResult queda en `null` hasta que exista el motor unificado).
 *   - Generar diagrama SVG o Memoria Técnica.
 */

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { create } from "zustand";
import { v4 as uuid } from "uuid";
import { auth } from "@/lib/firebase";
import type {
  PlanillaElectricaSEC,
  PlanillaHeader,
  TableroSEC,
  CircuitoSEC,
  AlimentadorSEC,
  SistemaTierrasSEC,
  CargaEspecialSEC,
} from "@/lib/domain/electric/secPlanillaTypes";
import { crearTierraVacia } from "@/lib/domain/electric/secPlanillaTypes";
import type { SECLicenseType } from "@/lib/domain/electric/secLicenseTypes";
import {
  PlanillaElectricaRepository,
  crearPlanillaVacia,
} from "@/lib/repositories/PlanillaElectricaRepository";

function nuevoTablero(): TableroSEC {
  return {
    id: uuid(),
    nombre: "Tablero Nuevo",
    ubicacion: "",
    tipoTablero: "secundario",
    fases: 1,
    tensionNominal: 220,
    ipRating: "IP44",
    circuitos: [],
    potenciaTotalWatts: 0,
    potenciaDemandadaWatts: 0,
    corrienteDisenoAmp: 0,
    disyuntorGeneralAmp: 0,
    canalizacionAlimentador: "",
    areaDuctoMm2: 0,
    diferenciales: [],
    auditResult: null,
  };
}

function nuevoCircuito(): CircuitoSEC {
  return {
    _lid: uuid(),
    id: uuid(),
    nombre: "Circuito Nuevo",
    tipoCircuito: "ENCHUFES",
    potenciaWatts: 0,
    cantidadCentros: 1,
    ubicacion: "INTERIOR",
    fases: 1,
    longitudTrayectoM: 0,
    seccionConductorMm2: 0,
    tipoConductor: "",
    disyuntorAmp: 0,
    canalizacionId: "",
    diametroDuctoNominal: "",
    ocupacionDuctoPct: 0,
    conductorTierraMm2: 0,
    caidaTensionPct: 0,
    caidaTensionCumple: false,
    auditResult: null,
  };
}

function nuevoAlimentador(): AlimentadorSEC {
  return {
    id: uuid(),
    nombre: "Alimentador Nuevo",
    origen: "",
    destino: "",
    longitudM: 0,
    fases: 1,
    tensionNominal: 220,
    temperaturaAmbC: 25,
    numCondDucto: 2,
    potenciaTotalW: 0,
    factorDemanda: 1,
    potenciaDemandadaW: 0,
    corrienteDisenoAmp: 0,
    seccionConductorMm2: 0,
    tipoConductor: "",
    disyuntorAmp: 0,
    canalizacionTipo: "",
    caidaTensionPct: 0,
    caidaTensionCumple: false,
    factorTemperatura: 1,
    factorAgrupamiento: 1,
    izCorregidaA: 0,
    auditResult: null,
  };
}

interface PlanillaElectricaState {
  planilla: PlanillaElectricaSEC | null;
  cargando: boolean;
  guardando: boolean;
  error: string | null;

  // ── Carga / persistencia ─────────────────────────────────────────────────
  cargar: (proyectoId: string, planillaId: string) => Promise<void>;
  crearNueva: (
    proyectoId: string,
    licenseType: SECLicenseType,
  ) => Promise<string | null>;
  guardar: () => Promise<void>;
  limpiar: () => void;

  // ── Header ────────────────────────────────────────────────────────────────
  setHeader: (patch: Partial<PlanillaHeader>) => void;
  setLicenseType: (tipo: SECLicenseType) => void;

  // ── Tableros ──────────────────────────────────────────────────────────────
  addTablero: () => void;
  updateTablero: (id: string, patch: Partial<Omit<TableroSEC, "id" | "circuitos">>) => void;
  removeTablero: (id: string) => void;

  // ── Circuitos (dentro de un tablero) ────────────────────────────────────
  addCircuito: (tableroId: string) => void;
  updateCircuito: (
    tableroId: string,
    lid: string,
    patch: Partial<Omit<CircuitoSEC, "_lid" | "id">>,
  ) => void;
  removeCircuito: (tableroId: string, lid: string) => void;

  // ── Alimentadores ─────────────────────────────────────────────────────────
  addAlimentador: () => void;
  updateAlimentador: (id: string, patch: Partial<Omit<AlimentadorSEC, "id">>) => void;
  removeAlimentador: (id: string) => void;

  // ── Tierra ────────────────────────────────────────────────────────────────
  setTierra: (patch: Partial<SistemaTierrasSEC>) => void;

  // ── Cargas especiales ─────────────────────────────────────────────────────
  addCargaEspecial: (carga: Omit<CargaEspecialSEC, "id">) => void;
  removeCargaEspecial: (id: string) => void;
}

export const usePlanillaElectricaStore = create<PlanillaElectricaState>(
  (set, get) => ({
    planilla: null,
    cargando: false,
    guardando: false,
    error: null,

    cargar: async (proyectoId, planillaId) => {
      set({ cargando: true, error: null });
      try {
        const planilla = await PlanillaElectricaRepository.getById(
          proyectoId,
          planillaId,
        );
        if (!planilla) {
          set({ cargando: false, error: "Planilla no encontrada" });
          return;
        }
        set({ planilla, cargando: false });
      } catch (err) {
        set({
          cargando: false,
          error: mensajeErrorUsuario(err, "Error al cargar la planilla"),
        });
      }
    },

    crearNueva: async (proyectoId, licenseType) => {
      set({ cargando: true, error: null });
      try {
        const organizationId = await PlanillaElectricaRepository.resolveOrganizationId();
        const user = auth.currentUser;
        if (!user) throw new Error("CRITICAL: No authenticated user.");

        const vacia = crearPlanillaVacia(proyectoId, organizationId, licenseType, user.uid);
        // `vacia.id` viene vacío ("") — el repositorio genera el id real y lo
        // ignora al escribir (Omit<PlanillaElectricaSEC, "id"> en su firma).
        const id = await PlanillaElectricaRepository.create(proyectoId, vacia);
        set({ planilla: { ...vacia, id }, cargando: false });
        return id;
      } catch (err) {
        set({
          cargando: false,
          error: mensajeErrorUsuario(err, "Error al crear la planilla"),
        });
        return null;
      }
    },

    guardar: async () => {
      const { planilla } = get();
      if (!planilla) return;
      set({ guardando: true, error: null });
      try {
        const { id, proyectoId, organizationId, ...resto } = planilla;
        void organizationId; // no se reenvía — es inmutable, ver PlanillaElectricaRepository.update
        await PlanillaElectricaRepository.update(proyectoId, id, resto);
        set({ guardando: false });
      } catch (err) {
        set({
          guardando: false,
          error: mensajeErrorUsuario(err, "Error al guardar la planilla"),
        });
      }
    },

    limpiar: () => set({ planilla: null, error: null, cargando: false, guardando: false }),

    setHeader: (patch) =>
      set((s) => {
        if (!s.planilla) return s;
        return { planilla: { ...s.planilla, header: { ...s.planilla.header, ...patch } } };
      }),

    setLicenseType: (tipo) =>
      set((s) => {
        if (!s.planilla) return s;
        return { planilla: { ...s.planilla, licenseType: tipo } };
      }),

    addTablero: () =>
      set((s) => {
        if (!s.planilla) return s;
        return {
          planilla: { ...s.planilla, tableros: [...s.planilla.tableros, nuevoTablero()] },
        };
      }),

    updateTablero: (id, patch) =>
      set((s) => {
        if (!s.planilla) return s;
        return {
          planilla: {
            ...s.planilla,
            tableros: s.planilla.tableros.map((t) =>
              t.id === id ? { ...t, ...patch } : t,
            ),
          },
        };
      }),

    removeTablero: (id) =>
      set((s) => {
        if (!s.planilla) return s;
        return {
          planilla: {
            ...s.planilla,
            tableros: s.planilla.tableros.filter((t) => t.id !== id),
          },
        };
      }),

    addCircuito: (tableroId) =>
      set((s) => {
        if (!s.planilla) return s;
        return {
          planilla: {
            ...s.planilla,
            tableros: s.planilla.tableros.map((t) =>
              t.id === tableroId
                ? { ...t, circuitos: [...t.circuitos, nuevoCircuito()] }
                : t,
            ),
          },
        };
      }),

    updateCircuito: (tableroId, lid, patch) =>
      set((s) => {
        if (!s.planilla) return s;
        return {
          planilla: {
            ...s.planilla,
            tableros: s.planilla.tableros.map((t) =>
              t.id !== tableroId
                ? t
                : {
                    ...t,
                    circuitos: t.circuitos.map((c) =>
                      c._lid === lid ? { ...c, ...patch } : c,
                    ),
                  },
            ),
          },
        };
      }),

    removeCircuito: (tableroId, lid) =>
      set((s) => {
        if (!s.planilla) return s;
        return {
          planilla: {
            ...s.planilla,
            tableros: s.planilla.tableros.map((t) =>
              t.id !== tableroId
                ? t
                : { ...t, circuitos: t.circuitos.filter((c) => c._lid !== lid) },
            ),
          },
        };
      }),

    addAlimentador: () =>
      set((s) => {
        if (!s.planilla) return s;
        return {
          planilla: {
            ...s.planilla,
            alimentadores: [...s.planilla.alimentadores, nuevoAlimentador()],
          },
        };
      }),

    updateAlimentador: (id, patch) =>
      set((s) => {
        if (!s.planilla) return s;
        return {
          planilla: {
            ...s.planilla,
            alimentadores: s.planilla.alimentadores.map((a) =>
              a.id === id ? { ...a, ...patch } : a,
            ),
          },
        };
      }),

    removeAlimentador: (id) =>
      set((s) => {
        if (!s.planilla) return s;
        return {
          planilla: {
            ...s.planilla,
            alimentadores: s.planilla.alimentadores.filter((a) => a.id !== id),
          },
        };
      }),

    setTierra: (patch) =>
      set((s) => {
        if (!s.planilla) return s;
        return {
          planilla: {
            ...s.planilla,
            tierra: { ...(s.planilla.tierra ?? crearTierraVacia()), ...patch },
          },
        };
      }),

    addCargaEspecial: (carga) =>
      set((s) => {
        if (!s.planilla) return s;
        return {
          planilla: {
            ...s.planilla,
            cargasEspeciales: [...s.planilla.cargasEspeciales, { ...carga, id: uuid() }],
          },
        };
      }),

    removeCargaEspecial: (id) =>
      set((s) => {
        if (!s.planilla) return s;
        return {
          planilla: {
            ...s.planilla,
            cargasEspeciales: s.planilla.cargasEspeciales.filter((c) => c.id !== id),
          },
        };
      }),
  }),
);
