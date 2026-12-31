// @vitest-environment jsdom
/**
 * Parte diario de punta a punta: página, store, guardado y la ruta de API real
 * sobre una base en memoria. Regresiones de dic-2026: no abría con un plan sin
 * Capital Humano, contaba dos veces lo de hoy al recargar y perdía la asistencia
 * de quien ya no estaba en la obra.
 */
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const FECHA = "2026-12-05";
const RUTA_PARTE = `proyectos/p1/partes_diarios/${FECHA}`;

const h = vi.hoisted(() => {
  const user = { uid: "u1", getIdToken: async () => "TOKEN" };
  return {
    db: null as DbMemoria | null,
    user,
    auth: { user, sesion: { organizationId: "org1" } },
    toast: { success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() },
  };
});

vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("next/navigation", () => ({ useParams: () => ({ id: "p1" }) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => h.auth }));
vi.mock("@/lib/firebase", () => ({ auth: { currentUser: h.user }, db: {} }));
vi.mock("firebase/firestore", () => ({}));
vi.mock("@/lib/services/offlineQueueService", () => ({ smartSave: vi.fn() }));
vi.mock("@/lib/services/storageService", () => ({
  uploadParteDiarioFoto: vi.fn(),
  resolverFotoParteDiario: vi.fn(async () => "blob:x"),
}));
vi.mock("@/lib/services/presupuestoMaestroService", () => ({
  presupuestoMaestroService: {
    // Lee la misma base que escribe la ruta, como en producción.
    listPartidas: async () => [
      { id: "part1", descripcion: "Moldaje", unidad: "m2", ...h.db!.docs.get("proyectos/p1/presupuesto_partidas/part1") },
    ],
  },
}));
// Servidor: sesión válida y Firestore en memoria; la ruta del parte es la real.
vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaff: async () => ({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "JEFE_TERRENO" },
  }),
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ getUser: async () => ({ displayName: "Ana Jefa" }) }),
  adminDb: () => h.db!.db,
}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "TS" } }));

import { GET, PUT } from "@/app/api/proyectos/[id]/partes-diarios/[fecha]/route";
import {
  desmontarTodo,
  montarPantalla,
  texto,
  tocar,
} from "@/components/engineering/sso/__tests__/domMinimo";
import ParteDiarioPage from "../page";
import { useParteDiarioStore } from "../store";

const guardada = [
  { trabajadorId: "t1", nombre: "Ana Uno", rut: "1-9", cargo: "Maestro", estado: "presente" },
  { trabajadorId: "t2", nombre: "Beto Dos", rut: "2-7", cargo: "Jornal", estado: "licencia" },
];
const parteGuardado = (asistencia: unknown = guardada) => ({
  organizationId: "org1",
  proyectoId: "p1",
  fecha: FECHA,
  asistencia,
  avance: [],
  clima: { condicion: "nublado", fotos: [], novedades: [] },
});

const dotacionDe = (filas: typeof guardada) => () =>
  Response.json({
    trabajadores: filas.map((g) => ({
      id: g.trabajadorId,
      nombres: g.nombre.split(" ")[0],
      apellidos: g.nombre.split(" ")[1],
      rut: g.rut,
      cargoId: g.cargo,
      estado: "activo",
    })),
  });

/** Responde la dotación con `dotacion` y pasa el parte a la ruta real. */
function servidor(dotacion: () => Response) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.startsWith("/api/rrhh/dotacion")) return dotacion();
      const peticion = new Request(`http://localhost${url}`, init);
      const contexto = { params: Promise.resolve({ id: "p1", fecha: FECHA }) };
      return init?.method === "PUT" ? PUT(peticion, contexto) : GET(peticion, contexto);
    }),
  );
}
const responde = (status: number, error = "texto cualquiera") => () =>
  Response.json({ error }, { status });
const parte = () => h.db!.docs.get(RUTA_PARTE) as Record<string, unknown>;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  window.history.replaceState({}, "", `/?fecha=${FECHA}`);
  h.db = crearDbMemoria({
    "usuarios/u1": { nombre: "Ana Jefa" },
    "proyectos/p1": { organizationId: "org1" },
    "proyectos/p1/presupuesto_partidas/part1": { cantidad: 100, cantidadEjecutada: 5 },
  });
});
afterEach(() => {
  desmontarTodo();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Parte diario con un plan sin Capital Humano", () => {
  it("abre con el 402 y explica la asistencia en una frase", async () => {
    servidor(responde(402));
    await montarPantalla(<ParteDiarioPage />);
    expect(texto()).toContain("Guardar borrador");
    expect(texto()).not.toContain("No se pudo cargar el parte");
    expect(h.toast.error).not.toHaveBeenCalled();

    await tocar("Asistencia");
    await vi.waitFor(() =>
      expect(texto()).toContain("La lista de trabajadores viene con Capital Humano"),
    );
    expect(texto()).not.toContain("Buscar trabajador");
  });

  it("abrir y volver a guardar conserva la asistencia y guarda lo demás", async () => {
    h.db!.docs.set(RUTA_PARTE, parteGuardado());
    servidor(responde(402));
    await montarPantalla(<ParteDiarioPage />);
    expect(useParteDiarioStore.getState().trabajadores.map((t) => t.nombre)).toEqual([
      "Ana Uno",
      "Beto Dos",
    ]);

    useParteDiarioStore.getState().setClima("despejado");
    useParteDiarioStore.getState().setCantidadHoy("part1", 7);
    await vi.waitFor(() => expect(useParteDiarioStore.getState().climaSeleccionado).toBe("despejado"));
    await tocar("Guardar borrador");
    await vi.waitFor(() => expect(h.toast.success).toHaveBeenCalled());

    expect(parte().asistencia).toEqual(guardada);
    expect(parte().clima).toMatchObject({ condicion: "despejado" });
    expect(parte().avance).toMatchObject([{ partidaId: "part1", cantidadHoy: 7 }]);
  });

  it("con un rol sin dotación (403) también abre, y dice que es por el rol", async () => {
    h.db!.docs.set(RUTA_PARTE, parteGuardado());
    servidor(responde(403));
    await montarPantalla(<ParteDiarioPage />);
    expect(texto()).toContain("Guardar borrador");
    expect(texto()).not.toContain("No se pudo cargar el parte");

    await tocar("Asistencia");
    await vi.waitFor(() => expect(texto()).toContain("Tu rol no ve la lista de trabajadores"));
    expect(texto()).toContain("Ana Uno");
    expect(texto()).not.toContain("tu plan no incluye");
  });

  it("ITO y mandante (solo lectura) lo ven sin botones para guardar ni cerrar", async () => {
    const sesion = h.auth.sesion as { rolTenancy?: string };
    sesion.rolTenancy = "lector";
    try {
      servidor(responde(403));
      await montarPantalla(<ParteDiarioPage />);
      expect(texto()).toContain("Solo lectura");
      expect(texto()).not.toContain("Guardar borrador");
      expect(texto()).not.toContain("Cerrar y emitir PDF");
    } finally {
      delete sesion.rolTenancy;
    }
  });

  it("un parte nuevo se guarda con la lista de asistencia vacía", async () => {
    servidor(responde(402));
    await montarPantalla(<ParteDiarioPage />);
    await tocar("Guardar borrador");
    await vi.waitFor(() => expect(h.toast.success).toHaveBeenCalled());
    expect(parte().asistencia).toEqual([]);
  });
});

describe("Cualquier otro error sigue bloqueando", () => {
  it.each([401, 429, 500])("HTTP %i no abre el formulario", async (status) => {
    // Mismo texto que el 402: la decisión no puede depender del mensaje.
    servidor(responde(status, "Capital Humano no está incluido en el plan actual"));
    await montarPantalla(<ParteDiarioPage />);
    expect(texto()).toContain("No se pudo cargar el parte de este día");
    expect(texto()).not.toContain("Guardar borrador");
  });

  it("sin red tampoco abre", async () => {
    servidor(() => {
      throw new TypeError("Failed to fetch");
    });
    await montarPantalla(<ParteDiarioPage />);
    expect(texto()).toContain("No se pudo cargar el parte de este día");
  });
});

describe("Con la dotación en el plan nada cambia", () => {
  it("la asistencia se edita y se guarda", async () => {
    h.db!.docs.set(RUTA_PARTE, parteGuardado());
    servidor(dotacionDe(guardada));
    await montarPantalla(<ParteDiarioPage />);
    await tocar("Asistencia");
    await vi.waitFor(() => expect(texto()).toContain("Beto Dos"));
    await tocar("Ausente");
    await tocar("Guardar borrador");
    await vi.waitFor(() => expect(h.toast.success).toHaveBeenCalled());
    expect((parte().asistencia as { estado: string }[]).map((a) => a.estado)).toEqual([
      "ausente",
      "licencia",
    ]);
  });
});

describe("Avance acumulado", () => {
  const partida = () => h.db!.docs.get("proyectos/p1/presupuesto_partidas/part1")!;
  const guardar = async () => {
    h.toast.success.mockClear();
    await tocar("Guardar borrador");
    await vi.waitFor(() => expect(h.toast.success).toHaveBeenCalled());
  };
  const verAvance = async (esperado: string) => {
    await tocar("Avance Físico");
    await vi.waitFor(() => expect(texto()).toContain(esperado));
  };

  it("al recargar no vuelve a sumar lo que el borrador ya guardó", async () => {
    servidor(dotacionDe([]));
    await montarPantalla(<ParteDiarioPage />);
    await act(async () => useParteDiarioStore.getState().setCantidadHoy("part1", 7));
    await verAvance("Acumulado: 12,0 m2");
    await guardar();
    expect(partida().cantidadEjecutada).toBe(12);
    // Sin recargar tampoco cambia.
    expect(texto()).toContain("Acumulado: 12,0 m2");

    desmontarTodo();
    await montarPantalla(<ParteDiarioPage />);
    await verAvance("Acumulado: 12,0 m2");
    await guardar();
    expect(partida().cantidadEjecutada).toBe(12);
  });

  it("parte de una fecha anterior: respeta lo sumado por partes posteriores", async () => {
    // 5 previos + 10 de este parte + 20 de un parte posterior.
    partida().cantidadEjecutada = 35;
    h.db!.docs.set(RUTA_PARTE, {
      ...parteGuardado([]),
      avance: [{ partidaId: "part1", nombre: "Moldaje", unidad: "m2", cantidadHoy: 10 }],
    });
    servidor(dotacionDe([]));
    await montarPantalla(<ParteDiarioPage />);
    await verAvance("Acumulado: 35,0 m2");
    await act(async () => useParteDiarioStore.getState().setCantidadHoy("part1", 4));
    expect(texto()).toContain("Acumulado: 29,0 m2");
    await guardar();
    expect(partida().cantidadEjecutada).toBe(29);
  });

  it("si supera la cantidad del presupuesto lo advierte y deja guardar", async () => {
    servidor(dotacionDe([]));
    await montarPantalla(<ParteDiarioPage />);
    await act(async () => useParteDiarioStore.getState().setCantidadHoy("part1", 95));
    await verAvance("100%");
    expect(texto()).not.toContain("Supera en");
    await act(async () => useParteDiarioStore.getState().setCantidadHoy("part1", 107));
    expect(texto()).toContain("Supera en 12,00 m2 la cantidad del presupuesto.");
    expect(texto()).toContain("112%");
    await guardar();
    expect(partida().cantidadEjecutada).toBe(112);
  });
});

describe("Asistencia", () => {
  it("conserva a quien ya no está en la obra al reabrir y guardar", async () => {
    h.db!.docs.set(RUTA_PARTE, parteGuardado());
    servidor(dotacionDe([guardada[0]]));
    await montarPantalla(<ParteDiarioPage />);
    await tocar("Asistencia");
    await vi.waitFor(() => expect(texto()).toContain("Beto Dos"));
    await tocar("Guardar borrador");
    await vi.waitFor(() => expect(h.toast.success).toHaveBeenCalled());
    expect(parte().asistencia).toEqual(guardada);
  });

  it("«Todos presentes» deja a todos en Presente", async () => {
    servidor(dotacionDe(guardada));
    await montarPantalla(<ParteDiarioPage />);
    await tocar("Asistencia");
    await vi.waitFor(() => expect(texto()).toContain("Beto Dos"));
    await tocar("✓ Todos presentes");
    expect(useParteDiarioStore.getState().trabajadores.map((t) => t.estado)).toEqual([
      "presente",
      "presente",
    ]);
  });

  it("las pestañas no se encogen: si no caben, la barra se desliza", async () => {
    servidor(dotacionDe([]));
    await montarPantalla(<ParteDiarioPage />);
    const tabs = [...document.querySelectorAll('[role="tab"]')];
    expect(tabs).toHaveLength(4);
    for (const t of tabs) {
      expect(t.classList.contains("shrink-0")).toBe(true);
      expect(t.classList.contains("flex-1")).toBe(false);
    }
  });
});
