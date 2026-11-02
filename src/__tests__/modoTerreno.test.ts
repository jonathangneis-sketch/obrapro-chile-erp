import { describe, it, expect, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("Modo Terreno — Alto Contraste para Obra", () => {
  const cssPath = path.join(process.cwd(), "src", "app", "globals.css");
  const css = fs.readFileSync(cssPath, "utf8");

  it("globals.css define el bloque selector [data-modo=\"terreno\"]", () => {
    expect(css).toContain('[data-modo="terreno"]');
  });

  it("define superficies de alto contraste y texto reforzado >= 7:1", () => {
    expect(css).toMatch(/--bg-base:\s*#FFFFFF/i);
    expect(css).toMatch(/--text-primary:\s*#000000/i);
    expect(css).toMatch(/--border-strong:\s*#000000/i);
  });

  it("define área táctil mínima de 48px para botones e interactivos en terreno", () => {
    expect(css).toContain("min-height: 48px");
  });

  it("garantiza tamaño mínimo de texto de 11px en terreno", () => {
    expect(css).toContain("font-size: max(11px");
  });

  it("define variante de alto contraste para tema oscuro", () => {
    expect(css).toContain('[data-mode="dark"][data-modo="terreno"]');
  });
});
