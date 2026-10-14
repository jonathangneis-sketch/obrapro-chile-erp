import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ACCESOS_MAS_OBRA, ACCESOS_PRINCIPALES_OBRA } from "./accesosObra";

const pagina = (ruta: string) =>
  join(process.cwd(), "src", "app", "dashboard", "proyectos", "[id]", ...ruta.split("/"), "page.tsx");

describe("accesos de la ficha de obra", () => {
  const todos = [...ACCESOS_PRINCIPALES_OBRA, ...ACCESOS_MAS_OBRA];

  it("8 principales (el 9.º botón es «Más»: 3 filas de 3 en el celular)", () => {
    expect(ACCESOS_PRINCIPALES_OBRA).toHaveLength(8);
  });

  it("cada acceso apunta a una página que existe", () => {
    for (const a of todos) expect(existsSync(pagina(a.ruta)), a.ruta).toBe(true);
  });

  it("no hay accesos repetidos", () => {
    const rutas = todos.map((a) => a.ruta);
    expect(new Set(rutas).size).toBe(rutas.length);
  });

  it("incluye el índice de Asistentes (detrás de «Más»)", () => {
    const a = ACCESOS_MAS_OBRA.find((x) => x.ruta === "asistentes");
    expect(a?.etiqueta).toBe("Asistentes");
    expect(ACCESOS_PRINCIPALES_OBRA.some((x) => x.ruta === "asistentes")).toBe(false);
  });
});
