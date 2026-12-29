import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const leer = (p: string) => readFileSync(p, "utf8");

/** La portada muestra pantallas reales y siempre avisa que los datos son de ejemplo. */
describe("capturas de la portada", () => {
  it("cada captura existe, también en su versión de celular", () => {
    const nombres = ["src/components/ui/Hero.tsx", "src/components/landing/ControlCostos.tsx"].map(
      (f) => leer(f).match(/nombre="([^"]+)"/)?.[1],
    );
    expect(nombres).toEqual(["programacion", "costos"]);
    for (const n of nombres) {
      expect(existsSync(`public/pantallas/${n}.webp`)).toBe(true);
      expect(existsSync(`public/pantallas/${n}-celular.webp`)).toBe(true);
    }
    expect(existsSync("public/pantallas/portal.webp")).toBe(true);
  });
  it("se rotulan como obra o trabajador de ejemplo", () => {
    expect(leer("src/components/landing/Captura.tsx")).toContain("con una obra de ejemplo");
    expect(leer("src/components/ui/WorkerPortal.tsx")).toContain("con un trabajador de ejemplo");
  });
});
