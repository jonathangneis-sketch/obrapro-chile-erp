// @vitest-environment jsdom
/**
 * Un permiso aprobado no descuenta feriado: la pantalla lo restaba y ocultaba el
 * aviso de feriado acumulado que sí daban la API y el inicio. Datos inventados.
 */
import { afterEach, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const h = vi.hoisted(() => ({ sesion: { organizationId: "org-1" }, vacaciones: [] as unknown[] }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ sesion: h.sesion }) }));
vi.mock("@/lib/services/rrhhDocumentosApplicationService", () => ({
  rrhhDocumentosApplicationService: {
    listTrabajadores: async () => [
      { id: "t1", nombres: "Persona", apellidos: "Prueba", rut: "1-9", estado: "activo", fechaIngreso: "2015-01-05" },
    ],
    listVacaciones: async () => h.vacaciones,
    listContratos: async () => [],
  },
}));
import VencimientosPage from "../page";

let root: Root;
afterEach(() => act(() => root.unmount()));
async function texto(vacaciones: unknown[]) {
  h.vacaciones = vacaciones;
  const el = document.createElement("div");
  await act(async () => {
    root = createRoot(el);
    root.render(<VencimientosPage />);
  });
  await act(async () => void (await new Promise((r) => setTimeout(r, 20))));
  return el.textContent ?? "";
}

const AVISO = /feriado[^.]{0,60}acumulad|d[ií]as[^.]{0,40}feriado/i;

it("un permiso de muchos días no oculta el feriado acumulado; las vacaciones sí descuentan", async () => {
  expect(await texto([{ trabajadorId: "t1", estado: "Aprobado", dias: 400, tipo: "Permiso sin goce" }])).toMatch(AVISO);
  act(() => root.unmount());
  expect(await texto([{ trabajadorId: "t1", estado: "Aprobado", dias: 400, tipo: "Vacaciones" }])).not.toMatch(AVISO);
});
