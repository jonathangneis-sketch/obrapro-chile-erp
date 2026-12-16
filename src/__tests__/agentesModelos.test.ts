import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * Guardia de la política de modelos (docs/equipo/POLITICA-MODELOS-IA.md).
 * Cada agente de `.claude/agents/` debe declarar su modelo y su esfuerzo, para
 * que nadie herede "el modelo más caro" por omisión.
 */
const DIR = path.join(process.cwd(), ".claude", "agents");
const MODELOS = ["haiku", "sonnet", "opus", "fable"];
const ESFUERZOS = ["low", "medium", "high", "xhigh", "max"];

const agentes = readdirSync(DIR)
  .filter((f) => f.endsWith(".md") && f !== "NOTICE.md")
  .map((f) => ({ archivo: f, texto: readFileSync(path.join(DIR, f), "utf8") }));

function campo(texto: string, nombre: string): string | undefined {
  const cabecera = /^---\n([\s\S]*?)\n---/.exec(texto)?.[1] ?? "";
  return new RegExp(`^${nombre}:\\s*(.+)$`, "m").exec(cabecera)?.[1].trim();
}

describe("agentes de .claude/agents/", () => {
  it("hay al menos un agente", () => {
    expect(agentes.length).toBeGreaterThan(0);
  });

  for (const { archivo, texto } of agentes) {
    it(`${archivo}: declara modelo y esfuerzo válidos`, () => {
      const modelo = campo(texto, "model");
      const esfuerzo = campo(texto, "effort");
      expect(MODELOS).toContain(modelo);
      expect(ESFUERZOS).toContain(esfuerzo);
    });

    it(`${archivo}: Fable solo con autorización escrita del dueño`, () => {
      if (campo(texto, "model") === "fable") {
        expect(texto).toMatch(/autorizaci[oó]n del due[nñ]o/i);
      }
    });
  }
});
