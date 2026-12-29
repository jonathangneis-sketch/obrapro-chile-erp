// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ lista: [] as unknown[], suscribir: vi.fn() }));
vi.mock("@/lib/services/prevencionService", () => ({
  prevencionService: {
    suscribirCharlas: (...a: unknown[]) => {
      h.suscribir(a[0], a[3]);
      (a[1] as (l: unknown[]) => void)(h.lista);
      return () => {};
    },
  },
}));

import { CharlaDelDia } from "../components/CharlaDelDia";
import { useParteDiarioStore } from "../store";
import { desmontarTodo, montarPantalla, tocar } from "@/components/engineering/sso/__tests__/domMinimo";

const charla = { hora: "08:00", tema: "Altura", relator: "R", duracionMin: 10, asistentes: [{}, {}], externos: [{}] };
const montar = (cerrado = false) => montarPantalla(<CharlaDelDia proyectoId="o1" fecha="2026-01-05" cerrado={cerrado} />);

beforeEach(() => {
  h.lista = [charla];
  useParteDiarioStore.getState().reset();
});
afterEach(desmontarTodo);

describe("Charla del día en el parte", () => {
  it("muestra la charla del día y la copia al parte solo cuando se pide", async () => {
    await montar();
    expect(h.suscribir).toHaveBeenCalledWith("o1", "2026-01-05");
    expect(useParteDiarioStore.getState().operativo.charlaSeguridad).toBe("");
    await tocar("Usar en el parte");
    expect(useParteDiarioStore.getState().operativo).toMatchObject({
      charlaSeguridad: "08:00 Altura (relator: R, 10 min)",
      asistentesCharla: "2 de la dotación y 1 externo",
    });
    expect(document.querySelector("button")).toBeNull();
  });

  it("con el parte cerrado no ofrece cambiar nada, y sin charla no aparece", async () => {
    await montar(true);
    expect(document.querySelector("button")).toBeNull();
    desmontarTodo();
    h.lista = [];
    expect((await montar()).innerHTML).toBe("");
  });
});
