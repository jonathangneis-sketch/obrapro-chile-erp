// @vitest-environment jsdom
/**
 * Centro de notificaciones con servidor (Parte 24): trae las del servidor con
 * el token de la sesión, las mezcla con las locales y guarda «leída» en el
 * servidor. Nunca inventa notificaciones.
 */
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  user: { uid: "u1", getIdToken: async () => "tok-1" } as { uid: string; getIdToken: () => Promise<string> } | null,
  pedir: vi.fn(),
  marcar: vi.fn(async () => true),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: h.user }) }));
vi.mock("@/lib/notificaciones/cliente", () => ({
  pedirNotificaciones: h.pedir,
  marcarLeidasEnServidor: h.marcar,
}));

import { NotificationProvider, useNotifications } from "../NotificationContext";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DEL_SERVIDOR = [
  { id: "a", evento: "x", titulo: "Vencimientos", cuerpo: "2 vencidos", tipo: "warning", enlace: "/dashboard/rrhh/vencimientos", leida: false, creadaEn: "2026-11-20T12:00:00.000Z" },
];

const captura = { api: null as unknown as ReturnType<typeof useNotifications> };
const api = new Proxy({} as ReturnType<typeof useNotifications>, {
  get: (_t, clave) => captura.api[clave as keyof typeof captura.api],
});
function Espia() {
  const valor = useNotifications();
  React.useEffect(() => {
    captura.api = valor;
  });
  return null;
}

let raiz: Root;
let contenedor: HTMLDivElement;
async function montar() {
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
  await act(async () => {
    raiz.render(
      <NotificationProvider>
        <Espia />
      </NotificationProvider>,
    );
  });
  await act(async () => {});
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  h.user = { uid: "u1", getIdToken: async () => "tok-1" };
  h.pedir.mockResolvedValue(DEL_SERVIDOR);
});
afterEach(async () => {
  await act(async () => raiz.unmount());
  contenedor.remove();
});

describe("NotificationProvider con servidor", () => {
  it("arranca con las del servidor, pedidas con el token, y sin inventar ninguna", async () => {
    await montar();
    expect(h.pedir).toHaveBeenCalledWith("tok-1");
    expect(api.notifications.map((n) => n.title)).toEqual(["Vencimientos"]);
    expect(api.unreadCount).toBe(1);
    expect(api.notifications[0].link).toBe("/dashboard/rrhh/vencimientos");
  });

  it("marcar una del servidor como leída la guarda en el servidor", async () => {
    await montar();
    await act(async () => api.markAsRead(api.notifications[0].id));
    expect(api.unreadCount).toBe(0);
    expect(h.marcar).toHaveBeenCalledWith("tok-1", { ids: ["a"] });
  });

  it("marcar todas guarda en el servidor solo si había sin leer", async () => {
    await montar();
    await act(async () => api.markAllAsRead());
    expect(h.marcar).toHaveBeenCalledWith("tok-1", { todas: true });
    h.marcar.mockClear();
    await act(async () => api.markAllAsRead());
    expect(h.marcar).not.toHaveBeenCalled();
  });

  it("las locales siguen funcionando y no se mezclan con el servidor al guardar", async () => {
    await montar();
    await act(async () => api.addNotification({ title: "Local", message: "m", type: "info" }));
    expect(api.notifications).toHaveLength(2);
    const guardado = JSON.parse(localStorage.getItem("obrapro:notifications") ?? "[]") as { id: string }[];
    expect(guardado).toHaveLength(1);
    expect(guardado.every((n) => !n.id.startsWith("srv:"))).toBe(true);
  });

  it("sin sesión no pide nada al servidor", async () => {
    h.user = null;
    await montar();
    expect(h.pedir).not.toHaveBeenCalled();
    expect(api.notifications).toEqual([]);
  });

  it("si el servidor falla marca errorCarga (no es «sin avisos») y Reintentar lo limpia", async () => {
    h.pedir.mockResolvedValue(null);
    await montar();
    expect(api.errorCarga).toBe(true);
    expect(api.notifications).toEqual([]);
    h.pedir.mockResolvedValue(DEL_SERVIDOR);
    await act(async () => {
      await api.recargar();
    });
    expect(api.errorCarga).toBe(false);
    expect(api.notifications.map((n) => n.title)).toEqual(["Vencimientos"]);
  });

  it("si falla después de haber cargado conserva lo último y avisa del error", async () => {
    await montar();
    h.pedir.mockResolvedValue(null);
    await act(async () => {
      await api.recargar();
    });
    expect(api.errorCarga).toBe(true);
    expect(api.notifications).toHaveLength(1);
  });
});
