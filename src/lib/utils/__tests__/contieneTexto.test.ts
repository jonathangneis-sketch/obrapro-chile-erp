import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contieneTexto } from "../contieneTexto";

describe("contieneTexto", () => {
  it("busca sin distinguir mayúsculas", () => {
    expect(contieneTexto("Retroexcavadora CAT", "cat")).toBe(true);
    expect(contieneTexto("Retroexcavadora", "GRÚA")).toBe(false);
  });
  it.each([undefined, null, 42, ""])("un campo ausente o de otro tipo (%s) no lanza", (v) => {
    expect(contieneTexto(v, "x")).toBe(false);
    expect(contieneTexto(v, "")).toBe(true);
  });
  it("un número se puede buscar", () => {
    expect(contieneTexto(1024, "02")).toBe(true);
  });
});

function pantallas(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.name === "__tests__" || e.name === "api" || e.name === "actions"
      ? []
      : e.isDirectory()
        ? pantallas(join(dir, e.name))
        : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : [],
  );
}

it("ningún filtro de pantalla se cae con un registro incompleto", () => {
  // `registro.campo.toLowerCase().includes(` lanza si el campo no viene.
  const riesgoso = /\b(?!(?:e|evt|event)\.)[a-zA-Z_]\w*(?:\.[a-zA-Z_]\w*)+\.toLowerCase\(\)\s*\.includes\(/;
  const malos = ["src/app", "src/components", "src/hooks"]
    .flatMap(pantallas)
    .filter((f) => riesgoso.test(readFileSync(f, "utf8")));
  expect(malos, "Usa contieneTexto() de @/lib/utils/contieneTexto").toEqual([]);
});
