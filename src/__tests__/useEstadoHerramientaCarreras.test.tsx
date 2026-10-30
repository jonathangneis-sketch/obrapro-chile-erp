// @vitest-environment jsdom
/**
 * useEstadoHerramienta — condiciones de carrera entre escrituras locales y
 * Firestore: cambios rápidos durante una sincronización, conflictos de
 * versión con otra sesión y respaldos locales viejos.
 */
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase", () => ({ db: {}, isFirebaseReady: false }));
const toastWarning = vi.fn();
vi.mock("sonner", () => ({ toast: { warning: (...a: unknown[]) => toastWarning(...a) } }));

const { ConflictoVersionError } = vi.hoisted(() => ({
  ConflictoVersionError: class extends Error {
    constructor(
      public herramienta: string,
      public versionEsperada: number,
      public versionRemota: number,
    ) {
      super("CONFLICTO_VERSION");
      this.name = "ConflictoVersionError";
    }
  },
}));

const cargar = vi.fn();
const guardar = vi.fn();
vi.mock("@/lib/services/estadoHerramientaService", () => ({
  HerramientaId: {},
  ConflictoVersionError,
  estadoHerramientaService: {
    cargar: (...a: unknown[]) => cargar(...a),
    guardar: (...a: unknown[]) => guardar(...a),
  },
}));

import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type R = ReturnType<typeof useEstadoHerramienta<{ n: number }>>;
const CLAVE = "obrapro_backup_p1_flujo-electrico";

function montar() {
  const contenedor = document.createElement("div");
  const raiz: Root = createRoot(contenedor);
  let r: R | null = null;
  function Sonda() {
    r = useEstadoHerramienta<{ n: number }>("p1", "flujo-electrico", { n: 0 }, { debounceMs: 5 });
    return null;
  }
  act(() => raiz.render(createElement(Sonda)));
  return {
    get h() {
      return r as R;
    },
    desmontar: () => act(() => raiz.unmount()),
  };
}

const esperar = (ms = 20) =>
  act(async () => {
    await new Promise((res) => setTimeout(res, ms));
  });

function diferido<T>() {
  let resolver!: (v: T) => void;
  const promesa = new Promise<T>((r) => (resolver = r));
  return { promesa, resolver };
}

const remoto = (n: number, version: number) => ({
  estado: { data: { n }, version, actualizadoEn: "", actualizadoPor: "u" },
  origen: "remoto",
});

describe("useEstadoHerramienta — carreras de escritura", () => {
  beforeEach(() => {
    cargar.mockReset();
    guardar.mockReset();
    toastWarning.mockReset();
    localStorage.clear();
  });
  afterEach(() => localStorage.clear());

  it("cambios rápidos mientras se sincroniza: nunca dos guardados a la vez y se guarda el último", async () => {
    cargar.mockResolvedValue(remoto(0, 1));
    const primero = diferido<{ version: number }>();
    let enVuelo = 0;
    let maxEnVuelo = 0;
    guardar.mockImplementation(async (_p, _h, data: { n: number }, _r, op: { versionEsperada: number }) => {
      enVuelo++;
      maxEnVuelo = Math.max(maxEnVuelo, enVuelo);
      const v = guardar.mock.calls.length === 1 ? await primero.promesa : { version: op.versionEsperada + 1 };
      enVuelo--;
      return { ...v, data };
    });

    const vista = montar();
    await esperar();
    act(() => vista.h.setEstado({ n: 1 }));
    await esperar(); // arranca el guardado 1 (queda colgado)
    act(() => vista.h.setEstado({ n: 2 }));
    act(() => vista.h.setEstado({ n: 3 }));
    await esperar(); // no debe arrancar otro mientras el 1 está en vuelo
    expect(guardar).toHaveBeenCalledTimes(1);
    // el respaldo local sigue con el último cambio
    expect(JSON.parse(localStorage.getItem(CLAVE) ?? "null").data).toEqual({ n: 3 });

    await act(async () => primero.resolver({ version: 2 }));
    await esperar();
    expect(guardar).toHaveBeenCalledTimes(2);
    expect(maxEnVuelo).toBe(1);
    // el segundo guardado lleva el ÚLTIMO estado y la versión confirmada por el primero
    expect(guardar.mock.calls[1][2]).toEqual({ n: 3 });
    expect(guardar.mock.calls[1][4]).toEqual({ versionEsperada: 2 });
    expect(vista.h.version).toBe(3);
    expect(localStorage.getItem(CLAVE)).toBeNull();
    vista.desmontar();
  });

  it("un guardado viejo que termina no borra el respaldo de cambios posteriores", async () => {
    cargar.mockResolvedValue(remoto(0, 1));
    const primero = diferido<{ version: number }>();
    const segundo = diferido<{ version: number }>();
    guardar.mockImplementationOnce(() => primero.promesa).mockImplementationOnce(() => segundo.promesa);
    const vista = montar();
    await esperar();
    act(() => vista.h.setEstado({ n: 1 }));
    await esperar();
    act(() => vista.h.setEstado({ n: 2 }));
    await act(async () => primero.resolver({ version: 2 }));
    await esperar();
    // el 1 terminó, pero {n:2} todavía no está confirmado: el respaldo sigue
    expect(JSON.parse(localStorage.getItem(CLAVE) ?? "null")).toMatchObject({ data: { n: 2 }, versionBase: 2 });
    await act(async () => segundo.resolver({ version: 3 }));
    await esperar();
    expect(localStorage.getItem(CLAVE)).toBeNull();
    vista.desmontar();
  });

  it("conflicto con otra sesión: no pisa, avisa, pausa el autoguardado y permite conservar los cambios", async () => {
    cargar.mockResolvedValueOnce(remoto(0, 1));
    guardar.mockRejectedValueOnce(new ConflictoVersionError("flujo-electrico", 1, 4));
    const vista = montar();
    await esperar();
    act(() => vista.h.setEstado({ n: 5 }));
    await esperar();
    expect(vista.h.conflicto).toEqual({ versionRemota: 4, local: { n: 5 } });
    expect(toastWarning).toHaveBeenCalledTimes(1);
    // mientras hay conflicto, más cambios no disparan escrituras
    act(() => vista.h.setEstado({ n: 6 }));
    await esperar();
    expect(guardar).toHaveBeenCalledTimes(1);

    cargar.mockResolvedValueOnce(remoto(9, 4));
    guardar.mockImplementationOnce(async (_p, _h, data) => ({ version: 5, data }));
    await act(async () => vista.h.resolverConflicto("local"));
    await esperar();
    expect(guardar).toHaveBeenCalledTimes(2);
    expect(guardar.mock.calls[1][4]).toEqual({ versionEsperada: 4 });
    expect(vista.h.conflicto).toBeNull();
    expect(vista.h.version).toBe(5);
    vista.desmontar();
  });

  it("conflicto resuelto a favor de la versión guardada: recarga el remoto y descarta lo local", async () => {
    cargar.mockResolvedValueOnce(remoto(0, 1));
    guardar.mockRejectedValueOnce(new ConflictoVersionError("flujo-electrico", 1, 4));
    const vista = montar();
    await esperar();
    act(() => vista.h.setEstado({ n: 5 }));
    await esperar();
    cargar.mockResolvedValueOnce(remoto(9, 4));
    await act(async () => vista.h.resolverConflicto("remoto"));
    expect(vista.h.estado).toEqual({ n: 9 });
    expect(vista.h.version).toBe(4);
    expect(localStorage.getItem(CLAVE)).toBeNull();
    vista.desmontar();
  });

  it("respaldo viejo frente a remoto más nuevo: no se aplica en silencio", async () => {
    localStorage.setItem(CLAVE, JSON.stringify({ __respaldo: 1, data: { n: 2 }, versionBase: 3, guardadoEn: "" }));
    cargar.mockResolvedValueOnce(remoto(9, 6));
    const vista = montar();
    await esperar();
    expect(vista.h.estado).toEqual({ n: 9 });
    expect(vista.h.conflicto).toEqual({ versionRemota: 6, local: { n: 2 } });
    expect(guardar).not.toHaveBeenCalled();
    vista.desmontar();
  });

  it("respaldo sobre la versión vigente: se rescata y se sube con esa versión base", async () => {
    localStorage.setItem(CLAVE, JSON.stringify({ __respaldo: 1, data: { n: 2 }, versionBase: 6, guardadoEn: "" }));
    cargar.mockResolvedValueOnce(remoto(9, 6));
    guardar.mockImplementationOnce(async (_p, _h, data) => ({ version: 7, data }));
    const vista = montar();
    await esperar();
    expect(vista.h.estado).toEqual({ n: 2 });
    expect(guardar).toHaveBeenCalledTimes(1);
    expect(guardar.mock.calls[0][4]).toEqual({ versionEsperada: 6 });
    vista.desmontar();
  });

  it("sin red: el cambio queda en el respaldo y se reintenta al volver la señal", async () => {
    cargar.mockResolvedValueOnce(remoto(0, 1));
    vi.spyOn(console, "error").mockImplementation(() => {});
    guardar.mockRejectedValueOnce(Object.assign(new Error("offline"), { code: "unavailable" }));
    const vista = montar();
    await esperar();
    act(() => vista.h.setEstado({ n: 1 }));
    await esperar();
    expect(JSON.parse(localStorage.getItem(CLAVE) ?? "null").data).toEqual({ n: 1 });
    guardar.mockImplementationOnce(async (_p, _h, data) => ({ version: 2, data }));
    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });
    await esperar();
    expect(guardar).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem(CLAVE)).toBeNull();
    vista.desmontar();
  });
});
