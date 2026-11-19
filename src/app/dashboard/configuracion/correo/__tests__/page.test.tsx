// @vitest-environment jsdom
/**
 * Configuración > Correo y avisos: muestra lo que dice /api/salud/correo, con
 * el token de la sesión, y no inventa un «todo en orden».
 */
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ user: { getIdToken: async () => "tok-123" } as unknown }));
vi.mock("@/lib/firebase", () => ({
  auth: {
    get currentUser() {
      return h.user;
    },
  },
}));

import CorreoAvisosPage from "../page";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BASE = {
  ok: false,
  revisadoEn: "2026-11-19T12:00:00.000Z",
  configuracion: {
    clavePresente: true,
    remitente: "ObraPro <onboarding@resend.dev>",
    remitenteDePrueba: true,
    dominio: "resend.dev",
    dominioVerificado: null,
    dominiosConsultados: false,
    alertasEmailConfigurado: true,
  },
  bitacora: {
    total: 3,
    sinOrganizacion: 2,
    sinOrganizacionFallidos: 1,
    porEstado: { pendiente: 0, enviado: 1, fallido: 2 },
    ultimoFallo: {
      evento: "liquidacion_emitida",
      asunto: "Tu liquidación de sueldo de octubre de 2026",
      motivo: "remitente_de_prueba",
      error: "403",
      cuando: "2026-11-19T11:00:00.000Z",
    },
    disponible: true,
  },
  problemas: ["El remitente es el de pruebas de Resend (onboarding@resend.dev): solo le llegan correos al dueño de la cuenta."],
};

let root: Root;
let contenedor: HTMLDivElement;
const fetchMock = vi.fn();

async function esperar(cond: () => boolean, ms = 3000) {
  const t0 = Date.now();
  while (!cond()) {
    if (Date.now() - t0 > ms) throw new Error("tiempo agotado esperando la pantalla");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
  }
}

beforeEach(() => {
  h.user = { getIdToken: async () => "tok-123" };
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  root = createRoot(contenedor);
});
afterEach(() => {
  act(() => root.unmount());
  contenedor.remove();
  vi.unstubAllGlobals();
});

describe("Correo y avisos", () => {
  it("pide la salud del correo con el token y muestra los problemas y el último fallo", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify(BASE), { status: 200 }));
    await act(async () => root.render(<CorreoAvisosPage />));
    await esperar(() => contenedor.textContent?.includes("Requiere acción") ?? false);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/salud/correo",
      expect.objectContaining({ headers: { Authorization: "Bearer tok-123" } }),
    );
    const texto = contenedor.textContent ?? "";
    expect(texto).toContain("De pruebas");
    expect(texto).toContain("solo le llegan correos al dueño");
    expect(texto).toContain("Tu liquidación de sueldo de octubre de 2026");
    expect(texto).toContain("el remitente es el de pruebas de Resend");
    expect(texto).not.toContain("Todo en orden");
  });

  it("con todo bien lo dice, sin lista de problemas", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          ...BASE,
          ok: true,
          problemas: [],
          configuracion: { ...BASE.configuracion, remitente: "ObraPro <rrhh@obrapro.cl>", remitenteDePrueba: false, dominio: "obrapro.cl", dominioVerificado: true, dominiosConsultados: true },
          bitacora: { ...BASE.bitacora, porEstado: { pendiente: 0, enviado: 3, fallido: 0 }, ultimoFallo: null },
        }),
        { status: 200 },
      ),
    );
    await act(async () => root.render(<CorreoAvisosPage />));
    await esperar(() => contenedor.textContent?.includes("Todo en orden") ?? false);
    expect(contenedor.textContent).toContain("Verificado");
  });

  it("si la ruta rechaza (sin rol), muestra su mensaje", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: "Tu rol no tiene permiso para esta operación." }), { status: 403 }),
    );
    await act(async () => root.render(<CorreoAvisosPage />));
    await esperar(() => contenedor.textContent?.includes("Tu rol no tiene permiso") ?? false);
  });

  it("sin sesión no llama a la ruta", async () => {
    h.user = null;
    await act(async () => root.render(<CorreoAvisosPage />));
    await esperar(() => contenedor.textContent?.includes("No hay una sesión activa") ?? false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
