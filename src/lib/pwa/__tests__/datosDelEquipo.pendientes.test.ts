/** Cerrar sesión nunca descarta en silencio lo que quedó por enviar. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ cola: 0, subir: vi.fn(), aviso: vi.fn(), porEnviar: 0 }));
vi.mock("@/lib/services/offlineQueueService", () => ({
  getQueueLength: async () => m.cola,
  processOfflineQueue: () => m.subir(),
}));
vi.mock("@/lib/offline/cambiosPendientes", () => ({ leerCambios: () => ({ porEnviar: m.porEnviar }) }));
vi.mock("sonner", () => ({ toast: { warning: m.aviso, info: vi.fn() } }));

import { avisarPendientesSinSenal } from "../datosDelEquipo";

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  m.cola = 0;
  m.porEnviar = 0;
});

describe("avisarPendientesSinSenal", () => {
  it("con señal sube la cola y, si todo sale, cierra sin preguntar", async () => {
    vi.stubGlobal("navigator", { onLine: true });
    m.cola = 2;
    m.subir.mockImplementation(async () => { m.cola = 0; });
    expect(await avisarPendientesSinSenal(vi.fn())).toBe(false);
    expect(m.subir).toHaveBeenCalledTimes(1);
    expect(m.aviso).not.toHaveBeenCalled();
  });

  it("con señal, lo que no se pudo subir se avisa y no se cierra sin confirmar", async () => {
    vi.stubGlobal("navigator", { onLine: true });
    m.cola = 2;
    m.subir.mockRejectedValue(new Error("sin permiso"));
    const cerrar = vi.fn();
    expect(await avisarPendientesSinSenal(cerrar)).toBe(true);
    const [mensaje, opciones] = m.aviso.mock.calls[0];
    expect(mensaje).toMatch(/2 cambios que no se pudieron enviar/);
    opciones.action.onClick();
    expect(cerrar).toHaveBeenCalledTimes(1);
  });

  it("sin señal avisa como antes, sin intentar subir", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    m.cola = 1;
    expect(await avisarPendientesSinSenal(vi.fn())).toBe(true);
    expect(m.subir).not.toHaveBeenCalled();
    expect(m.aviso.mock.calls[0][0]).toMatch(/sin señal/);
  });

  it("sin nada pendiente en la cola no pregunta", async () => {
    vi.stubGlobal("navigator", { onLine: true });
    m.porEnviar = 1; // Firestore la envía sola con señal
    expect(await avisarPendientesSinSenal(vi.fn())).toBe(false);
    expect(m.subir).not.toHaveBeenCalled();
  });
});
