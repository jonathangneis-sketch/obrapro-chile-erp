import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ACCESOS_MAS_OBRA, ACCESOS_PRINCIPALES_OBRA, GRUPOS_OBRA } from "./accesosObra";

const pagina = (ruta: string) =>
  join(process.cwd(), "src", "app", "dashboard", "proyectos", "[id]", ...ruta.split("/"), "page.tsx");

describe("accesos de la ficha de obra", () => {
  const todos = [...ACCESOS_PRINCIPALES_OBRA, ...ACCESOS_MAS_OBRA];

  it("8 principales de uso diario (van primero en su tema)", () => {
    expect(ACCESOS_PRINCIPALES_OBRA).toHaveLength(8);
  });

  it("cada acceso apunta a una página que existe", () => {
    for (const a of todos) expect(existsSync(pagina(a.ruta)), a.ruta).toBe(true);
  });

  it("ningún acceso lleva a una pantalla «aún no disponible»", () => {
    for (const a of todos) {
      const codigo = readFileSync(pagina(a.ruta), "utf8");
      expect(codigo.includes("EstadoNoDisponible"), a.ruta).toBe(false);
    }
  });

  it("no hay accesos repetidos", () => {
    const rutas = todos.map((a) => a.ruta);
    expect(new Set(rutas).size).toBe(rutas.length);
  });

  it("incluye el índice de Asistentes, fuera de los principales", () => {
    const a = ACCESOS_MAS_OBRA.find((x) => x.ruta === "asistentes");
    expect(a?.etiqueta).toBe("Asistentes");
    expect(ACCESOS_PRINCIPALES_OBRA.some((x) => x.ruta === "asistentes")).toBe(false);
  });

  it("cada acceso tiene tema y una descripción de lo que hay adentro, y cada tema tiene accesos", () => {
    for (const a of todos) {
      expect(GRUPOS_OBRA.some((g) => g.id === a.grupo), a.ruta).toBe(true);
      expect(a.descripcion.trim().length, a.ruta).toBeGreaterThan(10);
    }
    for (const g of GRUPOS_OBRA) expect(todos.some((a) => a.grupo === g.id), g.id).toBe(true);
  });
});
