import { create } from "zustand";
import type { User } from "firebase/auth";
import { APURepository } from "@/lib/repositories/APURepository";
import { CalculationEngine } from "@/lib/engines/CalculationEngine";
import type { Presupuesto, PresupuestoItem } from "@/types/presupuestos";
import { calcularSubtotal } from "@/lib/domain/financial/money";

/** Mismo umbral que useGanttStore.ts — estándar de debounce del proyecto. */
const GUARDAR_DEBOUNCE_MS = 800;

const apuRepository = new APURepository();

function presupuestoVacio(proyectoId: string): Presupuesto {
  const ahora = new Date().toISOString();
  return {
    id: proyectoId,
    proyectoId,
    version: 0,
    items: [],
    porcentajes: { gastosGenerales: 0, utilidad: 0, imprevistos: 0, iva: 19 },
    totales: {
      costoDirecto: 0,
      montoGastosGenerales: 0,
      montoUtilidad: 0,
      montoImprevistos: 0,
      totalNeto: 0,
      montoIva: 0,
      totalBruto: 0,
    },
    actualizadoEn: ahora,
  };
}

// ── Debounce de persistencia ────────────────────────────────────────────────
// El store de Zustand es un singleton de módulo, así que el estado del
// debounce vive aquí (no en un useRef de React, que no aplica fuera de un
// componente) — mismo patrón que useGanttStore.ts. Cada actualizarItems /
// actualizarPorcentajes dispara un recalculo local optimista INMEDIATO
// (UI nunca espera a Firestore) + 1 sola escritura real tras 800ms de
// inactividad, en vez de 1 escritura por keystroke.
let guardarTimer: ReturnType<typeof setTimeout> | null = null;
let pendingPresupuesto: Presupuesto | null = null;
let pendingUser: User | null = null;

/**
 * Ejecuta el guardado pendiente de inmediato, cancelando el debounce en
 * curso. Devuelve la Promise del guardado para que quien necesite esperarlo
 * (ej. un botón "Guardar ahora") pueda hacerlo; los listeners de
 * beforeunload/visibilitychange la descartan a propósito (fire-and-forget).
 */
function flushGuardadoPendiente(): Promise<void> {
  if (guardarTimer) {
    clearTimeout(guardarTimer);
    guardarTimer = null;
  }
  if (!pendingPresupuesto || !pendingUser) return Promise.resolve();

  const presupuesto = pendingPresupuesto;
  const user = pendingUser;
  pendingPresupuesto = null;
  pendingUser = null;

  return apuRepository
    .savePresupuesto(presupuesto, user)
    .then((guardado) => {
      useAPUStore.setState((state) =>
        state.presupuesto?.proyectoId === guardado.proyectoId
          ? {
              presupuesto: guardado,
              isDirty: false,
              isSaving: false,
              lastSavedAt: guardado.actualizadoEn,
            }
          : { isSaving: false },
      );
    })
    .catch((err: unknown) => {
      console.error("[useAPUStore] Error guardando presupuesto (flush)", err);
      useAPUStore.setState({
        isSaving: false,
        error: "No se pudo guardar el presupuesto.",
      });
    });
}

if (typeof window !== "undefined") {
  // Paracaídas: si el usuario cierra/recarga la pestaña con un guardado
  // pendiente, se fuerza la escritura antes de descargar. `beforeunload` NO
  // garantiza que una Promise async termine antes de que el navegador
  // descargue la página, así que también se engancha `visibilitychange`
  // ("hidden") — dispara antes y de forma más confiable (especialmente en
  // mobile al cambiar de app), dándole a Firestore una ventana real para
  // completar el write. Ambos listeners conviven sin pisarse: el segundo en
  // disparar encuentra `pendingPresupuesto` ya vaciado y no hace nada.
  // No rompe el ciclo de vida de Next.js 16 (App Router): este archivo solo
  // se evalúa en el cliente cuando algo lo importa desde un Client
  // Component, y el guard `typeof window !== "undefined"` evita que el
  // registro de listeners se ejecute durante SSR/RSC.
  window.addEventListener("beforeunload", () => {
    void flushGuardadoPendiente();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flushGuardadoPendiente();
  });
}

interface APUStoreState {
  presupuesto: Presupuesto | null;
  proyectoId: string | null;
  currentUser: User | null;
  isLoading: boolean;
  isSaving: boolean;
  isDirty: boolean;
  error: string | null;
  lastSavedAt: string | null;

  /** Debe llamarse una vez al resolver la sesión (ej. desde AuthContext). */
  setUser: (user: User | null) => void;
  cargarPresupuesto: (proyectoId: string) => Promise<void>;
  actualizarItems: (items: PresupuestoItem[]) => void;
  actualizarPorcentajes: (
    porcentajes: Partial<Presupuesto["porcentajes"]>,
  ) => void;
  /** Fuerza el guardado inmediato, saltándose el debounce de 800ms. */
  guardarAhora: () => Promise<void>;
  reset: () => void;
  /** Programa la persistencia con debounce de 800ms. No bloquea al llamador. */
  _guardar: (presupuesto: Presupuesto) => void;
}

export const useAPUStore = create<APUStoreState>((set, get) => ({
  presupuesto: null,
  proyectoId: null,
  currentUser: null,
  isLoading: false,
  isSaving: false,
  isDirty: false,
  error: null,
  lastSavedAt: null,

  setUser: (user) => set({ currentUser: user }),

  cargarPresupuesto: async (proyectoId: string) => {
    // Cambiar de proyecto no debe perder un guardado pendiente del anterior.
    await flushGuardadoPendiente();

    // Guard: usuarios anónimos/guest no tienen el claim `organizationId` en su JWT
    // (isAuth() = false en reglas Firestore → permission-denied). Usar presupuesto
    // vacío local para que la UI cargue limpia sin errores de consola.
    const { currentUser } = get();
    if (!currentUser || currentUser.isAnonymous) {
      set({
        presupuesto: presupuestoVacio(proyectoId),
        proyectoId,
        isLoading: false,
        isDirty: false,
        error: null,
      });
      return;
    }

    set({ isLoading: true, proyectoId, error: null });
    try {
      const existente = await apuRepository.getPresupuesto(proyectoId);
      set({
        presupuesto: existente ?? presupuestoVacio(proyectoId),
        isLoading: false,
        isDirty: false,
      });
    } catch (err) {
      console.error("[useAPUStore] Error cargando presupuesto", err);
      set({ isLoading: false, error: "No se pudo cargar el presupuesto." });
    }
  },

  actualizarItems: (items: PresupuestoItem[]) => {
    const { presupuesto } = get();
    if (!presupuesto) return;

    const itemsConTotal = items.map((item) => ({
      ...item,
      total: calcularSubtotal(item.cantidad, item.precioUnitario),
    }));

    // Recalculo local optimista — CalculationEngine es la única fuente de
    // verdad del cierre financiero (IVA 19%, GG, utilidad, imprevistos),
    // incluso para la previsualización en pantalla antes de guardar.
    const recalculado = CalculationEngine.calculateBudget({
      ...presupuesto,
      items: itemsConTotal,
    });

    set({ presupuesto: recalculado, isDirty: true });
    get()._guardar(recalculado);
  },

  actualizarPorcentajes: (porcentajes) => {
    const { presupuesto } = get();
    if (!presupuesto) return;

    const recalculado = CalculationEngine.calculateBudget({
      ...presupuesto,
      porcentajes: { ...presupuesto.porcentajes, ...porcentajes },
    });

    set({ presupuesto: recalculado, isDirty: true });
    get()._guardar(recalculado);
  },

  guardarAhora: async () => {
    if (guardarTimer) {
      clearTimeout(guardarTimer);
      guardarTimer = null;
    }
    await flushGuardadoPendiente();
  },

  reset: () => {
    if (guardarTimer) {
      clearTimeout(guardarTimer);
      guardarTimer = null;
    }
    pendingPresupuesto = null;
    pendingUser = null;
    set({
      presupuesto: null,
      proyectoId: null,
      isLoading: false,
      isSaving: false,
      isDirty: false,
      error: null,
      lastSavedAt: null,
    });
  },

  _guardar: (presupuesto: Presupuesto) => {
    const { currentUser } = get();
    if (!currentUser) {
      // Falla de forma segura y visible (no silenciosa): el cambio queda
      // en memoria con isDirty=true; se reintentará en la próxima llamada
      // a _guardar una vez que setUser(user) se haya invocado.
      console.warn("[useAPUStore] Sin usuario autenticado: guardado diferido.");
      return;
    }

    // Si quedó un guardado pendiente de OTRO proyecto (cambio rápido de
    // contexto), se fuerza antes de reemplazarlo — nunca se pierde un write.
    if (
      pendingPresupuesto &&
      pendingPresupuesto.proyectoId !== presupuesto.proyectoId
    ) {
      void flushGuardadoPendiente();
    }

    pendingPresupuesto = presupuesto;
    pendingUser = currentUser;
    if (guardarTimer) clearTimeout(guardarTimer);
    guardarTimer = setTimeout(
      () => void flushGuardadoPendiente(),
      GUARDAR_DEBOUNCE_MS,
    );
  },
}));
