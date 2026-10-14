import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  ASISTENTES,
  SLUGS_ASISTENTES,
  buscarAsistente,
  rutaAsistente,
  rutaIndiceAsistentes,
} from "./asistentes";

const carpetaPagina = (slug: string) =>
  join(process.cwd(), "src", "app", "dashboard", "proyectos", "[id]", "asistentes", slug);

describe("catálogo de asistentes", () => {
  it("son los 5 de la especificación", () => {
    expect([...SLUGS_ASISTENTES].sort()).toEqual(
      ["expediente", "lookahead", "reporte-semanal", "reuniones", "revisor-contratos"],
    );
  });

  it("no repite slugs, números ni nombres", () => {
    for (const campo of ["slug", "numero", "nombre"] as const) {
      const valores = ASISTENTES.map((a) => a[campo]);
      expect(new Set(valores).size, campo).toBe(valores.length);
    }
  });

  it("cada slug es seguro para una URL", () => {
    for (const a of ASISTENTES) expect(a.slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it("describe cada asistente en una línea honesta, sin marcas de IA", () => {
    for (const a of ASISTENTES) {
      expect(a.descripcion.length, a.slug).toBeGreaterThan(20);
      expect(a.descripcion, a.slug).not.toMatch(/\n/);
      expect(a.datos.length, a.slug).toBeGreaterThan(0);
      expect(`${a.nombre} ${a.descripcion} ${a.datos.join(" ")}`, a.slug).not.toMatch(
        /gemini|claude|gpt|openai|antigravity|copilot/i,
      );
    }
  });

  it("arma las rutas de la obra", () => {
    expect(rutaIndiceAsistentes("p1")).toBe("/dashboard/proyectos/p1/asistentes");
    expect(rutaAsistente("p1", "lookahead")).toBe("/dashboard/proyectos/p1/asistentes/lookahead");
    expect(buscarAsistente("expediente")?.nombre).toBe("Cerebro del expediente");
    expect(buscarAsistente("no-existe")).toBeUndefined();
  });

  it("cada asistente del hub tiene su página", () => {
    const faltan = SLUGS_ASISTENTES.filter((s) => !existsSync(join(carpetaPagina(s), "page.tsx")));
    expect(faltan, `Sin page.tsx: ${faltan.join(", ")}`).toEqual([]);
  });

  it("el índice del hub existe", () => {
    expect(existsSync(join(carpetaPagina(""), "page.tsx"))).toBe(true);
  });
});
