// @vitest-environment jsdom
/** Propiedad del equipo en la lista, también en fichas guardadas antes de este campo. */
import { expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const h = vi.hoisted(() => ({ user: { uid: "u1" }, sesion: { organizationId: "org-1" } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => h }));
vi.mock("@/lib/repositories/ActivosRepository", () => {
  const base = { marcaModelo: "Equipo", tipo: "Maquinaria Pesada", ultimaMantencion: "2026-01-01", proximaMantencion: "2030-01-01", estado: "Operativo" };
  return {
    activosRepository: {
      listMaquinaria: async () => [
        { ...base, id: "a", patente: "AAAA-11" },
        { ...base, id: "b", patente: "BBBB-22", propiedad: "arrendada", arrendador: "Arriendos Sur", fechaDevolucion: "2027-03-01" },
      ],
    },
  };
});
import MaquinariaPage from "../page";

it("distingue arrendada y deja «Sin registro» en las fichas antiguas", async () => {
  const el = document.createElement("div");
  const root = createRoot(el);
  await act(async () => root.render(<MaquinariaPage />));
  const fila = (p: string) => [...el.querySelectorAll("tbody tr")].find((r) => r.textContent?.includes(p))?.textContent;
  expect(fila("AAAA-11")).toContain("Sin registro");
  expect(fila("BBBB-22")).toMatch(/Arrendada.*Arriendos Sur.*Devolver: 01-03-2027/);
  await act(async () => root.unmount());
});
