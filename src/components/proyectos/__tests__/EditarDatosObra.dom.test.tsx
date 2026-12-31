// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ rol: "SUPER_ADMIN", authFetch: vi.fn(), toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ sesion: { rolAplicacion: h.rol } }) }));
vi.mock("@/lib/utils/authFetch", () => ({ authFetch: h.authFetch, mensajeDeError: async () => "falló" }));
vi.mock("@/lib/services/projectApplicationService", () => ({
  projectApplicationService: {
    getById: async () => ({ nombre: "Obra 1", mandante: "Serviu", estado: "ADJUDICADO", presupuestoVenta: 80_500_000, moneda: "CLP" }),
  },
}));

import { desmontarTodo, montarPantalla, texto, tocar } from "@/components/engineering/sso/__tests__/domMinimo";
import { EditarDatosObra } from "../EditarDatosObra";

beforeEach(() => {
  h.rol = "SUPER_ADMIN";
  h.authFetch.mockReset().mockResolvedValue(new Response("{}", { status: 200 }));
});
afterEach(() => desmontarTodo());

it("abre con lo guardado y lo envía como números, sin perder el precio", async () => {
  const alCambiar = vi.fn();
  await montarPantalla(<EditarDatosObra proyectoId="p1" onCambio={alCambiar} />);
  await tocar("Editar datos");
  await vi.waitFor(() => expect(document.body.textContent).toContain("Datos de la obra"));
  const form = document.getElementById("form-datos-obra") as HTMLFormElement;
  form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await vi.waitFor(() => expect(alCambiar).toHaveBeenCalled());
  const [url, init] = h.authFetch.mock.calls[0];
  expect(url).toBe("/api/projects/p1");
  expect(JSON.parse(init.body)).toEqual({
    nombre: "Obra 1", mandante: "Serviu", estado: "ADJUDICADO", fechaInicio: "", plazoDias: 0, presupuestoVenta: 80_500_000, presupuestoMeta: 0,
  });
});

it("no aparece para un rol que el servidor rechazaría", async () => {
  h.rol = "BODEGUERO";
  await montarPantalla(<EditarDatosObra proyectoId="p1" onCambio={() => {}} />);
  expect(texto()).not.toContain("Editar datos");
});
