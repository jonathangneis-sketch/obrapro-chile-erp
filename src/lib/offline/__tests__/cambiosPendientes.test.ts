/**
 * Escrituras de Firestore sin señal: el botón no se queda girando y lo que el
 * servidor rechaza después no se pierde en silencio.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __reiniciarCambios,
  descartarRechazo,
  guardarSinColgarse,
  leerCambios,
  suscribirCambios,
} from "@/lib/offline/cambiosPendientes";

function controlada() {
  let resolver!: () => void;
  let rechazar!: (e: unknown) => void;
  const promesa = new Promise<void>((res, rej) => {
    resolver = res;
    rechazar = rej;
  });
  return { promesa, resolver, rechazar };
}

// Node 20 (CI) no trae `navigator` global; Node 21+ sí, sin `onLine`.
const ponerSenal = (enLinea: boolean) => {
  if (typeof globalThis.navigator === "undefined") {
    Object.defineProperty(globalThis, "navigator", { value: {}, configurable: true, writable: true });
  }
  Object.defineProperty(globalThis.navigator, "onLine", { value: enLinea, configurable: true });
};

describe("guardarSinColgarse", () => {
  beforeEach(() => {
    __reiniciarCambios();
    ponerSenal(true);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("con señal y respuesta rápida: «enviado» y no queda nada por enviar", async () => {
    const r = await guardarSinColgarse(Promise.resolve(), "Checklist");
    expect(r).toBe("enviado");
    expect(leerCambios().porEnviar).toBe(0);
  });

  it("sin señal: responde «en_equipo» al instante y cuenta el cambio hasta que el servidor confirma", async () => {
    ponerSenal(false);
    const w = controlada();
    const r = await guardarSinColgarse(w.promesa, "Checklist");
    expect(r).toBe("en_equipo");
    expect(leerCambios().porEnviar).toBe(1);
    w.resolver();
    await w.promesa;
    await Promise.resolve();
    expect(leerCambios().porEnviar).toBe(0);
  });

  it("con señal lenta: pasado el tope deja de bloquear y sigue la escritura por detrás", async () => {
    vi.useFakeTimers();
    const w = controlada();
    const p = guardarSinColgarse(w.promesa, "Checklist", undefined, 1000);
    await vi.advanceTimersByTimeAsync(1001);
    await expect(p).resolves.toBe("en_equipo");
    expect(leerCambios().porEnviar).toBe(1);
  });

  it("si el servidor rechaza mientras se espera, quien llamó recibe el error", async () => {
    const w = controlada();
    const p = guardarSinColgarse(w.promesa, "Checklist");
    w.rechazar(new Error("permission-denied"));
    await expect(p).rejects.toThrow("permission-denied");
    expect(leerCambios().porEnviar).toBe(0);
  });

  it("si el servidor rechaza después de guardarse en el equipo, queda a la vista hasta cerrarlo", async () => {
    ponerSenal(false);
    const w = controlada();
    await guardarSinColgarse(w.promesa, "El checklist", () => "Sin permiso para esta obra.");
    w.rechazar(new Error("permission-denied"));
    await w.promesa.catch(() => undefined);
    await Promise.resolve();
    const { rechazados, porEnviar } = leerCambios();
    expect(porEnviar).toBe(0);
    expect(rechazados).toEqual([{ id: 1, etiqueta: "El checklist", mensaje: "Sin permiso para esta obra." }]);
    descartarRechazo(1);
    expect(leerCambios().rechazados).toEqual([]);
  });

  it("avisa a quien escucha cada cambio de estado", async () => {
    const oyente = vi.fn();
    const quitar = suscribirCambios(oyente);
    await guardarSinColgarse(Promise.resolve(), "x");
    expect(oyente).toHaveBeenCalledTimes(2); // +1 al empezar, −1 al confirmar
    quitar();
  });

  it("tolera un `setDoc` simulado que no devuelve promesa", async () => {
    await expect(guardarSinColgarse(undefined as unknown as Promise<void>, "x")).resolves.toBe("enviado");
  });
});
